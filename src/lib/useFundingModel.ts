/**
 * 화면용 계산 훅: store + rules/rates(/products) → FundingModel.
 * products.json은 상품 비교·결과 화면(S07~S09)에서만 불러온다(크기가 커서).
 */
import { useMemo } from 'react';
import { useRules } from '../data/loadRules';
import { useRates } from '../data/loadRates';
import { useProducts } from '../data/loadProducts';
import { todayKst } from '../data/format';
import { useSections, type AnalysisSections } from '../store/analysis';
import { computeFunding, type FundingModel } from './fundingModel';
import type { ProductsFile, RatesFile, Rule } from '../data/types';

export interface FundingView {
  status: 'loading' | 'error' | 'ready';
  error: string | null;
  model: FundingModel | null;
  rules: readonly Rule[] | null;
  rates: RatesFile | null;
  products: ProductsFile | null;
  /** 금리·상품 파일 상태(없어도 계산은 한다) */
  ratesStatus: 'loading' | 'error' | 'ready';
  productsStatus: 'loading' | 'error' | 'ready' | 'off';
  sections: AnalysisSections;
  asOf: string;
}

export function useFundingView(opts: { products?: boolean; sections?: AnalysisSections } = {}) {
  const live = useSections();
  const sections = opts.sections ?? live;
  const rulesState = useRules();
  const ratesState = useRates();
  const productsState = useProducts(opts.products === true);
  const asOf = todayKst();

  const rules = rulesState.status === 'ready' ? rulesState.data.rules : null;
  const rates = ratesState.status === 'ready' ? ratesState.data : null;
  const products = opts.products && productsState.status === 'ready' ? productsState.data : null;
  const ratesSettled = ratesState.status !== 'loading';

  const model = useMemo(
    () =>
      rules && ratesSettled
        ? computeFunding(sections, {
            rules,
            asOf,
            rates,
            products: products?.products ?? null,
          })
        : null,
    [rules, ratesSettled, rates, products, sections, asOf],
  );

  const view: FundingView = {
    status: rulesState.status === 'error' ? 'error' : model ? 'ready' : 'loading',
    error: rulesState.error,
    model,
    rules,
    rates,
    products,
    ratesStatus: ratesState.status,
    productsStatus: opts.products ? productsState.status : 'off',
    sections,
    asOf,
  };
  return view;
}
