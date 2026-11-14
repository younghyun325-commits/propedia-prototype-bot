/**
 * derived → public/data/gangnam/*.json 화면용 결과물 만들기. 순수 함수(파일·네트워크 없음).
 *
 * - complexes.json: K-apt 단지 중 분류가 '아파트'·'주상복합'인 것(source 'kapt', 거래가 0건이어도 넣는다)
 *   + K-apt와 묶이지 않은 실거래 단지(source 'rtms_only'). 그 밖의 분류(도시형 생활주택·연립·빈 값)는 뺀다.
 * - 좌표: GIS건물통합정보 PNU 중심점(pnu-centroids.json)에서만. K-apt는 pnu + pnu_alt를 면적 가중으로 합치고,
 *   rtms_only·오피스텔은 실거래 PNU. 중심점이 없거나 강남구 경계 박스 밖이면 좌표를 비우고 의심 목록에 넣는다.
 * - trades.json / officetel-trades.json: 단지(건물) × 평형대별 최근 12개월 매매, 최대 30건, 최신순.
 *   해제 거래는 이미 빠져 있고(건수만 남김), 직거래는 deal_type으로 구분해 넣는다. 동(棟)은 넣지 않는다.
 * - rents.json / officetel-rents.json: 단지(건물) × 평형대별 최근 12개월 전세·월세 요약.
 * - presale-trades.json: 단지(K-apt 연결 또는 신축 예정) × 평형대별 최근 12개월 분양권·입주권 거래.
 * 상식 범위(금액 > 0, 면적 10~400㎡, 층 -5~80, 날짜가 기간 안) 밖의 거래는 빼고 경고로 남긴다.
 */
import { AREA_BANDS, areaBand, type AreaBand } from '../../src/engine/areaBand';
import {
  ComplexesFileSchema,
  GangnamStatsSchema,
  OfficetelsFileSchema,
  PresaleFileSchema,
  RentsFileSchema,
  SalesFileSchema,
  type Complex,
  type ComplexSource,
  type ComplexesFile,
  type CoordMeta,
  type GangnamSource,
  type GangnamStats,
  type MatchMethod,
  type Officetel,
  type OfficetelsFile,
  type PresaleFile,
  type RentGroup,
  type RentsFile,
  type SaleGroup,
  type SalesFile,
} from '../../src/data/gangnam';
import { mergePnuCentroids, outsideGangnam, type PnuCentroid } from './coords';
import { median } from './official';

export const RECENT_MONTHS = 12;
export const MAX_ROWS = 30;

export interface Period {
  from: string;
  to: string;
}

/** "2026-11" 기준 최근 n개월의 첫 달 */
export function monthsBack(to: string, n: number): string {
  const y = Number(to.slice(0, 4));
  const m = Number(to.slice(5, 7));
  const idx = y * 12 + (m - 1) - (n - 1);
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`;
}

/** 선형 보간 분위수(q 0~1) */
export function quantile(xs: readonly number[], q: number): number {
  const s = [...xs].sort((a, b) => a - b);
  if (!s.length) return NaN;
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return s[lo]! + (s[hi]! - s[lo]!) * (pos - lo);
}

const inMonths = (date: string, p: Period) => {
  const m = date.slice(0, 7);
  return m >= p.from && m <= p.to;
};

// ── 입력 레코드(derived *-matched.json) ──────────────────────

export interface SaleRec {
  id: string | null;
  contract_date: string;
  area_m2: number;
  floor: number;
  price_man: number;
  deal_type: string;
}
export interface RentRec {
  id: string | null;
  contract_date: string;
  area_m2: number;
  floor: number;
  deposit_man: number;
  monthly_man: number;
}
export interface PresaleRec {
  id: string;
  contract_date: string;
  area_m2: number;
  floor: number;
  price_man: number;
  trade_kind: 'presale_right' | 'occupancy_right';
}

/** 상식 범위 검사. 위반 이유 목록(없으면 빈 배열) */
export function rowViolations(
  r: { contract_date: string; area_m2: number; floor: number; amounts: number[] },
  period: Period,
): string[] {
  const v: string[] = [];
  if (r.amounts.some((a) => !(a > 0))) v.push('금액이 0 이하');
  if (!(r.area_m2 >= 10 && r.area_m2 <= 400)) v.push(`면적 ${r.area_m2}㎡가 10~400 밖`);
  if (!(Number.isInteger(r.floor) && r.floor >= -5 && r.floor <= 80))
    v.push(`층 ${r.floor}이 -5~80 밖`);
  if (!inMonths(r.contract_date, period)) v.push(`계약일 ${r.contract_date}이 기간 밖`);
  return v;
}

export function buildSaleGroups(
  rows: readonly SaleRec[],
  p12: Period,
  warn: (m: string) => void,
  label: string,
): { groups: SaleGroup[]; excluded: number } {
  const g = new Map<string, SaleRec[]>();
  let excluded = 0;
  for (const r of rows) {
    if (!r.id || !inMonths(r.contract_date, p12)) continue;
    const v = rowViolations({ ...r, amounts: [r.price_man] }, p12);
    if (v.length) {
      excluded++;
      warn(`${label} ${r.id} ${r.contract_date}: ${v.join(', ')} → 제외`);
      continue;
    }
    const k = `${r.id}|${areaBand(r.area_m2)}`;
    g.set(k, [...(g.get(k) ?? []), r]);
  }
  const groups = [...g]
    .map(([k, rs]) => {
      const [id, band] = k.split('|') as [string, AreaBand];
      const sorted = [...rs].sort((a, b) =>
        a.contract_date === b.contract_date
          ? b.floor - a.floor
          : a.contract_date < b.contract_date
            ? 1
            : -1,
      );
      return {
        id,
        band,
        count_12m: rs.length,
        trades: sorted.slice(0, MAX_ROWS).map((r) => ({
          contract_date: r.contract_date,
          area_m2: r.area_m2,
          floor: r.floor,
          price_man: r.price_man,
          deal_type: r.deal_type,
        })),
      };
    })
    .sort((a, b) =>
      a.id === b.id
        ? AREA_BANDS.indexOf(a.band) - AREA_BANDS.indexOf(b.band)
        : a.id < b.id
          ? -1
          : 1,
    );
  return { groups, excluded };
}

export function buildRentGroups(
  rows: readonly RentRec[],
  p12: Period,
  warn: (m: string) => void,
  label: string,
): RentGroup[] {
  const g = new Map<string, RentRec[]>();
  for (const r of rows) {
    if (!r.id || !inMonths(r.contract_date, p12)) continue;
    // 보증금 0원 월세가 있을 수 있어 보증금은 0 허용, 전세는 보증금 > 0
    const amounts = r.monthly_man > 0 ? [r.monthly_man] : [r.deposit_man];
    const v = rowViolations({ ...r, amounts }, p12);
    if (v.length) {
      warn(`${label} ${r.id} ${r.contract_date}: ${v.join(', ')} → 제외`);
      continue;
    }
    const k = `${r.id}|${areaBand(r.area_m2)}`;
    g.set(k, [...(g.get(k) ?? []), r]);
  }
  return [...g]
    .map(([k, rs]) => {
      const [id, band] = k.split('|') as [string, AreaBand];
      const j = rs.filter((r) => r.monthly_man === 0).map((r) => r.deposit_man);
      const mo = rs.filter((r) => r.monthly_man > 0);
      return {
        id,
        band,
        jeonse: j.length
          ? {
              count: j.length,
              deposit_median: Math.round(median(j)),
              deposit_p25: Math.round(quantile(j, 0.25)),
              deposit_p75: Math.round(quantile(j, 0.75)),
            }
          : null,
        monthly: mo.length
          ? {
              count: mo.length,
              deposit_median: Math.round(median(mo.map((r) => r.deposit_man))),
              rent_median: Math.round(median(mo.map((r) => r.monthly_man))),
            }
          : null,
      };
    })
    .sort((a, b) =>
      a.id === b.id
        ? AREA_BANDS.indexOf(a.band) - AREA_BANDS.indexOf(b.band)
        : a.id < b.id
          ? -1
          : 1,
    );
}

export function bandsOf(
  rows: readonly { id: string | null; area_m2: number }[],
  id: string,
): AreaBand[] {
  const set = new Set(rows.filter((r) => r.id === id).map((r) => areaBand(r.area_m2)));
  return AREA_BANDS.filter((b) => set.has(b));
}

// ── 전체 조립 ────────────────────────────────────────────────

/** complexes.json에 넣는 K-apt 분류(원문). 그 밖('기타')은 뺀다 */
export const INCLUDED_KAPT_TYPES = ['아파트', '주상복합'] as const;

export interface ComplexIn {
  complex_id: string;
  source: ComplexSource;
  kapt_code: string | null;
  name: string;
  kapt_type: string | null;
  bjd_code: string;
  dong_name: string;
  road_address: string;
  jibun_address: string;
  pnu: string | null;
  households: number | null;
  buildings: number | null;
  /** K-apt 최고층(P6.1). 없으면 null */
  top_floor?: number | null;
  approved_on: string | null;
  match_methods: MatchMethod[];
  apt_seqs: string[];
  build_year: number | null;
  /** 좌표에 쓰는 PNU(K-apt: pnu + pnu_alt, rtms_only: 실거래 PNU) */
  coord_pnus: string[];
}

export interface OfficetelIn {
  building_id: string;
  name: string;
  name_variants: string[];
  bjd_code: string;
  jibun: string;
  pnu: string;
  build_year: number | null;
}

export interface PresaleIn {
  id: string;
  name: string;
  linked: boolean;
  bjd_code: string;
  dong_name: string;
}

export interface BuildInput {
  now: string;
  period36: Period;
  sources: Record<
    'kapt' | 'apt' | 'aptRent' | 'offi' | 'offiRent' | 'presale' | 'coord',
    GangnamSource[]
  >;
  complexes: ComplexIn[];
  sales: SaleRec[];
  rents: RentRec[];
  officetels: OfficetelIn[];
  offiSales: SaleRec[];
  offiRents: RentRec[];
  presale: PresaleIn[];
  presaleRows: PresaleRec[];
  /** PNU → GIS건물통합정보 중심점 */
  centroids: ReadonlyMap<string, PnuCentroid>;
  coordMeta: CoordMeta | null;
  bjdName: ReadonlyMap<string, string>;
  /** 12개월 해제 제외 건수(매매) */
  cancelled12: { apt: number; offi: number; presale: number };
  /** 통계에만 쓰는 값 */
  statsExtra: Omit<
    GangnamStats,
    'generated_at' | 'sources' | 'period_36m' | 'coords' | 'sanity_warnings'
  >;
}

export interface BuildOutput {
  complexes: ComplexesFile;
  trades: SalesFile;
  rents: RentsFile;
  officetels: OfficetelsFile;
  officetelTrades: SalesFile;
  officetelRents: RentsFile;
  presale: PresaleFile;
  stats: GangnamStats;
  warnings: string[];
}

export function buildGangnam(inp: BuildInput): BuildOutput {
  const warnings: string[] = [];
  const warn = (m: string) => warnings.push(m);
  const p12: Period = { from: monthsBack(inp.period36.to, RECENT_MONTHS), to: inp.period36.to };
  // 좌표: PNU 중심점만. 없거나 경계 박스 밖이면 비우고 의심 목록으로
  const suspects: GangnamStats['coords']['suspects'] = [];
  const coordOf = (id: string, name: string, address: string, pnus: readonly string[]) => {
    const m = pnus.length ? mergePnuCentroids(pnus, inp.centroids) : null;
    if (!m) {
      suspects.push({
        id,
        name,
        address,
        lat: null,
        lon: null,
        reason: pnus.length ? 'GIS건물통합정보에 이 PNU의 건물이 없음' : 'PNU 없음',
      });
      return { lat: null, lon: null, coord_source: null };
    }
    if (outsideGangnam(m.lat, m.lon)) {
      suspects.push({ id, name, address, lat: m.lat, lon: m.lon, reason: '강남구 경계 박스 밖' });
      return { lat: null, lon: null, coord_source: null };
    }
    return { lat: m.lat, lon: m.lon, coord_source: 'gis_building' as const };
  };
  const all = (k: keyof BuildInput['sources']) => inp.sources[k];
  const uniq = (xs: GangnamSource[]) => [...new Map(xs.map((s) => [s.title, s])).values()];

  // 아파트 단지
  const count36 = (rows: readonly { id: string | null; contract_date: string }[], id: string) =>
    rows.filter((r) => r.id === id && inMonths(r.contract_date, inp.period36)).length;
  const included = (c: ComplexIn) =>
    c.source === 'rtms_only' ||
    (INCLUDED_KAPT_TYPES as readonly string[]).includes(c.kapt_type ?? '');
  const complexes: Complex[] = inp.complexes.filter(included).map((k) => {
    const id = k.complex_id;
    return {
      complex_id: id,
      source: k.source,
      name: k.name,
      kapt_code: k.kapt_code,
      kapt_type: k.kapt_type,
      bjd_code: k.bjd_code,
      dong_name: k.dong_name,
      road_address: k.road_address,
      jibun_address: k.jibun_address,
      pnu: k.pnu,
      households: k.households,
      buildings: k.buildings,
      top_floor: k.top_floor ?? null,
      approved_on: k.approved_on,
      build_year: k.build_year ?? (k.approved_on ? Number(k.approved_on.slice(0, 4)) : null),
      ...coordOf(id, k.name, k.road_address || k.jibun_address, k.coord_pnus),
      trade_count_36m: count36(inp.sales, id),
      area_bands: bandsOf(inp.sales, id),
      match_methods: k.match_methods,
      apt_seqs: k.apt_seqs,
    };
  });
  const complexIds = new Set(complexes.map((c) => c.complex_id));
  const sales = buildSaleGroups(
    inp.sales.filter((r) => r.id && complexIds.has(r.id)),
    p12,
    warn,
    '아파트 매매',
  );
  const rentGroups = buildRentGroups(
    inp.rents.filter((r) => r.id && complexIds.has(r.id)),
    p12,
    warn,
    '아파트 전월세',
  );

  // 오피스텔
  const officetels: Officetel[] = inp.officetels.map((b) => {
    const address = `서울특별시 강남구 ${inp.bjdName.get(b.bjd_code) ?? ''} ${b.jibun}`;
    return {
      building_id: b.building_id,
      name: b.name,
      name_variants: b.name_variants,
      bjd_code: b.bjd_code,
      dong_name: inp.bjdName.get(b.bjd_code) ?? '',
      jibun_address: address,
      pnu: b.pnu,
      build_year: b.build_year,
      ...coordOf(b.building_id, b.name, address, [b.pnu]),
      trade_count_36m: count36(inp.offiSales, b.building_id),
      area_bands: bandsOf([...inp.offiSales, ...inp.offiRents], b.building_id),
    };
  });
  const offiSales = buildSaleGroups(inp.offiSales, p12, warn, '오피스텔 매매');
  const offiRentGroups = buildRentGroups(inp.offiRents, p12, warn, '오피스텔 전월세');

  // 분양권
  const pg = new Map<string, PresaleRec[]>();
  let presaleExcluded = 0;
  for (const r of inp.presaleRows) {
    if (!inMonths(r.contract_date, p12)) continue;
    const v = rowViolations({ ...r, amounts: [r.price_man] }, p12);
    if (v.length) {
      presaleExcluded++;
      warn(`분양권 ${r.id} ${r.contract_date}: ${v.join(', ')} → 제외`);
      continue;
    }
    const k = `${r.id}|${areaBand(r.area_m2)}`;
    pg.set(k, [...(pg.get(k) ?? []), r]);
  }
  const presaleGroups = [...pg]
    .map(([k, rs]) => {
      const [id, band] = k.split('|') as [string, AreaBand];
      const sorted = [...rs].sort((a, b) =>
        a.contract_date < b.contract_date
          ? 1
          : a.contract_date > b.contract_date
            ? -1
            : b.floor - a.floor,
      );
      return {
        id,
        band,
        count_12m: rs.length,
        trades: sorted.slice(0, MAX_ROWS).map((r) => ({
          contract_date: r.contract_date,
          area_m2: r.area_m2,
          floor: r.floor,
          price_man: r.price_man,
          trade_kind: r.trade_kind,
        })),
      };
    })
    .sort((a, b) =>
      a.id === b.id
        ? AREA_BANDS.indexOf(a.band) - AREA_BANDS.indexOf(b.band)
        : a.id < b.id
          ? -1
          : 1,
    );
  void presaleExcluded;

  const base = { generated_at: inp.now, basis: 'exclusive_area' as const, period: p12 };
  const out: BuildOutput = {
    complexes: {
      generated_at: inp.now,
      sources: uniq([...all('kapt'), ...all('apt'), ...all('coord')]),
      basis: 'exclusive_area',
      period: inp.period36,
      coord: inp.coordMeta,
      complexes,
    },
    trades: {
      ...base,
      sources: uniq(all('apt')),
      property_type: 'apt',
      trade_kind: 'sale',
      cancelled_excluded_12m: inp.cancelled12.apt,
      groups: sales.groups,
    },
    rents: { ...base, sources: uniq(all('aptRent')), property_type: 'apt', groups: rentGroups },
    officetels: {
      generated_at: inp.now,
      sources: uniq([...all('offi'), ...all('offiRent'), ...all('coord')]),
      basis: 'exclusive_area',
      period: inp.period36,
      coord: inp.coordMeta,
      buildings: officetels,
    },
    officetelTrades: {
      ...base,
      sources: uniq(all('offi')),
      property_type: 'officetel',
      trade_kind: 'sale',
      cancelled_excluded_12m: inp.cancelled12.offi,
      groups: offiSales.groups,
    },
    officetelRents: {
      ...base,
      sources: uniq(all('offiRent')),
      property_type: 'officetel',
      groups: offiRentGroups,
    },
    presale: {
      ...base,
      sources: uniq([...all('presale'), ...all('kapt')]),
      cancelled_excluded_12m: inp.cancelled12.presale,
      complexes: inp.presale.map((p) => ({
        id: p.id,
        name: p.name,
        linked: p.linked,
        bjd_code: p.bjd_code,
        dong_name: p.dong_name,
        trade_count_36m: inp.presaleRows.filter(
          (r) => r.id === p.id && inMonths(r.contract_date, inp.period36),
        ).length,
      })),
      groups: presaleGroups,
    },
    stats: {
      generated_at: inp.now,
      sources: uniq(Object.values(inp.sources).flat()),
      period_36m: inp.period36,
      ...inp.statsExtra,
      coords: {
        source: 'gis_building',
        base_date: inp.coordMeta?.base_date ?? null,
        complexes_ok: complexes.filter((c) => c.lat !== null).length,
        complexes_total: complexes.length,
        officetels_ok: officetels.filter((o) => o.lat !== null).length,
        officetels_total: officetels.length,
        suspects,
      },
      sanity_warnings: warnings.slice(0, 50),
    },
    warnings,
  };
  return out;
}

// ── 검증 ─────────────────────────────────────────────────────

export const OUTPUT_SCHEMAS = {
  complexes: ComplexesFileSchema,
  trades: SalesFileSchema,
  rents: RentsFileSchema,
  officetels: OfficetelsFileSchema,
  officetelTrades: SalesFileSchema,
  officetelRents: RentsFileSchema,
  presale: PresaleFileSchema,
  stats: GangnamStatsSchema,
} as const;
export type OutputKey = keyof typeof OUTPUT_SCHEMAS;

export function zodErrors(out: Record<OutputKey, unknown>): string[] {
  const errs: string[] = [];
  for (const [k, schema] of Object.entries(OUTPUT_SCHEMAS) as [
    OutputKey,
    (typeof OUTPUT_SCHEMAS)[OutputKey],
  ][]) {
    const r = schema.safeParse(out[k]);
    if (!r.success) {
      errs.push(
        ...r.error.issues.slice(0, 10).map((i) => `${k}: ${i.path.join('.')} ${i.message}`),
      );
    }
  }
  return errs;
}

/**
 * 결과물 상식 검사(zod와 별개). 위반 목록을 돌려준다.
 * 금액 > 0, 면적 10~400㎡, 층 -5~80, 날짜가 기간 안, 단지 좌표가 강남구 경계 박스 안,
 * 좌표가 있으면 출처가 GIS건물통합정보.
 */
export function sanityCheck(
  out: Pick<
    BuildOutput,
    | 'complexes'
    | 'trades'
    | 'officetelTrades'
    | 'presale'
    | 'rents'
    | 'officetelRents'
    | 'officetels'
  >,
): string[] {
  const v: string[] = [];
  const sale = (f: SalesFile, label: string) => {
    for (const g of f.groups) {
      for (const t of g.trades) {
        const w = rowViolations({ ...t, amounts: [t.price_man] }, f.period);
        if (w.length) v.push(`${label} ${g.id} ${t.contract_date}: ${w.join(', ')}`);
      }
    }
  };
  sale(out.trades, '아파트 매매');
  sale(out.officetelTrades, '오피스텔 매매');
  for (const g of out.presale.groups) {
    for (const t of g.trades) {
      const w = rowViolations({ ...t, amounts: [t.price_man] }, out.presale.period);
      if (w.length) v.push(`분양권 ${g.id} ${t.contract_date}: ${w.join(', ')}`);
    }
  }
  for (const f of [out.rents, out.officetelRents]) {
    for (const g of f.groups) {
      const xs = [g.jeonse?.deposit_median, g.monthly?.rent_median].filter(
        (x): x is number => x !== undefined,
      );
      if (xs.some((x) => !(x > 0))) v.push(`전월세 ${g.id} ${g.band}: 금액이 0 이하`);
    }
  }
  for (const c of [...out.complexes.complexes, ...out.officetels.buildings]) {
    if (c.lat !== null && c.coord_source !== 'gis_building') {
      v.push(
        `${'complex_id' in c ? c.complex_id : c.building_id}: 좌표 출처가 gis_building이 아님`,
      );
    }
    if (outsideGangnam(c.lat, c.lon)) {
      v.push(
        `${'complex_id' in c ? c.complex_id : c.building_id} ${c.name}: 좌표 ${c.lat},${c.lon}가 강남구 경계 박스 밖`,
      );
    }
  }
  return v;
}
