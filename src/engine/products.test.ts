import { describe, expect, it } from 'vitest';
import type { CreditProduct, Product, RatesFile } from '../data/types';
import {
  PRODUCT_SORT_LABEL,
  creditRateForScore,
  formatMonthKo,
  latestRate,
  listProducts,
} from './products';

const base = {
  disclosed_month: '2026-10',
  join_way: '인터넷',
  note: '',
  max_amount_man: null,
};
const mortgage = (
  id: string,
  bank: string,
  tier: 1 | 2,
  rate_min: number | null,
  rate_avg: number | null,
  extra: Partial<Extract<Product, { kind: 'mortgage' }>> = {},
): Product => ({
  ...base,
  product_id: id,
  bank,
  tier,
  name: `${bank} 주담대`,
  kind: 'mortgage',
  collateral: '아파트',
  rate_type: 'variable',
  repay_type: '분할상환방식',
  rate_min,
  rate_max: null,
  rate_avg,
  ...extra,
});

const credit: CreditProduct = {
  ...base,
  product_id: 'c1',
  bank: '가나은행',
  tier: 1,
  name: '신용',
  kind: 'credit',
  credit_type: 'general',
  rate_by_score: { '900+': 4.8, '800-899': 5.2, '700-799': 6.1, '<700': null },
  rate_avg: 5.4,
};

const products: Product[] = [
  mortgage('m3', '다라은행', 1, null, 4.0),
  mortgage('m1', '가나은행', 1, 4.2, 4.5),
  mortgage('m2', '나다은행', 1, 3.9, null, { rate_type: 'fixed' }),
  mortgage('m4', '마바은행', 1, null, null),
  mortgage('m5', '사아저축은행', 2, 3.5, 4.0),
  mortgage('m6', '가가은행', 1, 4.2, 4.6, { collateral: '아파트외' }),
  credit,
];

describe('listProducts', () => {
  it('금리 낮은 순(최저 → 없으면 평균), 금리 없으면 뒤, 같으면 은행명 순', () => {
    expect(listProducts(products, { kind: 'mortgage', tier: 1 }).map((p) => p.product_id)).toEqual([
      'm2',
      'm3',
      'm6',
      'm1',
      'm4',
    ]);
  });
  it('tier·collateral·rateType 필터', () => {
    expect(listProducts(products, { kind: 'mortgage', tier: 2 }).map((p) => p.product_id)).toEqual([
      'm5',
    ]);
    expect(
      listProducts(products, { kind: 'mortgage', collateral: '아파트외' }).map((p) => p.product_id),
    ).toEqual(['m6']);
    expect(
      listProducts(products, { kind: 'mortgage', rateType: 'fixed' }).map((p) => p.product_id),
    ).toEqual(['m2']);
    expect(listProducts(products, { kind: 'credit' })).toHaveLength(1);
  });
  it('정렬 이름은 "금리 낮은 순"(추천 아님)', () => {
    expect(PRODUCT_SORT_LABEL).toBe('금리 낮은 순');
  });
});

describe('creditRateForScore', () => {
  it('구간 금리, 없으면 null(평균으로 대신하지 않음)', () => {
    expect(creditRateForScore(credit, '800-899')).toBe(5.2);
    expect(creditRateForScore(credit, '<700')).toBeNull();
  });
});

describe('latestRate', () => {
  const rates: RatesFile = {
    generated_at: '2026-11-14T00:00:00.000Z',
    source: {
      title: '한국은행 경제통계시스템(ECOS) 금융기관 가중평균금리',
      url: 'https://ecos.bok.or.kr',
    },
    series: [
      {
        key: 'loan.mortgage',
        label: '주택담보대출',
        stat_code: 'X',
        item_code: 'Y',
        unit: '%',
        latest: { month: '2026-09', value: 4.88 },
        history: [
          { month: '2026-08', value: 4.66 },
          { month: '2026-09', value: 4.88 },
        ],
      },
    ],
  };
  it('{value, month, source}', () => {
    expect(latestRate(rates, 'loan.mortgage')).toEqual({
      value: 4.88,
      month: '2026-09',
      label: '주택담보대출',
      source: rates.source,
    });
    expect(latestRate(rates, 'nope')).toBeNull();
    expect(formatMonthKo('2026-09')).toBe('2026년 9월');
  });
});
