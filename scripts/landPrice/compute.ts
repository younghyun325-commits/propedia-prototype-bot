/**
 * P58 공시지가 추이 순수 함수(네트워크·파일 없음 — fetch·build·check가 같이 쓴다).
 *  - 거를 필지(PNU): 아파트 complexes.json pnu ∪ 오피스텔 officetels-complexes.json pnu ∪ complex-parcels.json 단지 필지(P50). 새 주소 매칭 없음(지시 3-3)
 *  - OA-1180 연도 파일(CSV, 13열) 읽기: 열 이름으로 찾고, 강남구(시군구코드 11680) · 거를 필지만 남긴다
 *  - 같은 필지·같은 연도가 여러 줄이면 기준일이 그 해 1월 1일인 줄 → 없으면 가장 이른 기준일 줄 하나(나머지는 세기만)
 *  - 결과 파일: 단지 → { 대표 PNU, 단지 필지 목록 } + 필지 → 연도별 값. 평균·합치기 없음(지시 3-3)
 */
import type { LandPriceFile, LandPriceParcels, LandPricePoint, LandPriceSource } from '../../src/data/landPrice';
import { LAND_PRICE_DATASET } from '../../src/data/landPrice';

export const LAND_PRICE_SGG = '11680';
/** 원자료 머리(2026-11-27 1990·2010·2019·2026 파일에서 같음 확인) */
export const CSV_HEADER = ['시도명', '시군구명', '법정동명', '토지코드', '공시지가(원/㎡)', '시군구코드', '법정동코드', '필지구분코드', '필지구분명', '본번', '부번', '기준년도', '기준년월'] as const;

export interface ComplexPnuInput {
  /** 아파트 complexes.json — complex_id, pnu(대표 지번) */
  apartments: readonly { complex_id: string; pnu: string | null }[];
  /** 오피스텔 officetels-complexes.json — officetel_id, pnu(실거래 PNU 최빈값) */
  officetels: readonly { officetel_id: string; pnu: string | null }[];
  /** P50 complex-parcels.json features[].properties — id, pnus */
  parcels: readonly { id: string; pnus: readonly string[] }[];
}

const PNU_RE = /^\d{19}$/;

/** 단지 id → { 대표 PNU, 필지 목록(대표 먼저, 나머지 오름차순) } */
export function complexPnus(input: ComplexPnuInput): Map<string, { rep: string | null; pnus: string[] }> {
  const extra = new Map<string, string[]>();
  for (const f of input.parcels) extra.set(f.id, f.pnus.filter((p) => PNU_RE.test(p)));
  const out = new Map<string, { rep: string | null; pnus: string[] }>();
  const put = (id: string, pnu: string | null) => {
    const rep = pnu && PNU_RE.test(pnu) ? pnu : null;
    const rest = [...new Set(extra.get(id) ?? [])].filter((p) => p !== rep).sort();
    out.set(id, { rep, pnus: rep ? [rep, ...rest] : rest });
  };
  for (const c of input.apartments) put(c.complex_id, c.pnu);
  for (const o of input.officetels) put(o.officetel_id, o.pnu);
  return out;
}

export function targetPnus(input: ComplexPnuInput): Set<string> {
  const s = new Set<string>();
  for (const v of complexPnus(input).values()) for (const p of v.pnus) s.add(p);
  return s;
}

/** CSV 한 줄(큰따옴표로 감싼 칸, 칸 안 쉼표 없음 — 원자료 모양). 따옴표 안 공백도 지운다(2020년 파일은 토지코드 뒤에 공백 10칸이 붙어 있음) */
export function splitCsvLine(line: string): string[] {
  return line.split(',').map((c) => c.trim().replace(/^"(.*)"$/, '$1').trim());
}

export interface ParsedYear {
  year: number;
  rowsRaw: number;
  kept: { pnu: string; point: LandPricePoint }[];
  problems: string[];
}

/** 연도 파일 하나(이미 글자로 바꾼 CSV)를 읽어 거를 필지만 남긴다 */
export function parseYearCsv(text: string, year: number, targets: ReadonlySet<string>): ParsedYear {
  const lines = text.split(/\r?\n/);
  const head = splitCsvLine((lines[0] ?? '').replace(/^\u{FEFF}/u, ''));
  const problems: string[] = [];
  const idx = (name: string) => head.indexOf(name);
  for (const h of CSV_HEADER) if (idx(h) < 0) problems.push(`${year}년 파일 머리에 "${h}" 열이 없어요`);
  if (problems.length) return { year, rowsRaw: 0, kept: [], problems };
  const iPnu = idx('토지코드');
  const iPrice = idx('공시지가(원/㎡)');
  const iSgg = idx('시군구코드');
  const iYear = idx('기준년도');
  const iBase = idx('기준년월');
  let rowsRaw = 0;
  const kept: { pnu: string; point: LandPricePoint }[] = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    rowsRaw++;
    const a = splitCsvLine(line);
    if (a[iSgg] !== LAND_PRICE_SGG) continue;
    const pnu = a[iPnu] ?? '';
    if (!targets.has(pnu)) continue;
    const y = Number(a[iYear]);
    const price = Number(a[iPrice]);
    const base = a[iBase] ?? '';
    if (y !== year) problems.push(`${year}년 파일에 기준년도 ${a[iYear]} 줄(${pnu})`);
    else if (!Number.isInteger(price) || price <= 0) problems.push(`${year}년 ${pnu} 공시지가 값이 양의 정수가 아니에요(${a[iPrice]})`);
    else if (!/^\d{4}-\d{2}-\d{2}$/.test(base) || !base.startsWith(`${year}-`)) problems.push(`${year}년 ${pnu} 기준년월 모양이 달라요(${base})`);
    else kept.push({ pnu, point: { year, price_per_m2: price, base_date: base } });
  }
  return { year, rowsRaw, kept, problems };
}

/** 여러 해를 필지별로 합친다(같은 필지·같은 연도는 한 줄만 — 1월 1일 기준 → 가장 이른 기준일) */
export function mergeYears(years: readonly ParsedYear[]): { parcels: Record<string, LandPricePoint[]>; dropped: number } {
  const by = new Map<string, Map<number, LandPricePoint>>();
  let dropped = 0;
  for (const y of years)
    for (const { pnu, point } of y.kept) {
      const m = by.get(pnu) ?? new Map<number, LandPricePoint>();
      by.set(pnu, m);
      const had = m.get(point.year);
      if (!had) m.set(point.year, point);
      else {
        dropped++;
        const jan = `${point.year}-01-01`;
        const better = had.base_date === jan ? had : point.base_date === jan ? point : point.base_date < had.base_date ? point : had;
        m.set(point.year, better);
      }
    }
  const parcels: Record<string, LandPricePoint[]> = {};
  for (const pnu of [...by.keys()].sort()) parcels[pnu] = [...by.get(pnu)!.values()].sort((a, b) => a.year - b.year);
  return { parcels, dropped };
}

export function countPoints(parcels: Record<string, readonly unknown[]>): number {
  return Object.values(parcels).reduce((s, v) => s + v.length, 0);
}

/** 화면용 결과 파일(같은 입력이면 같은 글 — 실행 시각 없음, 받은 날짜는 SOURCE.json 값) */
export function buildLandPriceFile(src: LandPriceSource, data: LandPriceParcels, input: ComplexPnuInput): LandPriceFile {
  const map = complexPnus(input);
  const complexes: LandPriceFile['complexes'] = {};
  const used = new Set<string>();
  let withData = 0;
  let noRep = 0;
  let repNoData = 0;
  let multi = 0;
  for (const id of [...map.keys()].sort()) {
    const v = map.get(id)!;
    complexes[id] = { rep_pnu: v.rep, pnus: v.pnus };
    for (const p of v.pnus) if (data.parcels[p]?.length) used.add(p);
    if (!v.rep) noRep++;
    else if (data.parcels[v.rep]?.length) withData++;
    else repNoData++;
    if (v.pnus.length > 1) multi++;
  }
  const parcels: LandPriceFile['parcels'] = {};
  for (const p of [...used].sort()) parcels[p] = data.parcels[p]!;
  return {
    version: 1,
    unit: '원/㎡',
    source: {
      dataset_id: LAND_PRICE_DATASET.id,
      title: src.title,
      publisher: src.publisher,
      page_url: src.page_url,
      license: src.license,
      fetched_on: src.fetched_at.slice(0, 10),
      year_from: src.year_from,
      year_to: src.year_to,
      verified: src.verified,
    },
    counts: { complexes: map.size, with_data: withData, no_rep_pnu: noRep, rep_no_data: repNoData, multi_parcel: multi },
    complexes,
    parcels,
  };
}

export const jsonText = (v: unknown): string => JSON.stringify(v) + '\n';
export const prettyText = (v: unknown): string => JSON.stringify(v, null, 2) + '\n';

/** check:land-price 검사(파일을 고치지 않음). today = 'YYYY-MM-DD'(서울) */
export function checkLandPrice(args: {
  source: unknown;
  parcels: unknown;
  publicFile: unknown;
  input: ComplexPnuInput;
  today: string;
  sourceSchema: { safeParse: (v: unknown) => { success: boolean; data?: unknown; error?: { issues: { path: PropertyKey[]; message: string }[] } } };
  parcelsSchema: { safeParse: (v: unknown) => { success: boolean; data?: unknown; error?: { issues: { path: PropertyKey[]; message: string }[] } } };
  /** 빌드 결과를 다시 만들어 비교할 글 */
  rebuild: (src: LandPriceSource, data: LandPriceParcels) => string;
  publicText: string | null;
  /** src/config/landPrice.ts LAND_PRICE_VERIFIED(접힌 머리 '확인 전' 배지) */
  appVerified: boolean;
}): string[] {
  const out: string[] = [];
  const s = args.sourceSchema.safeParse(args.source);
  if (!s.success) {
    for (const i of s.error!.issues.slice(0, 10)) out.push(`SOURCE.json ${i.path.join('.') || '(전체)'}: ${i.message}`);
    return out;
  }
  const src = s.data as LandPriceSource;
  const p = args.parcelsSchema.safeParse(args.parcels);
  if (!p.success) {
    for (const i of p.error!.issues.slice(0, 10)) out.push(`parcels.json ${i.path.join('.') || '(전체)'}: ${i.message}`);
    return out;
  }
  const data = p.data as LandPriceParcels;
  const thisYear = Number(args.today.slice(0, 4));
  // P63-1 결정 H: 영현이 고칠 곳은 SOURCE.json 한 곳 — verified true면 확인한 날(오늘 이후 불가)·확인한 사람(영현)이 있어야 한다
  if (src.verified && !src.checked_on) out.push('SOURCE.json: verified true면 checked_on(확인한 날)이 있어야 해요');
  if (src.verified && src.checked_on && src.checked_on > args.today) out.push(`SOURCE.json: checked_on ${src.checked_on}이 오늘(${args.today})보다 뒤예요`);
  if (src.verified && src.checked_by !== '영현') out.push('SOURCE.json: verified true면 checked_by가 "영현"이어야 해요');
  if (src.year_from > src.year_to) out.push('SOURCE.json: year_from > year_to');
  if (src.year_to > thisYear) out.push(`SOURCE.json: year_to ${src.year_to}가 올해(${thisYear})보다 뒤예요`);
  const fileYears = src.files.map((f) => f.year);
  if (new Set(fileYears).size !== fileYears.length) out.push('SOURCE.json files: 같은 연도가 두 번 있어요');
  for (const f of src.files) if (f.rows_kept === 0) out.push(`SOURCE.json files ${f.year}: 거른 행이 0이에요(파일 모양이 바뀌었는지 확인)`);
  if (src.files.reduce((a, f) => a + f.rows_raw, 0) !== src.rows_raw_total) out.push('SOURCE.json: files rows_raw 합 ≠ rows_raw_total');
  const pts = countPoints(data.parcels);
  if (pts !== src.rows_filtered) out.push(`거른 행 수가 달라요: parcels.json ${pts} ≠ SOURCE.json rows_filtered ${src.rows_filtered}`);
  if (src.files.reduce((a, f) => a + f.rows_kept, 0) - src.rows_duplicate_dropped !== src.rows_filtered)
    out.push('SOURCE.json: files rows_kept 합 − rows_duplicate_dropped ≠ rows_filtered');
  const targets = targetPnus(args.input);
  if (src.target_pnus !== targets.size) out.push(`SOURCE.json target_pnus ${src.target_pnus} ≠ 지금 단지 필지 ${targets.size}(단지 자료가 바뀌었으면 fetch:land-price를 다시)`);
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [pnu, arr] of Object.entries(data.parcels)) {
    if (!targets.has(pnu)) out.push(`parcels.json ${pnu}: 이 앱 단지 필지가 아니에요`);
    const ys = new Set<number>();
    for (const pt of arr) {
      if (!Number.isInteger(pt.price_per_m2) || pt.price_per_m2 <= 0) out.push(`${pnu} ${pt.year}: 값이 양의 정수가 아니에요`);
      if (ys.has(pt.year)) out.push(`${pnu} ${pt.year}: 연도가 두 번 있어요`);
      ys.add(pt.year);
      if (pt.year > thisYear) out.push(`${pnu} ${pt.year}: 미래 연도예요`);
      if (!pt.base_date.startsWith(`${pt.year}-`)) out.push(`${pnu} ${pt.year}: 기준일 ${pt.base_date}이 그 해가 아니에요`);
      minY = Math.min(minY, pt.year);
      maxY = Math.max(maxY, pt.year);
    }
  }
  if (pts && (minY !== src.year_from || maxY !== src.year_to)) out.push(`SOURCE.json 연도 범위 ${src.year_from}~${src.year_to} ≠ 자료 ${minY}~${maxY}`);
  if (args.appVerified !== src.verified) out.push(`src/config/landPrice.ts LAND_PRICE_VERIFIED(${args.appVerified}) ≠ SOURCE.json verified(${src.verified})`);
  // 결과 파일: 단지 id·PNU는 지금 단지 자료에 있어야 하고, 다시 만든 글과 같아야 한다
  const want = args.rebuild(src, data);
  if (args.publicText === null) out.push('public/data/gangnam/complex-land-price.json이 없어요(npm run build:land-price)');
  else if (args.publicText !== want) out.push('public/data/gangnam/complex-land-price.json이 SOURCE.json·parcels.json과 달라요(npm run build:land-price)');
  const pub = args.publicFile as LandPriceFile | null;
  if (pub && typeof pub === 'object' && pub.complexes) {
    const map = complexPnus(args.input);
    for (const [id, v] of Object.entries(pub.complexes)) {
      const known = map.get(id);
      if (!known) out.push(`결과 파일 단지 ${id}: 단지 자료에 없어요`);
      else for (const q of v.pnus) if (!known.pnus.includes(q)) out.push(`결과 파일 ${id} ${q}: 그 단지 필지가 아니에요`);
    }
  }
  return out;
}
