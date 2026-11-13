/**
 * 분석 입력 상태. 브라우저 localStorage에만 저장하고 밖으로 보내지 않는다.
 * 금액 단위는 만 원. 각 섹션은 빈 Partial 객체로 시작한다.
 * 필드는 P4(입력 폼)에서 확정한다. 여기서는 목업에 보이는 항목만 뼈대로 둔다.
 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { FlowState, LoanChoice, LoanType } from '../engine/flow';

export const ANALYSIS_STORAGE_KEY = 'propedia-analysis-v1';

export interface ConditionsInput {
  dealType: 'sale' | 'jeonse';
  propertyType: 'apt' | 'officetel' | 'villa' | 'house' | 'redevelopment';
  sizeBand: '10' | '20' | '30' | '40+';
  regions: string[];
  preferences: string[];
  exclusions: string[];
}

export interface FundingInput {
  cashMan: number;
  disposableAssetsMan: number;
  returningDepositMan: number;
  /** 대출을 함께 볼지: 'use' 함께 보기, 'none' 대출 없이. 화면 경로(engine/flow.ts)를 정한다. */
  loanChoice: LoanChoice;
  /** 함께 볼 대출 종류. 비어 있거나 'unknown'(아직 모르겠어요)이면 둘 다로 본다. */
  loanTypes: LoanType[];
}

export interface LoanCommonInput {
  annualIncomeMan: number;
  existingCreditMan: number;
  existingOtherMan: number;
  creditScoreBand: string;
}

export interface CreditInput {
  job: string;
  tenureMonths: number;
}

export interface MortgageInput {
  priceMan: number;
  sggCode: string;
  homesOwned: 'none' | 'first_buyer' | 'disposal' | 'keep_one_or_more';
  rateType: 'variable' | 'mixed' | 'periodic' | 'fixed';
}

export interface SelectedProductsInput {
  creditProductId: string | null;
  mortgageProductId: string | null;
}

export interface OpportunityInput {
  benchmark: 'deposit' | 'savings' | 'bluechip';
  benchmarkRate: number;
}

export interface AnalysisSections {
  conditions: Partial<ConditionsInput>;
  funding: Partial<FundingInput>;
  loanCommon: Partial<LoanCommonInput>;
  credit: Partial<CreditInput>;
  mortgage: Partial<MortgageInput>;
  selectedProducts: Partial<SelectedProductsInput>;
  opportunity: Partial<OpportunityInput>;
}

export type SectionKey = keyof AnalysisSections;

export interface AnalysisState extends AnalysisSections {
  /** 마지막 저장 시각(epoch ms). 저장 전이면 null. */
  updatedAt: number | null;
  setSection: <K extends SectionKey>(section: K, patch: AnalysisSections[K]) => void;
  reset: () => void;
}

const emptySections = (): AnalysisSections => ({
  conditions: {},
  funding: {},
  loanCommon: {},
  credit: {},
  mortgage: {},
  selectedProducts: {},
  opportunity: {},
});

export const useAnalysisStore = create<AnalysisState>()(
  persist(
    (set) => ({
      ...emptySections(),
      updatedAt: null,
      setSection: (section, patch) =>
        set((s) => ({
          [section]: { ...s[section], ...patch },
          updatedAt: Date.now(),
        })),
      reset: () => set({ ...emptySections(), updatedAt: Date.now() }),
    }),
    {
      name: ANALYSIS_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
    },
  ),
);

/** 화면 흐름(engine/flow.ts)에 넘길 상태. funding 객체 참조가 같으면 다시 그리지 않는다. */
export function useFlowState(): FlowState {
  const funding = useAnalysisStore((st) => st.funding);
  return { loanChoice: funding.loanChoice, loanTypes: funding.loanTypes };
}
