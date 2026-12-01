/** A04 I toFitColor — color.ts 머리 표 그대로 */
import { describe, expect, it } from 'vitest';
import { toFitColor } from '../../src/engine/listup/color';
import type { ExcludedItem, ListupItem, PriceBasis } from '../../src/engine/listup/types';
import { money } from './helpers';

const est: PriceBasis = { kind: 'estimate', area: '30', p50: 100, low80: 90, high80: 110, asOf: null, grade: 'A' };
const item = (x: Partial<ListupItem> = {}): ListupItem => ({
  cx_id: 'a', url_id: 'a', name: 'a', bjd: '', dong_name: '', type: 'apt', fitAreas: ['30'], priceBasis: est, conds: [], metCount: 2, unmetCount: 1, unknownCount: 0, mustUnknown: [], priceGroup: 'known_fit', ...x,
});
const ex: ExcludedItem = { cx_id: 'x', url_id: 'x', name: 'x', dong_name: '', type: 'apt', reasons: [{ code: 'PRICE', fact_ids: [], detail: 'd' }] };

describe('A04 toFitColor', () => {
  it('빠짐 → 빨강', () => expect(toFitColor(ex, money(100, 200))).toBe('red'));
  it('가격 모름·평형 자료 없음·모두 ? → 회색', () => {
    expect(toFitColor(item({ priceBasis: { kind: 'unknown', area: '30', reason: 'no_estimate_no_trades' } }), money(100, 200))).toBe('gray');
    expect(toFitColor(item({ priceBasis: null }), money(100, 200))).toBe('gray');
    expect(toFitColor(item({ metCount: 0, unmetCount: 0 }), money(100, 200))).toBe('gray');
  });
  it('필수 ?·범위 걸침·돈 구간 없음 → 노랑', () => {
    expect(toFitColor(item({ mustUnknown: ['large_complex'] }), money(200, 300))).toBe('yellow');
    expect(toFitColor(item({ priceNote: 'range_overlap' }), money(200, 300))).toBe('yellow');
    expect(toFitColor(item(), null)).toBe('yellow');
  });
  it('대출을 써야 들어오면 파랑, 내 돈으로 되면 초록(선택 조건 ✗는 색을 바꾸지 않음)', () => {
    expect(toFitColor(item(), money(200, 300, { loan: true, ownMoneyMan: 100 }))).toBe('blue');
    expect(toFitColor(item(), money(200, 300, { loan: true, ownMoneyMan: 120 }))).toBe('green');
    expect(toFitColor(item({ unmetCount: 5 }), money(200, 300))).toBe('green');
  });
});
