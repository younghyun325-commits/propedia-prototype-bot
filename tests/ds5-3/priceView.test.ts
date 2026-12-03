/**
 * DS5-3 A 카드 첫 줄 — 1~3년 전 거래 표시(연한 글씨 표시값 old) · 까닭 문장 · 정렬(오래된 거래도 그 가격으로, 가격 없는 단지는 맨 뒤).
 */
import { describe, expect, it } from 'vitest';
import type { MasterRow } from '../../src/data/complexMaster';
import { pinPriceOf, priceView, sortPriceOf } from '../../src/app/v2/list/priceView';
import { sortItems } from '../../src/app/v2/list/listV2Model';

const row = (summary: Partial<MasterRow['summary']>): MasterRow => ({ summary: { est: null, station: null, academy_r1km: null, school: null, redevelopment: null, regulation_ids: [], pub_price: false, ...summary } }) as unknown as MasterRow;

describe('1~3년 전 거래 표시', () => {
  const old = row({ trade_last: { '30': { d: '2024-03-15', p: 98000, m2: 84.2, y: 2 } } });
  it('첫 줄 "9억 8,000만 원" + 보조 줄 "84㎡ · 2024년 3월 거래 · 2년 전" · 연한 글씨 · "최근 1년" 말 없음', () => {
    const v = priceView(old, ['30']);
    expect(v.main).toBe('9억 8,000만 원');
    expect(v.meta).toBe('84㎡ · 2024년 3월 거래 · 2년 전');
    expect(v.old).toBe(true);
    expect(v.gap).toBeNull();
    expect(`${v.main} ${v.meta}`).not.toContain('최근 1년');
  });
  it('최근 1년 거래가 있으면 그것이 먼저(old false)', () => {
    const v = priceView(row({ trade_recent: { '30': { d: '2026-10-01', p: 120000, m2: 84, n: 1 } }, trade_last: { '30': { d: '2024-03-15', p: 98000, m2: 84.2, y: 2 } } }), ['30']);
    expect(v.main).toBe('12억 원');
    expect(v.old).toBe(false);
  });
  it('지도 핀은 최근 1년만(오래된 가격을 핀에 쓰지 않음)', () => {
    expect(pinPriceOf(old, ['30'])).toBeNull();
  });
  it('거래가 하나도 없으면 까닭 문장', () => {
    expect(priceView(row({ price_gap: 'no_sale_3y' })).gap).toBe('최근 3년 동안 거래가 없었어요');
    expect(priceView(row({ price_gap: 'new' })).gap).toBe('새로 지은 단지라 아직 거래가 없어요');
    expect(priceView(row({ price_gap: 'no_data' })).gap).toBe('가격 자료를 아직 모으지 못했어요');
    expect(priceView(row({})).gap).toBeNull();
  });
});

describe('정렬', () => {
  const rows = new Map<string, MasterRow>([
    ['a', row({ trade_recent: { '30': { d: '2026-10-01', p: 150000, m2: 84, n: 1 } } })],
    ['b', row({ trade_last: { '30': { d: '2024-03-15', p: 98000, m2: 84, y: 2 } } })],
    ['c', row({ price_gap: 'no_data' })],
  ]);
  const items = ['c', 'a', 'b'].map((cx) => ({ cx_id: cx, name: cx, metCount: 1, fitAreas: ['30'] })) as never[];
  it('오래된 거래도 그 가격으로 · 가격 없는 단지는 맨 뒤(낮은 순·높은 순 모두)', () => {
    const p = (it: { cx_id: string }) => sortPriceOf(rows.get(it.cx_id), ['30']);
    expect(sortItems(items, 'price_asc' as never, p).map((x: { cx_id: string }) => x.cx_id)).toEqual(['b', 'a', 'c']);
    expect(sortItems(items, 'price_desc' as never, p).map((x: { cx_id: string }) => x.cx_id)).toEqual(['a', 'b', 'c']);
  });
});
