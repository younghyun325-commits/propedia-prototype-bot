/**
 * DS5-3 A 가격 공백 — 까닭 나누기(priceGapOf) · 1~3년 전 거래(lastTradeOf) · 마스터 실제 값 · 새 매칭 없음(연결 규칙).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { lastTradeOf, priceGapOf, PRICE_GAP_TEXT, type GapPoint } from '../../src/domain/priceGap';
import type { ComplexMasterFile } from '../../src/data/complexMaster';

const ROOT = path.resolve(__dirname, '..', '..');
const master = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complex-master.json'), 'utf8')) as ComplexMasterFile;

describe('까닭 나누기 priceGapOf', () => {
  const base = { type: 'apt' as const, cxId: 'kapt:A1', approvedYm: '2001-05', aptSeqs: [] as string[], asOfYm: '2026-11' };
  it('준공이 36개월 안이면 new(실거래 단지 번호가 있어도)', () => {
    expect(priceGapOf({ ...base, approvedYm: '2024-01', aptSeqs: ['11680-1'] })).toBe('new');
    expect(priceGapOf({ ...base, approvedYm: '2023-12' })).toBe('new'); // 35개월
    expect(priceGapOf({ ...base, approvedYm: '2023-11' })).toBe('no_data'); // 36개월 = 새 단지 아님
    expect(priceGapOf({ ...base, approvedYm: '2027-03' })).toBe('new'); // 자료 끝 뒤 준공
  });
  it('실거래와 이어진 단지(오피스텔·aptseq·단지 번호 있는 K-apt) = no_sale_3y', () => {
    expect(priceGapOf({ ...base, type: 'officetel', cxId: 'OF-1' })).toBe('no_sale_3y');
    expect(priceGapOf({ ...base, cxId: 'aptseq:11680-1' })).toBe('no_sale_3y');
    expect(priceGapOf({ ...base, aptSeqs: ['11680-9'] })).toBe('no_sale_3y');
  });
  it('그 밖(이어지지 않은 K-apt, 준공 모름 포함) = no_data', () => {
    expect(priceGapOf(base)).toBe('no_data');
    expect(priceGapOf({ ...base, approvedYm: null })).toBe('no_data');
  });
  it('36개월 안 매매가 직거래뿐이면 direct_only("거래가 없었어요"가 거짓이 되지 않게 — 무엇보다 먼저)', () => {
    expect(priceGapOf({ ...base, approvedYm: '2024-01', directOnly: true })).toBe('direct_only');
    expect(priceGapOf({ ...base, type: 'officetel', cxId: 'OF-1', directOnly: true })).toBe('direct_only');
  });
  it('문장 네 개(해요체 · 금지어 없음)', () => {
    expect(PRICE_GAP_TEXT).toEqual({
      direct_only: '최근 3년 동안 직거래만 있었어요',
      new: '새로 지은 단지라 아직 거래가 없어요',
      no_sale_3y: '최근 3년 동안 거래가 없었어요',
      no_data: '가격 자료를 아직 모으지 못했어요',
    });
  });
});

describe('1~3년 전 거래 lastTradeOf', () => {
  const pts: GapPoint[] = [
    ['2025-03-02', 90000, 84.9, 7, 1], // 직거래 — 빼기
    ['2024-03-15', 98000, 84.2, 10, 0],
    ['2024-03-15', 97000, 84.2, 3, 0],
    ['2023-12-01', 95000, 59.8, null, 0],
  ];
  it('직거래를 빼고 가장 최근(같은 날이면 높은 값) · 몇 년 전 = 개월 ÷ 12 내림', () => {
    expect(lastTradeOf(pts, '2026-11')).toEqual({ d: '2024-03-15', p: 98000, m2: 84.2, y: 2 });
  });
  it('12개월 안쪽이어도 최소 1년 전 · 직거래만 있으면 null', () => {
    expect(lastTradeOf([['2025-12-01', 1, 1, null, 0]], '2026-11')!.y).toBe(1);
    expect(lastTradeOf([['2025-03-02', 90000, 84.9, 7, 1]], '2026-11')).toBeNull();
  });
});

describe('마스터 실제 값', () => {
  const rows = master.complexes;
  it('trade_last는 최근 1년 거래가 없는 단지에만 · price_gap은 36개월 매매가 하나도 없는 단지에만', () => {
    for (const r of rows) {
      if (r.summary.trade_last) expect(r.summary.trade_recent).toBeUndefined();
      if (r.summary.price_gap) {
        expect(r.summary.trade_recent).toBeUndefined();
        expect(r.summary.trade_last).toBeUndefined();
      }
      if (!r.summary.trade_recent && !r.summary.trade_last) expect(r.summary.price_gap).toBeDefined();
    }
  });
  it('1~3년 전 거래는 1~2년 전(36개월 자료) · 첫 줄 가격 있는 단지가 늘어남(최근 1년만 507곳)', () => {
    const last = rows.filter((r) => r.summary.trade_last);
    expect(last.length).toBeGreaterThan(100);
    for (const r of last) for (const t of Object.values(r.summary.trade_last!)) expect([1, 2]).toContain(t.y);
    expect(rows.filter((r) => r.summary.trade_recent || r.summary.trade_last).length).toBeGreaterThan(rows.filter((r) => r.summary.trade_recent).length);
  });
  it('연결 규칙: 새 매칭 없음 — no_data 단지는 실거래 단지 번호가 없는 K-apt만', () => {
    for (const r of rows.filter((x) => x.summary.price_gap === 'no_data')) {
      expect(r.cx_id.startsWith('kapt:')).toBe(true);
      expect(r.trade_keys.apt_seqs).toEqual([]);
    }
    // 오피스텔은 no_data가 되지 않음(건물이 실거래 신고에서 왔으므로)
    for (const r of rows.filter((x) => x.type === 'officetel' && x.summary.price_gap)) expect(['direct_only', 'new', 'no_sale_3y']).toContain(r.summary.price_gap);
  });
  it('"최근 3년 동안 거래가 없었어요"인 단지는 사실 파일의 36개월 거래 점이 정말 0건', () => {
    for (const r of rows.filter((x) => x.summary.price_gap === 'no_sale_3y' || x.summary.price_gap === 'new' || x.summary.price_gap === 'no_data')) {
      const f = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'complex-facts', `${r.url_id}.json`), 'utf8')) as { facts: { id: string; value: unknown }[] };
      const n = f.facts.filter((x) => /^trade\.[^.]+\.points_36m$/.test(x.id)).reduce((a, x) => a + (Array.isArray(x.value) ? x.value.length : 0), 0);
      expect(n, r.name).toBe(0);
    }
  });
});
