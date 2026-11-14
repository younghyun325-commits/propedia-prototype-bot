/**
 * 금리·금융상품 조회. 순수 함수(React·fetch·Date 없음).
 * 상품은 비교 정보만 다룬다. 정렬은 "금리 낮은 순" 하나뿐이고 점수·추천 순위를 만들지 않는다.
 */
import type {
  CreditProduct,
  CreditType,
  DataSource,
  Product,
  ProductKind,
  RatesFile,
  ScoreBand,
} from '../data/types';

/** 화면에 쓰는 정렬 이름. "추천" 같은 말을 쓰지 않는다. */
export const PRODUCT_SORT_LABEL = '금리 낮은 순';

export interface ProductFilter {
  kind: ProductKind;
  tier?: 1 | 2;
  /** 주담대 담보 유형(응답 원문, 예: "아파트") */
  collateral?: string;
  /** 주담대 금리 유형('fixed'·'variable' 등) */
  rateType?: string;
  /** 신용대출 유형. 없으면 전부 */
  creditTypes?: readonly CreditType[];
}

/**
 * S07 목록에 보일 신용대출 유형. 기본은 일반신용대출만,
 * "마이너스통장 상품 포함"을 켜면 마이너스한도대출과 기타 유형을 함께 보인다.
 */
export function creditTypesShown(includeOverdraft: boolean): CreditType[] {
  return includeOverdraft ? ['general', 'overdraft', 'other'] : ['general'];
}

/** 정렬용 대표 금리: 주담대 최저(없으면 평균), 신용 평균, 예적금 기본 금리 */
export function representativeRate(p: Product): number | null {
  if (p.kind === 'mortgage') return p.rate_min ?? p.rate_avg;
  if (p.kind === 'credit') return p.rate_avg;
  return p.rate_base;
}

const cmpStr = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** 조건에 맞는 상품을 금리 낮은 순으로(금리 없는 상품은 뒤, 같으면 은행명·상품 ID 순). */
export function listProducts(products: readonly Product[], f: ProductFilter): Product[] {
  return products
    .filter(
      (p) =>
        p.kind === f.kind &&
        (f.tier === undefined || p.tier === f.tier) &&
        (f.collateral === undefined || (p.kind === 'mortgage' && p.collateral === f.collateral)) &&
        (f.rateType === undefined || (p.kind === 'mortgage' && p.rate_type === f.rateType)) &&
        (f.creditTypes === undefined ||
          (p.kind === 'credit' && f.creditTypes.includes(p.credit_type))),
    )
    .sort((a, b) => {
      const ra = representativeRate(a);
      const rb = representativeRate(b);
      if (ra !== rb) {
        if (ra === null) return 1;
        if (rb === null) return -1;
        return ra - rb;
      }
      return cmpStr(a.bank, b.bank) || cmpStr(a.product_id, b.product_id);
    });
}

/** 신용점수 구간의 공시 금리(연 %). 그 구간 값이 없으면 null(평균 금리로 대신하지 않는다). */
export function creditRateForScore(product: CreditProduct, band: ScoreBand): number | null {
  return product.rate_by_score[band];
}

export interface LatestRate {
  /** 연 % (4.66 = 4.66%) */
  value: number;
  /** YYYY-MM */
  month: string;
  label: string;
  source: DataSource;
}

/** 시계열 최신값. key가 없으면 null. */
export function latestRate(rates: RatesFile, key: string): LatestRate | null {
  const s = rates.series.find((x) => x.key === key);
  if (!s) return null;
  return { value: s.latest.value, month: s.latest.month, label: s.label, source: rates.source };
}

/** "2026-09" → "2026년 9월" */
export function formatMonthKo(month: string): string {
  const [y, m] = month.split('-');
  return `${y}년 ${Number(m)}월`;
}
