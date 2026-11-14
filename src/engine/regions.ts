/**
 * P8 C S12 지역 목록(법정동 단위). 순수 함수(React·fetch·Date 없음).
 *
 * 원칙: 점수·순위를 만들지 않는다. 여러 지표를 합친 값을 만들지 않는다. 지표는 각각 사실 값(중앙값·건수·변동률)이고,
 * 정렬은 사용자가 고른 기준 하나로만 한다. 계획·사업 고시는 근거로 세기만 하고 가격·정렬 값에 섞지 않는다.
 *
 * 동마다:
 *   1. 조건 맞는 단지×평형대 수: 고른 평형대 행 중 추정 중심 ≤ 최대 매입가(mid_basis), 하한 ≤ 최대 매입가(low_basis),
 *      등급별 건수. 추정 없음 행은 세지 않고 no_estimate로 따로. 최대 매입가가 없으면 조건 필터 없이(null).
 *   2. 고른 평형대 추정 중심의 중앙값과 행 수
 *   3. 전세가율 중앙값 = 같은 키(단지×평형대) rent-compare 전세 중앙값 ÷ 추정 중심. 둘 다 있는 행만
 *   4. 전월세 전환율 중앙값(단지 기준 행만, conv_scope 'complex')
 *   5. 3년 변동률(index.json dong_change_3y, null 그대로)
 *   6. 필요 연 상승률: 동 중앙값을 매입가로 기회비용 엔진을 다시 부른다(requiredGrowth, 대출은 그 매입가로 다시 맞춘 한도).
 *      중앙값이 최대 매입가를 넘으면 계산하지 않는다(over_max).
 *   7. 계획·사업 고시: 이 동에만 붙은 applies 항목 수(tier_class별), 사업 수(단계별), 진행 중 기한 수.
 *      강남구 전체(sgg_all)·시 전체(city_wide) 항목은 동별로 세지 않고 표 위에 따로 보인다.
 */
import type { EstimateRow, Grade } from '../data/estimates';
import type { GosiFile, GosiItem, GosiProject } from '../data/gosi';
import type { RentCompareRow } from '../data/rentCompare';
import type { AreaBand } from './areaBand';
import { median } from './stats';
import { man } from './trace';
import type { Trace } from './types';

/** 자료가 이보다 적으면 화면에서 흐리게 "자료 적음" */
export const REGION_LOW_N = 3;

export interface DongRef {
  bjd_code: string;
  dong_name: string;
}

export interface ComplexRef {
  complex_id: string;
  name: string;
  bjd_code: string;
}

/** 동 중앙값으로 다시 계산한 필요 연 상승률(호출하는 쪽이 loan·opportunity 엔진으로 계산해 넘긴다) */
export type RequiredGrowthResult =
  | { status: 'ok'; g: number | null; trace: Trace }
  | { status: 'pending'; ruleKeys: string[] }
  | { status: 'missing'; missing: string[] };

export type RequiredG =
  | { status: 'ok'; value: number | null; trace: Trace }
  | { status: 'over_max' }
  | { status: 'no_price' }
  | { status: 'no_funding' }
  | { status: 'pending'; ruleKeys: string[] }
  | { status: 'missing'; missing: string[] };

export interface Metric {
  value: number | null;
  n: number;
}

export interface RegionRow {
  bjd_code: string;
  dong_name: string;
  matches: {
    /** 추정 중심 ≤ 최대 매입가 행 수. 최대 매입가가 없으면 null */
    mid_basis: number | null;
    /** 범위 하한 ≤ 최대 매입가 행 수. 최대 매입가가 없으면 null */
    low_basis: number | null;
    /** 중심 기준 맞는 행의 등급별 수(최대 매입가가 없으면 추정 있는 모든 행) */
    by_grade: Record<Grade, number>;
    /** 고른 평형대 행 중 추정 없음 */
    no_estimate: number;
    /** 고른 평형대 행 중 추정 있음 */
    estimated: number;
  };
  median_price: Metric;
  jeonse_ratio: Metric;
  conv_rate: Metric;
  change_3y: Metric;
  required_g: RequiredG;
  gosi: {
    applies_by_class: { a: number; b: number; c: number };
    projects_by_stage: Record<string, number>;
    open_deadlines: number;
    /** 이 동에만 붙은 항목·사업(강남구 전체·시 전체 제외) */
    item_keys: string[];
    project_keys: string[];
    /** 항목 + 사업 건수(정렬 기준 '계획·사업 고시 수'). 다른 지표와 합치지 않는다 */
    count: number;
  };
  trace: Record<'matches' | 'median_price' | 'jeonse_ratio' | 'conv_rate' | 'change_3y', Trace>;
}

export interface RegionsInput {
  dongs: readonly DongRef[];
  complexes: readonly ComplexRef[];
  estimates: readonly EstimateRow[];
  rents: readonly RentCompareRow[];
  dongChange: readonly { bjd_code: string; change_pct: number | null; n: number }[];
  /** 지수 첫 달~기준월(근거 문구) */
  changeWindow: { from: string; to: string } | null;
  gosi: Pick<GosiFile, 'items' | 'projects' | 'by_bjd'> | null;
  band: AreaBand;
  /** S09 "고른 대출 포함" 최대 매입가. 없으면 조건 필터 없이 */
  maxPriceMan: number | null;
  /** 등급 A·B만 셈 */
  gradeABOnly: boolean;
  requiredGrowth: ((priceMan: number) => RequiredGrowthResult) | null;
}

const tr = (formula: string, assumptions: Trace['assumptions'] = []): Trace => ({
  formula,
  rules: [],
  assumptions,
  warnings: [],
});
const pct = (r: number) => `${(r * 100).toFixed(2)}%`;
const grades = (g: Grade | null, abOnly: boolean) => g !== null && (!abOnly || g !== 'C');

/** 이 동에만 붙은 고시 항목(강남구 전체·시 전체 제외) */
export function dongItems(gosi: RegionsInput['gosi'], bjd: string): GosiItem[] {
  if (!gosi) return [];
  const keys = new Set(gosi.by_bjd[bjd]?.item_keys ?? []);
  return gosi.items.filter(
    (i) => keys.has(i.item_key) && i.tier === 'applies' && i.scope_basis !== 'sgg_all',
  );
}

export function dongProjects(gosi: RegionsInput['gosi'], bjd: string): GosiProject[] {
  if (!gosi) return [];
  const keys = new Set(gosi.by_bjd[bjd]?.project_keys ?? []);
  return gosi.projects.filter((p) => keys.has(p.project_key));
}

/** 표 위 한 줄: 강남구 전체·서울시 전체(그 밖 시·전국 포함)에 적용되는 applies 항목 */
export function areaWideItems(gosi: Pick<GosiFile, 'items'> | null): GosiItem[] {
  if (!gosi) return [];
  return gosi.items.filter(
    (i) => i.tier === 'applies' && (i.scope_basis === 'city_wide' || i.scope_basis === 'sgg_all'),
  );
}

export function computeRegions(x: RegionsInput): RegionRow[] {
  const dongOf = new Map(x.complexes.map((c) => [c.complex_id, c.bjd_code]));
  const rentOf = new Map(x.rents.map((r) => [`${r.complex_id}|${r.area_band}`, r]));
  const max = x.maxPriceMan;
  return x.dongs.map((d) => {
    const rows = x.estimates.filter(
      (r) => r.area_band === x.band && dongOf.get(r.complex_id) === d.bjd_code,
    );
    const est = rows.filter((r) => r.mid_man !== null && r.grade !== null);
    const counted = est.filter((r) => grades(r.grade, x.gradeABOnly));
    const mid = max === null ? counted : counted.filter((r) => r.mid_man! <= max);
    const low = max === null ? null : counted.filter((r) => r.low_man! <= max).length;
    const by_grade: Record<Grade, number> = { A: 0, B: 0, C: 0 };
    for (const r of mid) by_grade[r.grade!]++;

    const mids = est.map((r) => r.mid_man!);
    const medPrice: Metric = { value: mids.length ? median(mids) : null, n: mids.length };

    const ratios = est.flatMap((r) => {
      const rc = rentOf.get(`${r.complex_id}|${r.area_band}`);
      return rc?.jeonse_median_man ? [rc.jeonse_median_man / r.mid_man!] : [];
    });
    const conv = x.rents
      .filter(
        (r) =>
          r.area_band === x.band &&
          r.conv_scope === 'complex' &&
          r.conv_rate !== null &&
          dongOf.get(r.complex_id) === d.bjd_code,
      )
      .map((r) => r.conv_rate!);
    const ch = x.dongChange.find((c) => c.bjd_code === d.bjd_code) ?? null;

    let required_g: RequiredG;
    if (medPrice.value === null) required_g = { status: 'no_price' };
    else if (max === null || !x.requiredGrowth) required_g = { status: 'no_funding' };
    else if (medPrice.value > max) required_g = { status: 'over_max' };
    else {
      const r = x.requiredGrowth(medPrice.value);
      required_g = r.status === 'ok' ? { status: 'ok', value: r.g, trace: r.trace } : r;
    }

    const items = dongItems(x.gosi, d.bjd_code);
    const projects = dongProjects(x.gosi, d.bjd_code);
    const applies_by_class = { a: 0, b: 0, c: 0 };
    for (const i of items) if (i.tier_class) applies_by_class[i.tier_class]++;
    const projects_by_stage: Record<string, number> = {};
    for (const p of projects) {
      const k = p.stage_label ?? p.sub_stage_code;
      projects_by_stage[k] = (projects_by_stage[k] ?? 0) + 1;
    }

    const bandNote = { key: 'band', label: '평형대(전용면적 기준)', value: x.band };
    return {
      bjd_code: d.bjd_code,
      dong_name: d.dong_name,
      matches: {
        mid_basis: max === null ? null : mid.length,
        low_basis: low,
        by_grade,
        no_estimate: rows.length - est.length,
        estimated: est.length,
      },
      median_price: medPrice,
      jeonse_ratio: { value: ratios.length ? median(ratios) : null, n: ratios.length },
      conv_rate: { value: conv.length ? median(conv) : null, n: conv.length },
      change_3y: { value: ch?.change_pct ?? null, n: ch?.n ?? 0 },
      required_g,
      gosi: {
        applies_by_class,
        projects_by_stage,
        open_deadlines: projects.flatMap((p) => p.deadlines).filter((dl) => dl.status === 'open')
          .length,
        item_keys: items.map((i) => i.item_key),
        project_keys: projects.map((p) => p.project_key),
        count: items.length + projects.length,
      },
      trace: {
        matches: tr(
          max === null
            ? `최대 매입가가 없어 조건 필터 없이 추정 있는 행 ${counted.length}개`
            : `추정 중심 ≤ ${man(max)}인 단지×평형대 ${mid.length}개 (범위 하한 ≤ ${man(max)}이면 ${low}개)`,
          [
            bandNote,
            { key: 'grades', label: '센 등급', value: x.gradeABOnly ? 'A·B만' : 'A·B·C' },
            {
              key: 'no_estimate',
              label: '추정 없음(세지 않음)',
              value: `${rows.length - est.length}개`,
            },
          ],
        ),
        median_price: tr(
          medPrice.value === null
            ? '이 평형대 추정 행이 없어요'
            : `추정 중심 ${mids.length}개의 중앙값 = ${man(medPrice.value)}`,
          [bandNote],
        ),
        jeonse_ratio: tr(
          ratios.length
            ? `단지×평형대마다 최근 12개월 신규 전세 중앙값 ÷ 추정 중심, ${ratios.length}개의 중앙값 = ${pct(median(ratios))}`
            : '전세 중앙값과 추정 중심이 함께 있는 행이 없어요',
          [bandNote],
        ),
        conv_rate: tr(
          conv.length
            ? `단지 기준 전월세 전환율 ${conv.length}개의 중앙값 = ${pct(median(conv))}`
            : '단지 기준 전환율이 있는 행이 없어요(동으로 넓힌 값은 쓰지 않음)',
          [bandNote],
        ),
        change_3y: tr(
          ch?.change_pct === null || !ch
            ? '이 동 거래가 적어 시점 지수 변동률을 계산하지 않았어요'
            : `동 시점 지수 ${x.changeWindow ? `${x.changeWindow.from} → ${x.changeWindow.to}` : ''} 변동률 ${ch.change_pct.toFixed(1)}% (거래 ${ch.n}건)`,
          [{ key: 'past', label: '성격', value: '과거 기록(앞으로의 변동을 뜻하지 않음)' }],
        ),
      },
    };
  });
}

// ── 정렬·필터 ─────────────────────────────────────────────────

export const REGION_SORT_KEYS = [
  'matches',
  'median_price',
  'jeonse_ratio',
  'change_3y',
  'gosi',
  'name',
] as const;
export type RegionSortKey = (typeof REGION_SORT_KEYS)[number];
export type SortDir = 'asc' | 'desc';

export const REGION_SORT_LABEL: Record<RegionSortKey, string> = {
  matches: '조건 맞는 단지 수',
  median_price: '추정 시세 중앙값',
  jeonse_ratio: '전세가율',
  change_3y: '3년 변동률',
  gosi: '계획·사업 고시 수',
  name: '동 이름',
};

/** 정렬 기준 하나의 값. 값이 없으면 null(방향과 상관없이 맨 뒤) */
function sortValue(r: RegionRow, key: RegionSortKey): number | string | null {
  switch (key) {
    case 'matches':
      return r.matches.mid_basis ?? r.matches.estimated;
    case 'median_price':
      return r.median_price.value;
    case 'jeonse_ratio':
      return r.jeonse_ratio.value;
    case 'change_3y':
      return r.change_3y.value;
    case 'gosi':
      return r.gosi.count;
    case 'name':
      return r.dong_name;
  }
}

export function sortRegions(
  rows: readonly RegionRow[],
  key: RegionSortKey,
  dir: SortDir,
): RegionRow[] {
  const sign = dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const va = sortValue(a, key);
    const vb = sortValue(b, key);
    if (va === null && vb !== null) return 1;
    if (vb === null && va !== null) return -1;
    if (va !== null && vb !== null && va !== vb)
      return (
        (typeof va === 'string' ? va.localeCompare(vb as string, 'ko') : va - (vb as number)) * sign
      );
    return a.dong_name.localeCompare(b.dong_name, 'ko');
  });
}

export interface RegionFilters {
  /** 계획·사업 고시가 있는 동만 */
  gosiOnly: boolean;
  /** 조건 맞는 단지가 있는 동만(최대 매입가가 없으면 적용하지 않음) */
  matchesOnly: boolean;
}

export function filterRegions(rows: readonly RegionRow[], f: RegionFilters): RegionRow[] {
  return rows.filter(
    (r) =>
      (!f.gosiOnly || r.gosi.count > 0) &&
      (!f.matchesOnly || r.matches.mid_basis === null || r.matches.mid_basis > 0),
  );
}

// ── 단지 목록(행 펼침·빈 상태) ────────────────────────────────

export interface ComplexMatch {
  complex_id: string;
  name: string;
  bjd_code: string;
  row: EstimateRow;
  jeonse_ratio: number | null;
  /** mid − 최대 매입가(빈 상태에서 차액). 최대 매입가가 없으면 null */
  over_by: number | null;
}

function toMatch(
  r: EstimateRow,
  c: ComplexRef,
  rentOf: Map<string, RentCompareRow>,
  max: number | null,
): ComplexMatch {
  const rc = rentOf.get(`${r.complex_id}|${r.area_band}`);
  return {
    complex_id: r.complex_id,
    name: c.name,
    bjd_code: c.bjd_code,
    row: r,
    jeonse_ratio: rc?.jeonse_median_man && r.mid_man ? rc.jeonse_median_man / r.mid_man : null,
    over_by: max === null || r.mid_man === null ? null : r.mid_man - max,
  };
}

/** 이 동의 조건 맞는 단지(중심 ≤ 최대 매입가, 최대 매입가가 없으면 추정 있는 모두), 추정 시세 낮은 순 */
export function dongComplexes(x: RegionsInput, bjd: string): ComplexMatch[] {
  const cx = new Map(x.complexes.map((c) => [c.complex_id, c]));
  const rentOf = new Map(x.rents.map((r) => [`${r.complex_id}|${r.area_band}`, r]));
  return x.estimates
    .filter((r) => {
      const c = cx.get(r.complex_id);
      return (
        c?.bjd_code === bjd &&
        r.area_band === x.band &&
        r.mid_man !== null &&
        grades(r.grade, x.gradeABOnly) &&
        (x.maxPriceMan === null || r.mid_man <= x.maxPriceMan)
      );
    })
    .map((r) => toMatch(r, cx.get(r.complex_id)!, rentOf, x.maxPriceMan))
    .sort((a, b) => a.row.mid_man! - b.row.mid_man! || a.name.localeCompare(b.name, 'ko'));
}

/** 빈 상태: 고른 평형대에서 추정 중심이 낮은 단지 n곳(추정 시세 낮은 순)과 최대 매입가와의 차액 */
export function lowestComplexes(x: RegionsInput, n = 5): ComplexMatch[] {
  const cx = new Map(x.complexes.map((c) => [c.complex_id, c]));
  const rentOf = new Map(x.rents.map((r) => [`${r.complex_id}|${r.area_band}`, r]));
  return x.estimates
    .filter((r) => r.area_band === x.band && r.mid_man !== null && cx.has(r.complex_id))
    .filter((r) => grades(r.grade, x.gradeABOnly))
    .sort((a, b) => a.mid_man! - b.mid_man! || a.complex_id.localeCompare(b.complex_id))
    .slice(0, n)
    .map((r) => toMatch(r, cx.get(r.complex_id)!, rentOf, x.maxPriceMan));
}

/** 어느 동에도 조건 맞는 단지가 없는지(최대 매입가가 있을 때만) */
export function noMatchesAnywhere(rows: readonly RegionRow[]): boolean {
  return rows.length > 0 && rows.every((r) => r.matches.mid_basis === 0);
}
