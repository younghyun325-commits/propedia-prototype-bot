/**
 * P13 S13 동네 지도 계산(순수 함수). 조건 판정은 S12와 같은 엔진(engine/regions.ts)을 그대로 쓴다.
 * - firstSortedDong: S12에서 맨 위에 오는 동(같은 정렬·필터 규칙)
 * - dongSummaryOf: '이 동' 탭 숫자 = S12 같은 동 행(computeRegions)의 값 그대로(테스트로 고정)
 * - complexStatuses: 단지별 대표 행(조건 맞음 / 그 밖 / 받을 보증금 ≥ 추정 시세). P32부터 지도 핀 색은 engine/fit.ts
 * 점수·순위를 만들지 않는다.
 */
import {
  assetRows,
  computeRegions,
  educationOn,
  defaultSortDir,
  filterRegions,
  isDepositMode,
  sortRegions,
  type AssetRowItem,
  type RegionRow,
  type RegionSortKey,
  type RegionsInput,
  type SortDir,
} from '../engine/regions';
/** S12 엔진 행 상태(가격·교육, 추정 중심 기준). P32부터 지도 핀 색은 fit.ts가 정하고 이 값은 카드 행 고르기에만 쓴다 */
export type RowMatchStatus = 'match' | 'other' | 'deposit_ge';
import type { RegionsViewInput } from '../store/analysis';

export function s12Order(input: RegionsInput, rv: RegionsViewInput): RegionRow[] {
  const dep = isDepositMode(input.mode);
  const sortKey: RegionSortKey = rv.sortKey ?? (dep ? 'funds_needed' : 'matches');
  const sortDir: SortDir = rv.sortDir ?? defaultSortDir(sortKey);
  const filters = { gosiOnly: rv.gosiOnly ?? false, matchesOnly: rv.matchesOnly ?? true };
  const rows = computeRegions(input);
  const shown = sortRegions(filterRegions(rows, filters), sortKey, sortDir);
  return shown.length ? shown : sortRegions(rows, sortKey, sortDir);
}

/** S12에서 처음 정렬된 동(필터로 다 빠지면 필터 없이 첫 동) */
export function firstSortedDong(input: RegionsInput, rv: RegionsViewInput): string | null {
  return s12Order(input, rv)[0]?.bjd_code ?? null;
}

export interface DongSummary {
  bjd_code: string;
  dong_name: string;
  asset: 'apartment' | 'officetel';
  band: string;
  /** 조건 맞는 단지×평형대 수(중심 기준). 기준 금액이 없으면 null(추정 있는 행 수는 estimated) */
  matches: number | null;
  estimated: number;
  deposit_ge: number;
  /** 해당 평형대 추정 시세(중심) 중앙값 */
  median_price: number | null;
  median_n: number;
  /** 이 동에만 붙은 고시 항목 + 사업 수 */
  gosi_count: number;
  gosi_items: number;
  gosi_projects: number;
  /** P17 B-5 교육 조건을 골랐는지 */
  edu_on: boolean;
  /** 이 동 고른 평형대 추정 있는 단지 중 교육 조건을 모두 만족하는 단지 수(가격 조건과 상관없이). 교육 조건이 없으면 null */
  edu_pass: number | null;
  /** 가격 조건은 맞지만 교육 조건으로 빠진 수·판정 못한 수(S12 같은 동 행과 같음) */
  edu_excluded: number;
  edu_unknown: number;
}

export function dongSummaryOf(input: RegionsInput, bjd: string): DongSummary | null {
  const r = computeRegions(input).find((x) => x.bjd_code === bjd);
  if (!r) return null;
  return {
    bjd_code: r.bjd_code,
    dong_name: r.dong_name,
    asset: input.assetType ?? 'apartment',
    band: input.band,
    matches: r.matches.mid_basis,
    estimated: r.matches.estimated,
    deposit_ge: r.matches.deposit_ge_estimate,
    median_price: r.median_price.value,
    median_n: r.median_price.n,
    gosi_count: r.gosi.count,
    gosi_items: r.gosi.item_keys.length,
    gosi_projects: r.gosi.project_keys.length,
    edu_on: educationOn(input),
    edu_pass: educationOn(input)
      ? new Set(
          assetRows(input)
            .filter((x) => x.bjd_code === bjd && x.education?.status === 'pass')
            .map((x) => x.complex_id),
        ).size
      : null,
    edu_excluded: r.matches.education_excluded,
    edu_unknown: r.matches.education_unknown,
  };
}

/** 단지 → 대표 행(카드). 한 단지에 행이 여럿이면(평형대 하나라 보통 하나) 조건 맞음 > 보증금 ≥ 시세 > 그 밖 */
export function complexStatuses(inputs: readonly RegionsInput[]): {
  status: Map<string, RowMatchStatus>;
  rows: Map<string, AssetRowItem>;
} {
  const status = new Map<string, RowMatchStatus>();
  const rows = new Map<string, AssetRowItem>();
  const rank: Record<RowMatchStatus, number> = { match: 2, deposit_ge: 1, other: 0 };
  for (const x of inputs)
    for (const r of assetRows(x)) {
      const s: RowMatchStatus = r.deposit_ge ? 'deposit_ge' : r.matches === true ? 'match' : 'other';
      const prev = status.get(r.complex_id);
      if (!prev || rank[s] > rank[prev]) {
        status.set(r.complex_id, s);
        rows.set(r.complex_id, r);
      }
    }
  return { status, rows };
}
