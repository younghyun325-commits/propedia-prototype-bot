/**
 * P41 B-3 섹션 기본값·읽기 도우미(순수). zustand·persist·localStorage를 쓰지 않아 서버 함수(api/mcp)·node 테스트도 그대로 쓴다.
 * store/analysis.ts가 이 파일을 다시 내보낸다(기존 import는 그대로 둔다). 서버 쪽 계산 경로(lib/regionsModel·opportunityModel,
 * domain/countData)는 store/analysis 대신 이 파일을 읽는다 — store를 import하면 zustand 저장소가 만들어지기 때문이다.
 */
import type { AssetType } from '../engine/areaBand';
import type { AnalysisSections, DepositRateSource, RegionsAssetView, UseKind } from './analysis';

/** P12 A-1 listing 기본값 */
export const DEFAULT_ASSET_TYPES: readonly AssetType[] = ['apartment'];
export const DEFAULT_USE: UseKind = 'live';

/** P7 때 저장된 선택 값(1·2금융권) → 은행권 값으로 읽는다 */
export const LEGACY_RATE_SOURCE: Record<string, DepositRateSource> = {
  finlife_median: 'finlife_median_bank',
  finlife_top5: 'finlife_top5_bank',
};

export const emptySections = (): AnalysisSections => ({
  conditions: {},
  listing: { assetTypes: [...DEFAULT_ASSET_TYPES], use: DEFAULT_USE },
  preferences: {},
  funding: {},
  loanCommon: {},
  credit: {},
  mortgage: {},
  selectedProducts: {},
  opportunity: {},
  assumptions: {},
  regions: {},
  map: {},
});

/** 고른 매물 유형(표시·계산용, 아파트 → 오피스텔 순). 비어 있거나 없으면 기본값(아파트) */
export function listingAssetTypes(s: Pick<AnalysisSections, 'listing'>): AssetType[] {
  const t = s.listing?.assetTypes ?? [];
  const out = (['apartment', 'officetel'] as const).filter((x) => t.includes(x));
  return out.length ? out : [...DEFAULT_ASSET_TYPES];
}

/** 활용 방식. 없으면 매수 후 실거주 */
export function listingUse(s: Pick<AnalysisSections, 'listing'>): UseKind {
  return s.listing?.use ?? DEFAULT_USE;
}

/** S12·S13 표시 방식(유형 하나 → 그 유형, 둘 → 'both') */
export function assetViewOf(s: Pick<AnalysisSections, 'listing'>): RegionsAssetView {
  const t = listingAssetTypes(s);
  return t.length === 2 ? 'both' : t[0]!;
}
