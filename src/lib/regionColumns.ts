/**
 * P11 A-4 S12 지역 표 열 우선순위와 열 선택. 순수 함수.
 *   늘 보임(끌 수 없음): 동, 조건 맞는 수, 필요한 내 돈(전세·월세) 또는 추정 시세 중앙값(실거주), 계획·사업 고시
 *   기본 보임: 전세가율, 필요 상승률(전세·월세 모드에서는 추정 시세 중앙값도)
 *   기본 숨김: 전환율, 매매 3년 변동률, 전세 3년 변동률, 추정 없음, 커버리지
 * 오피스텔 모드에서는 3년 변동률 두 열을 늘 숨긴다(오피스텔 동별 지수 없음, P10 해석 확정).
 * 사용자가 고른 선택 열 목록은 store regions.columns(persist)에 저장한다. 늘 보이는 열은 저장 값과 상관없이 보인다.
 */
import type { DepositMode } from '../engine/funding';

export const REGION_COLUMN_IDS = [
  'dong',
  'matches',
  'median_price',
  'funds',
  'jeonse_ratio',
  'required_g',
  'conv_rate',
  'change_3y',
  'jeonse_change_3y',
  'no_estimate',
  'coverage',
  'gosi',
] as const;
export type RegionColumnId = (typeof REGION_COLUMN_IDS)[number];

export const REGION_COLUMN_LABEL: Record<RegionColumnId, string> = {
  dong: '동',
  matches: '가격·교육 조건 맞음(추정 중심)',
  median_price: '추정 시세 중앙값',
  funds: '필요한 내 돈',
  jeonse_ratio: '전세가율',
  required_g: '필요 연 상승률',
  conv_rate: '전환율',
  change_3y: '매매 3년 변동률',
  jeonse_change_3y: '전세 3년 변동률',
  no_estimate: '추정 없음',
  coverage: '커버리지',
  gosi: '계획·사업 고시',
};

export type ColumnTier = 'always' | 'default' | 'hidden';

export interface ColumnContext {
  mode: DepositMode;
  /** 오피스텔 모드(3년 변동률 두 열 없음) */
  officetel: boolean;
}

/** 이 조건에서 열이 있는지(없으면 열 선택 목록에도 나오지 않는다) */
export function columnAvailable(id: RegionColumnId, c: ColumnContext): boolean {
  const dep = c.mode !== 'live';
  if (id === 'funds') return dep;
  if (id === 'change_3y' || id === 'jeonse_change_3y') return !c.officetel;
  return true;
}

export function columnTier(id: RegionColumnId, c: ColumnContext): ColumnTier {
  const dep = c.mode !== 'live';
  switch (id) {
    case 'dong':
    case 'matches':
    case 'gosi':
      return 'always';
    case 'funds':
      return 'always';
    case 'median_price':
      return dep ? 'default' : 'always';
    case 'jeonse_ratio':
    case 'required_g':
      return 'default';
    default:
      return 'hidden';
  }
}

/** 선택 가능한 열(늘 보이는 열 제외)의 기본 켜짐 목록 */
export function defaultOptionalColumns(c: ColumnContext): RegionColumnId[] {
  return REGION_COLUMN_IDS.filter(
    (id) => columnAvailable(id, c) && columnTier(id, c) === 'default',
  );
}

/**
 * 보일 열(표 순서). saved = store에 저장한 선택 열(없으면 기본값). 늘 보이는 열은 saved와 상관없이 포함.
 * saved에 이 조건에서 없는 열이 있어도 무시한다.
 */
export function visibleColumns(
  c: ColumnContext,
  saved: readonly string[] | undefined,
): RegionColumnId[] {
  const on = new Set<string>(saved ?? defaultOptionalColumns(c));
  return REGION_COLUMN_IDS.filter(
    (id) => columnAvailable(id, c) && (columnTier(id, c) === 'always' || on.has(id)),
  );
}

/** 열 하나를 켜고 끈 새 선택 목록. 늘 보이는 열은 바꿀 수 없다(그대로 돌려준다) */
export function toggleColumn(
  c: ColumnContext,
  saved: readonly string[] | undefined,
  id: RegionColumnId,
): RegionColumnId[] {
  const cur = new Set<RegionColumnId>(
    (saved ?? defaultOptionalColumns(c)).filter((x): x is RegionColumnId =>
      (REGION_COLUMN_IDS as readonly string[]).includes(x),
    ),
  );
  if (columnTier(id, c) === 'always') return [...cur];
  if (cur.has(id)) cur.delete(id);
  else cur.add(id);
  return REGION_COLUMN_IDS.filter((x) => cur.has(x));
}

/** 열 머리에 붙이는 단위(숫자 열). 금액 열은 money.ts 표기를 그대로 써서 단위를 따로 붙이지 않는다 */
export const REGION_COLUMN_UNIT: Partial<Record<RegionColumnId, string>> = {
  matches: '개',
  jeonse_ratio: '%',
  required_g: '연 %',
  conv_rate: '%',
  change_3y: '%',
  jeonse_change_3y: '%',
  no_estimate: '개',
  coverage: '%',
};

/** 숫자 열(오른쪽 정렬) */
export const NUMERIC_COLUMNS: ReadonlySet<RegionColumnId> = new Set([
  'matches',
  'median_price',
  'funds',
  'jeonse_ratio',
  'required_g',
  'conv_rate',
  'change_3y',
  'jeonse_change_3y',
  'no_estimate',
  'coverage',
]);
