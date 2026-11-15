/**
 * 분석 입력 상태. 브라우저 localStorage에만 저장하고 밖으로 보내지 않는다.
 * 금액 단위는 만 원. 금액 입력은 빈 값(null·없음)과 0을 구분한다.
 */
import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { FlowState, LoanChoice, LoanType } from '../engine/flow';
import type { ScoreBand } from '../data/types';
import type { Homes, Region, Tier } from '../engine/types';
import type { AreaBand, AssetType, OfficetelBand } from '../engine/areaBand';
import type { Grade } from '../data/estimates';
import type { RegionSortKey, SortDir } from '../engine/regions';
import {
  REGIONS,
  ROOMS,
  SIZE_BANDS,
  DEAL_TYPES,
  labelOf,
  type CompareWith,
  type DealType,
  type Job,
  type PropertyType,
  type Rooms,
  type SizeBand,
  type Tenure,
} from '../config/options';

export const ANALYSIS_STORAGE_KEY = 'propedia-analysis-v1';
/** 최근 분석 최대 개수 */
export const RECENT_MAX = 5;

/** S01 매물 조건 */
export interface ConditionsInput {
  dealType?: DealType;
  propertyType?: PropertyType;
  /** 평형으로 고를지 방 수로 고를지(Segmented) */
  sizeMode?: 'size' | 'rooms';
  sizeBand?: SizeBand;
  /** 방 수는 평형으로 바꾸지 않고 따로 둔다 */
  rooms?: Rooms;
  /** 시군구 코드 */
  regions?: string[];
  /** config/preferences.ts의 id */
  preferences?: string[];
  exclusions?: string[];
}

/** S02 투자 가능 재산·대출 여부 */
export interface FundingInput {
  cashMan?: number | null;
  disposableAssetsMan?: number | null;
  returningDepositMan?: number | null;
  /** 대출을 함께 볼지: 'use' 함께 보기, 'none' 대출 없이. 화면 경로(engine/flow.ts)를 정한다. */
  loanChoice?: LoanChoice;
  /** 함께 볼 대출 종류. 비어 있거나 'unknown'(아직 모르겠어요)이면 둘 다로 본다. */
  loanTypes?: LoanType[];
}

/** S03 대출 공통 정보 */
export interface LoanCommonInput {
  annualIncomeMan?: number | null;
  creditScoreBand?: ScoreBand;
  /** 빈 값은 0으로 본다 */
  existingMortgageMan?: number | null;
  /** 신용대출 + 마이너스통장 약정 한도 합계 */
  existingCreditLimitMan?: number | null;
  existingOtherMan?: number | null;
  /** 월 상환액 직접 입력 토글 */
  monthlyOverrideOn?: boolean;
  monthlyPaymentMan?: number | null;
}

/** S05 신용대출 정보(저장만, 계산에는 쓰지 않는다) */
export interface CreditInfoInput {
  job?: Job;
  tenure?: Tenure;
}

/** S06 주택담보대출 정보 */
/** S06에서 고른 관심 단지(S13 지도 연결에서 쓴다) */
export interface SelectedComplex {
  complexId: string;
  name: string;
  /** 아파트 평형대 또는 오피스텔 면적 구간(O1~O4) */
  band: AreaBand | OfficetelBand;
  /** P10 B-6 오피스텔이면 'officetel'(없으면 아파트) */
  assetType?: AssetType;
}

/** 주택 시세 칸 값의 출처(칩 문구) */
export type PriceSource =
  | {
      kind: 'estimate';
      grade: Grade;
      baseMonth: string;
      lowMan: number;
      highMan: number;
      /** 층을 반영했으면 그 층(P6.1). 없으면 중간층 기준 */
      floor?: number | null;
    }
  | { kind: 'trade'; contractDate: string }
  | { kind: 'manual' }
  | { kind: 'no_estimate' };

export interface MortgageInfoInput {
  priceMan?: number | null;
  region?: Region;
  homes?: Homes;
  /** 만 34세 이하(저장만) */
  youthUnder34?: boolean;
  selectedComplex?: SelectedComplex | null;
  priceSource?: PriceSource | null;
  /** 고른 단지에서 살 층(선택). 비우면 중간층 기준 추정 */
  unitFloor?: number | null;
}

/** S07·S08 상품 선택과 금융권 탭 */
export interface SelectedProductsInput {
  credit?: string | null;
  mortgage?: string | null;
  creditTier?: Tier;
  mortgageTier?: Tier;
  /** S07 목록에 마이너스통장(overdraft)·기타 유형 포함. 기본은 일반신용대출만 */
  includeOverdraft?: boolean;
}

/** S10 예금 금리 선택: ECOS 저축성수신 / 은행 정기예금 12개월 중앙값 / 상위 5개 / 직접 입력(P8 A-3 은행권만) */
export type DepositRateSource = 'ecos' | 'finlife_median_bank' | 'finlife_top5_bank' | 'manual';
/** P7 때 저장된 선택 값(1·2금융권) → 은행권 값으로 읽는다 */
export const LEGACY_RATE_SOURCE: Record<string, DepositRateSource> = {
  finlife_median: 'finlife_median_bank',
  finlife_top5: 'finlife_top5_bank',
};
/** 활용 방식 */
export type UseKind = 'live' | 'jeonse' | 'wolse';
/** 기준 가격: S06에서 입력한 시세 / S09 최대 시세 */
export type PriceBasis = 'entered' | 'max';

/** S04 비교 기준(compareWith), S10 기회비용 조건 */
export interface OpportunityInput {
  compareWith?: CompareWith[];
  /** 보유기간(년, 1~30). 비우면 5년 */
  holdYears?: number | null;
  rateSource?: DepositRateSource;
  /** 직접 입력 예금 금리(연 %, 3.5 = 3.5%) */
  manualRatePct?: number | null;
  /** 활용 방식. 비우면 실거주 */
  use?: UseKind;
  /** 전세: 받을 보증금 */
  jeonseDepositMan?: number | null;
  /** 월세: 보증금(필수)·월세(선택) */
  wolseDepositMan?: number | null;
  wolseRentMan?: number | null;
  /** 연 보유세(재산세+종부세, 선택) */
  holdingTaxMan?: number | null;
  /** 기타 연 비용(선택) */
  otherCostMan?: number | null;
  /** 어느 가격으로 계산할지(목업 S10 "어느 가격을 기준으로 볼까요?") */
  priceBasis?: PriceBasis;
}

/** S09 계산에 쓴 가정(사용자가 바꾼 값만). 없으면 기본값(최신 금리·규칙 가정)을 쓴다. */
export interface AssumptionsInput {
  /** 주담대 기본 금리(연 %, 4.5 = 4.5%) */
  mortgageRatePct?: number | null;
  mortgageTermMonths?: number | null;
}

/** P8 S12 지역 목록 화면 선택(평형대·정렬·필터). 저장은 이 브라우저(localStorage)에만 */
export interface RegionsViewInput {
  /** 평형대 칩. 비우면 S06 고른 단지 평형대 → 30평대 */
  band?: AreaBand;
  sortKey?: RegionSortKey;
  sortDir?: SortDir;
  /** 계획·사업 고시가 있는 동만 */
  gosiOnly?: boolean;
  /** 조건 맞는 단지가 있는 동만(기본 켬) */
  matchesOnly?: boolean;
  /** 등급 A·B만 셈 */
  gradeABOnly?: boolean;
  /** P10 B-6 주택 유형 칩: 아파트(기본) / 오피스텔 / 함께 보기 */
  assetType?: RegionsAssetView;
  /** 오피스텔 면적 구간 칩(O1~O4). 비우면 O2 */
  officetelBand?: OfficetelBand;
  /** 함께 보기 필터 */
  combinedType?: AssetType | 'all';
  combinedGrade?: 'A' | 'B' | 'C' | 'all';
  combinedBjd?: string | 'all';
  /** P11 A-4 열 선택(늘 보이는 열 제외, src/lib/regionColumns.ts). 비우면 기본 열 */
  columns?: string[];
  /** P11 B-4 S13에서 볼 법정동(S12 동 행 "지도에서 보기" 또는 S13 동 칩). 장소를 가리키는 값이라 URL에 넣지 않고 여기 둔다 */
  mapBjd?: string;
}

export type RegionsAssetView = 'apartment' | 'officetel' | 'both';

export interface AnalysisSections {
  conditions: ConditionsInput;
  funding: FundingInput;
  loanCommon: LoanCommonInput;
  credit: CreditInfoInput;
  mortgage: MortgageInfoInput;
  selectedProducts: SelectedProductsInput;
  opportunity: OpportunityInput;
  assumptions: AssumptionsInput;
  regions: RegionsViewInput;
}

export type SectionKey = keyof AnalysisSections;

export interface RecentAnalysis {
  id: string;
  label: string;
  /** 저장 시각(epoch ms) */
  savedAt: number;
  sections: AnalysisSections;
}

export interface AnalysisState extends AnalysisSections {
  /** 지금 분석의 id(최근 분석 스냅샷을 같은 분석끼리 묶는다) */
  analysisId: string;
  /** 마지막 저장 시각(epoch ms). 저장 전이면 null. */
  updatedAt: number | null;
  recent: RecentAnalysis[];
  setSection: <K extends SectionKey>(section: K, patch: Partial<AnalysisSections[K]>) => void;
  /** 입력을 모두 지우고 새 분석을 시작한다. 최근 분석은 남긴다. */
  reset: () => void;
  /** 지금 상태를 최근 분석에 저장(같은 분석이면 갱신). 최대 RECENT_MAX개. */
  saveRecent: (now?: number) => void;
  /** 최근 분석 스냅샷으로 복원 */
  restoreRecent: (id: string) => boolean;
}

export const emptySections = (): AnalysisSections => ({
  conditions: {},
  funding: {},
  loanCommon: {},
  credit: {},
  mortgage: {},
  selectedProducts: {},
  opportunity: {},
  assumptions: {},
  regions: {},
});

const SECTION_KEYS = Object.keys(emptySections()) as SectionKey[];

/** 분석 id(uuid v4). "새 분석 시작" 때 새로 만들고, 최근 분석을 복원하면 그 id를 이어 쓴다. */
export function newAnalysisId(): string {
  return crypto.randomUUID();
}

export function pickSections(s: AnalysisSections): AnalysisSections {
  const out = emptySections();
  for (const k of SECTION_KEYS)
    (out as unknown as Record<string, unknown>)[k] = structuredClone(s[k] ?? {});
  return out;
}

/** 입력이 하나도 없는지(모든 섹션이 빈 값) */
export function hasAnyInput(s: AnalysisSections): boolean {
  return SECTION_KEYS.some((k) =>
    Object.values((s[k] ?? {}) as Record<string, unknown>).some(
      (v) => v !== undefined && v !== null && !(Array.isArray(v) && v.length === 0),
    ),
  );
}

/** 최근 분석 라벨: "강남구 · 30평대 매매" */
export function recentLabel(s: AnalysisSections): string {
  const c = s.conditions;
  const region = (c.regions ?? []).map((code) => labelOf(REGIONS, code) ?? code).join('·');
  const size = c.sizeMode === 'rooms' ? labelOf(ROOMS, c.rooms) : labelOf(SIZE_BANDS, c.sizeBand);
  const deal = labelOf(DEAL_TYPES, c.dealType);
  const tail = [size, deal].filter(Boolean).join(' ');
  const parts = [region, tail].filter((x) => x && x.length > 0);
  return parts.length ? parts.join(' · ') : '조건 입력 전 분석';
}

export const useAnalysisStore = create<AnalysisState>()(
  persist(
    (set, get) => ({
      ...emptySections(),
      analysisId: newAnalysisId(),
      updatedAt: null,
      recent: [],
      setSection: (section, patch) =>
        set((s) => ({
          [section]: { ...s[section], ...patch },
          updatedAt: Date.now(),
        })),
      reset: () => set({ ...emptySections(), analysisId: newAnalysisId(), updatedAt: Date.now() }),
      saveRecent: (now = Date.now()) => {
        const s = get();
        const entry: RecentAnalysis = {
          id: s.analysisId,
          label: recentLabel(s),
          savedAt: now,
          sections: pickSections(s),
        };
        const rest = s.recent.filter((r) => r.id !== s.analysisId);
        set({ recent: [entry, ...rest].slice(0, RECENT_MAX) });
      },
      restoreRecent: (id) => {
        const r = get().recent.find((x) => x.id === id);
        if (!r) return false;
        set({ ...pickSections(r.sections), analysisId: r.id, updatedAt: Date.now() });
        return true;
      },
    }),
    {
      name: ANALYSIS_STORAGE_KEY,
      version: 2,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        ...pickSections(s),
        analysisId: s.analysisId,
        updatedAt: s.updatedAt,
        recent: s.recent,
      }),
      // v1(P0 뼈대)은 필드가 달라 버린다
      migrate: () => ({
        ...emptySections(),
        analysisId: newAnalysisId(),
        updatedAt: null,
        recent: [],
      }),
    },
  ),
);

/** 화면 흐름(engine/flow.ts)에 넘길 상태. funding 객체 참조가 같으면 다시 그리지 않는다. */
export function useFlowState(): FlowState {
  const funding = useAnalysisStore((st) => st.funding);
  return { loanChoice: funding.loanChoice, loanTypes: funding.loanTypes };
}

/** 지금 입력 섹션 묶음(계산·요약용). 섹션 객체 참조가 바뀔 때만 새 객체. */
export function useSections(): AnalysisSections {
  const conditions = useAnalysisStore((s) => s.conditions);
  const funding = useAnalysisStore((s) => s.funding);
  const loanCommon = useAnalysisStore((s) => s.loanCommon);
  const credit = useAnalysisStore((s) => s.credit);
  const mortgage = useAnalysisStore((s) => s.mortgage);
  const selectedProducts = useAnalysisStore((s) => s.selectedProducts);
  const opportunity = useAnalysisStore((s) => s.opportunity);
  const assumptions = useAnalysisStore((s) => s.assumptions);
  const regions = useAnalysisStore((s) => s.regions);
  return useMemo(
    () => ({
      regions,
      conditions,
      funding,
      loanCommon,
      credit,
      mortgage,
      selectedProducts,
      opportunity,
      assumptions,
    }),
    [
      conditions,
      funding,
      loanCommon,
      credit,
      mortgage,
      selectedProducts,
      opportunity,
      assumptions,
      regions,
    ],
  );
}
