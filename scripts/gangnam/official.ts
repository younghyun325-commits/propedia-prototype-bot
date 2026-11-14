/**
 * 공동주택 공시가격(호별) 파일 해석과 요약. 순수 함수.
 *
 * 수집 방식(2026-11-14 결정 전):
 *  - 브이월드 공동주택가격속성조회(getApartHousingPriceAttr)를 1개 단지로 시험했더니 INCORRECT_KEY.
 *    키가 이 API에 등록되지 않았거나 등록 도메인 문제다. 도메인 값을 추측해 보내지 않았다.
 *  - 대안: 공동주택가격 파일(서울 CSV)을 사람이 내려받아 data-src/manual/에 두면 강남구(11680)만 걸러 읽는다.
 *    파일 열 이름은 받은 뒤 확인해야 한다. 아래 COLUMN_CANDIDATES에서 찾고, 없으면 실패한다.
 */
import { areaBand } from '../../src/engine/areaBand';

/** 우리 필드 → 파일 열 이름 후보(정확히 같은 이름만 찾는다) */
export const COLUMN_CANDIDATES = {
  pnu: ['고유번호', 'PNU', 'pnu'],
  bjd_code: ['법정동코드'],
  year: ['기준연도', '기준년도', 'stdrYear'],
  dong: ['동명', '동', 'dongNm'],
  ho: ['호명', '호', 'hoNm'],
  floor: ['층', '층번호', 'floorNm'],
  area: ['전용면적', '전용면적(㎡)', 'prvuseAr'],
  price_won: ['공시가격', '공시가격(원)', '공동주택가격', 'pblntfPc'],
  complex_name: ['단지명', 'aphusNm'],
} as const;
export type OfficialField = keyof typeof COLUMN_CANDIDATES;
const REQUIRED: OfficialField[] = ['pnu', 'year', 'ho', 'area', 'price_won'];

export interface OfficialUnit {
  pnu: string;
  complex_id: string | null;
  dong: string;
  ho: string;
  floor: number | null;
  area_m2: number;
  price_man: number;
  year: number;
}

/** 간단한 CSV 한 줄 분리(따옴표 처리) */
export function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (q) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

export function findColumns(header: string[]): {
  cols: Partial<Record<OfficialField, number>>;
  missing: OfficialField[];
} {
  const cols: Partial<Record<OfficialField, number>> = {};
  const clean = header.map((h) => h.replace(/^\uFEFF/, '').trim());
  for (const [field, names] of Object.entries(COLUMN_CANDIDATES) as [
    OfficialField,
    readonly string[],
  ][]) {
    const i = clean.findIndex((h) => names.includes(h));
    if (i >= 0) cols[field] = i;
  }
  return { cols, missing: REQUIRED.filter((f) => cols[f] === undefined) };
}

/** 호 → 층: "1203" → 12, "101" → 1, "B101"·"지101" → -1. 못 읽으면 null */
export function floorFromHo(ho: string): number | null {
  const t = ho.trim();
  const m = /^(B|지하|지)?(\d{3,4})호?$/.exec(t);
  if (!m) return null;
  const n = Math.floor(Number(m[2]) / 100);
  if (n <= 0) return null;
  return m[1] ? -n : n;
}

export function parseOfficialCsv(
  text: string,
  pnuToComplex: ReadonlyMap<string, string>,
  sggPrefix = '11680',
): { units: OfficialUnit[]; skipped: number; missingColumns: OfficialField[] } {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  if (!lines.length) return { units: [], skipped: 0, missingColumns: REQUIRED };
  const { cols, missing } = findColumns(splitCsvLine(lines[0]!));
  if (missing.length) return { units: [], skipped: 0, missingColumns: missing };
  const units: OfficialUnit[] = [];
  let skipped = 0;
  for (const line of lines.slice(1)) {
    const c = splitCsvLine(line);
    const get = (f: OfficialField) => (cols[f] === undefined ? '' : (c[cols[f]!] ?? ''));
    const pnu = get('pnu').replace(/\D/g, '');
    if (!pnu.startsWith(sggPrefix)) continue;
    const area = Number(get('area').replace(/,/g, ''));
    const won = Number(get('price_won').replace(/,/g, ''));
    const year = Number(get('year'));
    if (pnu.length !== 19 || !(area > 0) || !(won > 0) || !Number.isInteger(year)) {
      skipped++;
      continue;
    }
    const ho = get('ho');
    const floorRaw = get('floor');
    units.push({
      pnu,
      complex_id: pnuToComplex.get(pnu) ?? null,
      dong: get('dong'),
      ho,
      floor: floorRaw && /^-?\d+$/.test(floorRaw) ? Number(floorRaw) : floorFromHo(ho),
      area_m2: area,
      price_man: Math.round(won / 10000),
      year,
    });
  }
  return { units, skipped, missingColumns: [] };
}

/** 전용면적 ±1.5㎡ 묶음: 3㎡ 폭 구간의 가운데 값(예: 84.9 → 84) */
export function areaBucket(area: number): number {
  return Math.round(area / 3) * 3;
}

export function median(xs: readonly number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const n = s.length;
  if (!n) return NaN;
  return n % 2 ? s[(n - 1) / 2]! : (s[n / 2 - 1]! + s[n / 2]!) / 2;
}

export interface OfficialSummaryRow {
  complex_id: string;
  area_bucket_m2: number;
  area_band: string;
  floor: number | null;
  units: number;
  median_price_man: number;
}

/** 단지 × 면적 묶음 × 층 공시가격 중앙값과 호 수 (P6 배수법 기준가격 B) */
export function summarizeOfficial(units: readonly OfficialUnit[]): OfficialSummaryRow[] {
  const g = new Map<string, OfficialUnit[]>();
  for (const u of units) {
    if (!u.complex_id) continue;
    const k = `${u.complex_id}|${areaBucket(u.area_m2)}|${u.floor ?? ''}`;
    g.set(k, [...(g.get(k) ?? []), u]);
  }
  return [...g]
    .map(([k, us]) => {
      const [cid, bucket, floor] = k.split('|');
      return {
        complex_id: cid!,
        area_bucket_m2: Number(bucket),
        area_band: areaBand(Number(bucket)),
        floor: floor === '' ? null : Number(floor),
        units: us.length,
        median_price_man: Math.round(median(us.map((u) => u.price_man))),
      };
    })
    .sort((a, b) =>
      a.complex_id === b.complex_id
        ? a.area_bucket_m2 - b.area_bucket_m2 || (a.floor ?? -99) - (b.floor ?? -99)
        : a.complex_id < b.complex_id
          ? -1
          : 1,
    );
}
