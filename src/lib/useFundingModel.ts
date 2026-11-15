/**
 * 화면용 계산 훅: store + rules/rates(/products) → FundingModel.
 * 상품 파일은 종류별로 필요한 화면에서만 받는다: S07 credit, S08 mortgage, S09 둘 다.
 * 이미 받아 둔 종류(캐시)는 요청 없이 계산에 함께 쓴다(선택한 상품 금리·권역 반영).
 */
import { useMemo } from 'react';
import { useRules } from '../data/loadRules';
import { useRates } from '../data/loadRates';
import { indicesLoader } from '../data/loadIndices';
import type { IndicesFile } from '../data/indices';
import { useCreditProducts, useMortgageProducts } from '../data/loadProducts';
import { todayKst } from '../data/format';
import { useSections, type AnalysisSections } from '../store/analysis';
import { computeFunding, type FundingModel } from './fundingModel';
import type { CreditProduct, MortgageProduct, Product, RatesFile, Rule } from '../data/types';

export type LoanProductKind = 'mortgage' | 'credit';
type FileStatus = 'loading' | 'error' | 'ready';

export interface FundingView {
  status: 'loading' | 'error' | 'ready';
  error: string | null;
  model: FundingModel | null;
  rules: readonly Rule[] | null;
  rates: RatesFile | null;
  /** P16 주가지수 통계(비교 기준이 주가지수이거나 opts.indices일 때 받는다) */
  indices: IndicesFile | null;
  /** 받은 상품(요청한 종류 + 이미 캐시된 종류) */
  mortgageProducts: MortgageProduct[] | null;
  creditProducts: CreditProduct[] | null;
  /** 금리·상품 파일 상태(없어도 계산은 한다). 상품은 요청한 종류를 모두 합친 상태 */
  ratesStatus: FileStatus;
  productsStatus: FileStatus | 'off';
  sections: AnalysisSections;
  asOf: string;
}

function combine(states: FileStatus[]): FileStatus | 'off' {
  if (states.length === 0) return 'off';
  if (states.includes('error')) return 'error';
  if (states.includes('loading')) return 'loading';
  return 'ready';
}

export function useFundingView(
  opts: {
    productKinds?: readonly LoanProductKind[];
    sections?: AnalysisSections;
    /** P16 S10·S11은 비교 기준 선택지·표를 위해 늘 받는다 */
    indices?: boolean;
  } = {},
) {
  const live = useSections();
  const sections = opts.sections ?? live;
  const kinds = opts.productKinds ?? [];
  const rulesState = useRules();
  const ratesState = useRates();
  const indicesState = indicesLoader.useData(
    !!opts.indices || sections.opportunity.benchmark?.kind === 'index',
  );
  const mortgageState = useMortgageProducts(kinds.includes('mortgage'));
  const creditState = useCreditProducts(kinds.includes('credit'));
  const asOf = todayKst();

  const rules = rulesState.status === 'ready' ? rulesState.data.rules : null;
  const rates = ratesState.status === 'ready' ? ratesState.data : null;
  const indices = indicesState.status === 'ready' ? indicesState.data : null;
  const mortgageProducts = mortgageState.status === 'ready' ? mortgageState.data.products : null;
  const creditProducts = creditState.status === 'ready' ? creditState.data.products : null;
  const ratesSettled = ratesState.status !== 'loading';

  const products = useMemo<Product[] | null>(
    () =>
      mortgageProducts || creditProducts
        ? [...(mortgageProducts ?? []), ...(creditProducts ?? [])]
        : null,
    [mortgageProducts, creditProducts],
  );

  const model = useMemo(
    () =>
      rules && ratesSettled ? computeFunding(sections, { rules, asOf, rates, products }) : null,
    [rules, ratesSettled, rates, products, sections, asOf],
  );

  const view: FundingView = {
    status: rulesState.status === 'error' ? 'error' : model ? 'ready' : 'loading',
    error: rulesState.error,
    model,
    rules,
    rates,
    indices,
    mortgageProducts,
    creditProducts,
    ratesStatus: ratesState.status,
    productsStatus: combine([
      ...(kinds.includes('mortgage') ? [mortgageState.status] : []),
      ...(kinds.includes('credit') ? [creditState.status] : []),
    ]),
    sections,
    asOf,
  };
  return view;
}
