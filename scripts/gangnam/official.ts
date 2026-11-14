/**
 * 공동주택 공시가격(호별) 파일 해석·단지 연결·요약. 순수 함수(파일 읽기는 fetch-official-prices.ts).
 *
 * 열 배치는 data-src/official-apt-layout.yaml(사람이 레이아웃 자료로 확인)에서 읽는다. 열 이름을 추측해
 * 코드에 고정하지 않는다. 확인 전(confirmed: false)이면 load:official은 결과를 쓰지 않는다.
 */
import { z } from 'zod';
import { areaBand, type AreaBand } from '../../src/engine/areaBand';
import { areaBucket } from '../../src/engine/estimate';
import { namesCompatible, normalizeName, type NameAlias } from './names';

// ── 레이아웃 ─────────────────────────────────────────────────

const ColumnRef = z
  .object({
    no: z.number().int().positive().optional(),
    name: z.string().min(1).optional(),
    label: z.string().optional(),
    observed: z.string().optional(),
  })
  .refine((c) => (c.no === undefined) !== (c.name === undefined), {
    error: '열은 no(번호)나 name(헤더 이름) 중 하나만 적습니다',
  });

export const OFFICIAL_FIELDS = [
  'base_year',
  'base_month',
  'bjd_code',
  'land_type',
  'main_no',
  'sub_no',
  'complex_name',
  'dong',
  'floor',
  'ho',
  'area_m2',
  'price_won',
  'building_pk',
] as const;
export type OfficialField = (typeof OFFICIAL_FIELDS)[number];
/** 없으면 실패하는 필드(층·관리건축물대장PK·동은 없어도 된다) */
export const REQUIRED_FIELDS: OfficialField[] = [
  'base_year',
  'bjd_code',
  'land_type',
  'main_no',
  'sub_no',
  'complex_name',
  'ho',
  'area_m2',
  'price_won',
];

export const OfficialLayoutSchema = z.object({
  file_pattern: z.string().min(1),
  encoding: z.string().min(1),
  delimiter: z.string().min(1),
  header: z.boolean(),
  column_count: z.number().int().positive().nullable(),
  confirmed: z.boolean(),
  /** 확정 방법: header_csv(헤더 있는 CSV) | manual_check(부동산공시가격알리미 직접 대조) */
  confirmed_by: z.enum(['header_csv', 'manual_check']).nullable().optional(),
  checked_source: z.string().nullable(),
  checked_on: z.string().nullable(),
  fields: z.partialRecord(z.enum(OFFICIAL_FIELDS), ColumnRef),
  pnu_land_digit: z.record(z.string(), z.enum(['1', '2'])),
});
export type OfficialLayout = z.infer<typeof OfficialLayoutSchema>;

export function layoutProblems(l: OfficialLayout): string[] {
  return REQUIRED_FIELDS.filter((f) => !l.fields[f]).map((f) => `필수 필드 ${f}의 열이 없습니다`);
}

/** 레이아웃 → 필드별 열 위치(0부터). 헤더 파일이면 헤더 줄로 찾는다 */
export function resolveColumns(
  l: OfficialLayout,
  headerCells: readonly string[] | null,
): { cols: Partial<Record<OfficialField, number>>; missing: string[] } {
  const cols: Partial<Record<OfficialField, number>> = {};
  const missing: string[] = [];
  const clean = headerCells?.map((h) => h.replace(/^\uFEFF/, '').trim()) ?? null;
  for (const f of OFFICIAL_FIELDS) {
    const ref = l.fields[f];
    if (!ref) continue;
    if (ref.no !== undefined) cols[f] = ref.no - 1;
    else if (clean) {
      const i = clean.indexOf(ref.name!);
      if (i >= 0) cols[f] = i;
      else missing.push(`${f}(열 이름 "${ref.name}")`);
    } else missing.push(`${f}: 헤더 없는 파일인데 name으로 적혀 있음`);
  }
  return { cols, missing };
}

/** 구분자 한 줄 나누기(쉼표 CSV는 큰따옴표 처리) */
export function splitLine(line: string, delimiter: string): string[] {
  if (delimiter !== ',') return line.split(delimiter).map((s) => s.trim());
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

// ── 행 해석 ──────────────────────────────────────────────────

export interface OfficialUnit {
  pnu: string | null;
  bjd_code: string;
  complex_name: string;
  dong: string;
  ho: string;
  floor: number | null;
  area_m2: number;
  price_man: number;
  building_pk: string | null;
  base_year: number;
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

/** 원 → 만 원(반올림) */
export const wonToMan = (won: number) => Math.round(won / 10000);

export type RowResult =
  | { kind: 'unit'; unit: OfficialUnit }
  | { kind: 'other_sgg' }
  | { kind: 'invalid'; reason: string };

export function parseRow(
  cells: readonly string[],
  cols: Partial<Record<OfficialField, number>>,
  layout: OfficialLayout,
  sggPrefix = '11680',
): RowResult {
  const get = (f: OfficialField) => (cols[f] === undefined ? '' : (cells[cols[f]!] ?? '').trim());
  const bjd = get('bjd_code').replace(/\D/g, '');
  if (!bjd.startsWith(sggPrefix)) return { kind: 'other_sgg' };
  if (layout.column_count !== null && cells.length !== layout.column_count) {
    return { kind: 'invalid', reason: `열 ${cells.length}개(기대 ${layout.column_count})` };
  }
  const area = Number(get('area_m2').replace(/,/g, ''));
  const won = Number(get('price_won').replace(/,/g, ''));
  const year = Number(get('base_year'));
  if (bjd.length !== 10) return { kind: 'invalid', reason: `법정동 코드 ${bjd}` };
  if (!(area > 0)) return { kind: 'invalid', reason: `면적 ${get('area_m2')}` };
  if (!(won > 0)) return { kind: 'invalid', reason: `공시가격 ${get('price_won')}` };
  if (!Number.isInteger(year) || year < 2000)
    return { kind: 'invalid', reason: `기준연도 ${year}` };
  const digit = layout.pnu_land_digit[get('land_type')];
  const main = Number(get('main_no'));
  const sub = Number(get('sub_no') || '0');
  const pnu =
    digit && Number.isInteger(main) && main > 0 && Number.isInteger(sub) && sub >= 0
      ? `${bjd}${digit}${String(main).padStart(4, '0')}${String(sub).padStart(4, '0')}`
      : null;
  const ho = get('ho');
  const floorRaw = get('floor');
  const pk = get('building_pk');
  return {
    kind: 'unit',
    unit: {
      pnu,
      bjd_code: bjd,
      complex_name: get('complex_name'),
      dong: get('dong'),
      ho,
      floor: /^-?\d+$/.test(floorRaw) ? Number(floorRaw) : floorFromHo(ho),
      area_m2: area,
      price_man: wonToMan(won),
      building_pk: pk || null,
      base_year: year,
    },
  };
}

// ── 단지 연결 ────────────────────────────────────────────────

export interface ComplexRef {
  complex_id: string;
  name: string;
  pnus: readonly string[];
}

export type LinkResult =
  | { complex_id: string; method: 'pnu' | 'pnu_name' }
  | { complex_id: null; reason: 'no_pnu' | 'no_complex' | 'ambiguous' };

/**
 * PNU로 단지에 붙인다. 한 PNU에 단지가 여럿이면 이름 정규화(매칭과 같은 함수)가 맞는 단지가 하나일 때만.
 */
export function makeLinker(
  complexes: readonly ComplexRef[],
  aliases: readonly NameAlias[] = [],
): (u: Pick<OfficialUnit, 'pnu' | 'complex_name'>) => LinkResult {
  const byPnu = new Map<string, ComplexRef[]>();
  for (const c of complexes) {
    for (const p of new Set(c.pnus)) byPnu.set(p, [...(byPnu.get(p) ?? []), c]);
  }
  const normCache = new Map<string, string>();
  const norm = (s: string) => {
    let v = normCache.get(s);
    if (v === undefined) normCache.set(s, (v = normalizeName(s, aliases)));
    return v;
  };
  return (u) => {
    if (!u.pnu) return { complex_id: null, reason: 'no_pnu' };
    const cands = byPnu.get(u.pnu) ?? [];
    if (!cands.length) return { complex_id: null, reason: 'no_complex' };
    if (cands.length === 1) return { complex_id: cands[0]!.complex_id, method: 'pnu' };
    const n = norm(u.complex_name);
    const hits = cands.filter((c) => namesCompatible(n, norm(c.name)));
    return hits.length === 1
      ? { complex_id: hits[0]!.complex_id, method: 'pnu_name' }
      : { complex_id: null, reason: 'ambiguous' };
  };
}

// ── 요약 ────────────────────────────────────────────────────

/** 전용면적 ±1.5㎡ 묶음: 3㎡ 폭 구간의 가운데 값(예: 84.9 → 84). P6 지수·사례와 같은 함수 */
export { areaBucket };

export function median(xs: readonly number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const n = s.length;
  if (!n) return NaN;
  return n % 2 ? s[(n - 1) / 2]! : (s[n / 2 - 1]! + s[n / 2]!) / 2;
}

export interface OfficialBucketRow {
  complex_id: string;
  area_bucket_m2: number;
  area_band: AreaBand;
  floor: number | null;
  units: number;
  median_price_man: number;
}

export interface OfficialBandRow {
  complex_id: string;
  area_band: AreaBand;
  units: number;
  median_price_man: number;
  /** 호들의 전용면적 중앙값(P6 대상 면적) */
  median_area_m2: number;
}

type Linked = Pick<OfficialUnit, 'area_m2' | 'floor' | 'price_man'> & { complex_id: string | null };

/** 단지 × 면적 묶음(±1.5㎡) × 층 공시가격 중앙값과 호 수 (P6 배수법 기준가격) */
export function summarizeByBucket(units: readonly Linked[]): OfficialBucketRow[] {
  const g = new Map<string, number[]>();
  for (const u of units) {
    if (!u.complex_id) continue;
    const k = `${u.complex_id}|${areaBucket(u.area_m2)}|${u.floor ?? ''}`;
    const arr = g.get(k) ?? [];
    arr.push(u.price_man);
    g.set(k, arr);
  }
  return [...g]
    .map(([k, prices]) => {
      const [cid, bucket, floor] = k.split('|');
      return {
        complex_id: cid!,
        area_bucket_m2: Number(bucket),
        area_band: areaBand(Number(bucket)),
        floor: floor === '' ? null : Number(floor),
        units: prices.length,
        median_price_man: Math.round(median(prices)),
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

/** 단지 × 평형대(전용면적 기준 areaBand) 중앙값 */
export function summarizeByBand(units: readonly Linked[]): OfficialBandRow[] {
  const g = new Map<string, { prices: number[]; areas: number[] }>();
  for (const u of units) {
    if (!u.complex_id) continue;
    const k = `${u.complex_id}|${areaBand(u.area_m2)}`;
    const e = g.get(k) ?? { prices: [], areas: [] };
    e.prices.push(u.price_man);
    e.areas.push(u.area_m2);
    g.set(k, e);
  }
  return [...g]
    .map(([k, { prices, areas }]) => {
      const [cid, band] = k.split('|') as [string, AreaBand];
      return {
        complex_id: cid,
        area_band: band,
        units: prices.length,
        median_price_man: Math.round(median(prices)),
        median_area_m2: Math.round(median(areas) * 100) / 100,
      };
    })
    .sort((a, b) =>
      a.complex_id === b.complex_id
        ? a.area_band < b.area_band
          ? -1
          : 1
        : a.complex_id < b.complex_id
          ? -1
          : 1,
    );
}
