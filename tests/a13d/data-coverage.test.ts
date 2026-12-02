/** A17a data:coverage — 가격 근거 분류(리스트 priceBasis와 같은 규칙)·확실한 연결 기준·추정으로 채우지 않음. 자료 파일은 마스터만(작음). */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { MasterRow } from '../../src/data/complexMaster';
import { computeCoverage, evidenceOf, normName, type SaleRow } from '../../scripts/data-coverage';

const TODAY = '2026-12-01';
function row(id: string, over: Partial<MasterRow> & { est?: unknown; trades?: unknown; pub?: number | null; lot?: string } = {}): MasterRow {
  return {
    cx_id: id,
    type: 'apt',
    name: over.name ?? id,
    dong_name: '역삼동',
    households: 100,
    approved_year: 2005,
    trade_keys: { apt_seqs: [], bjd_jibun: [over.lot ?? `1168010100:${id}`] },
    summary: { est: (over.est ?? null) as never, trades_36m: (over.trades ?? undefined) as never, pubprice_median_main: over.pub ?? null },
    ...over,
  } as unknown as MasterRow;
}

describe('가격 근거 분류', () => {
  it('추정 범위 → 24개월 매매 3건 → 공시가격만 → 전월세만 → 없음', () => {
    expect(evidenceOf(row('a', { est: { '30': { p50: 1, low: 1, high: 2, grade: 'B' } } }), TODAY, new Set())).toBe('estimate');
    expect(evidenceOf(row('b', { trades: { '30': [['2026-10-01', 10], ['2026-09-01', 11], ['2025-12-02', 12]] } }), TODAY, new Set())).toBe('trades');
    expect(evidenceOf(row('c', { trades: { '30': [['2026-10-01', 10], ['2024-01-01', 11], ['2024-02-01', 12]] }, pub: 50000 }), TODAY, new Set())).toBe('pubprice_only');
    expect(evidenceOf(row('d', { est: { '30': { p50: null, low: null, high: null } } }), TODAY, new Set(['d']))).toBe('rent_only');
    expect(evidenceOf(row('e'), TODAY, new Set())).toBe('none');
  });
  it('이름 정규화', () => expect(normName('은마 아파트(1단지)')).toBe(normName('은마')));
});

describe('연결 후보', () => {
  it('같은 번지 + 같은 이름 + 후보 하나면 확실한 연결, 이름이 다르면 후보만', () => {
    const rows = [row('kapt:1', { name: '은마아파트', lot: 'L1' }), row('aptseq:1', { name: '은마', lot: 'L1', est: { '30': { p50: 1, low: 1, high: 2 } } }), row('kapt:2', { name: '대청', lot: 'L2' }), row('aptseq:2', { name: '삼익대청', lot: 'L2', est: { '30': { p50: 1, low: 1, high: 2 } } })];
    const sales: SaleRow[] = [
      { key: 'aptseq:1', bjdJibun: 'L1', name: '은마', date: '2026-01-01' },
      { key: 'aptseq:2', bjdJibun: 'L2', name: '삼익대청', date: '2026-01-01' },
      { key: 'kapt:9', bjdJibun: 'L9', name: '기타 단지', date: '2026-02-01' },
    ];
    const c = computeCoverage(rows, sales, new Set(), TODAY);
    expect(c.sameLot.map((s) => [s.cx.cx_id, s.safe])).toEqual([
      ['kapt:1', true],
      ['kapt:2', false],
    ]);
    expect(c.orphanSales).toEqual([{ key: 'kapt:9', name: '기타 단지', count: 1, last: '2026-02-01' }]);
    expect(c.unknownSales).toEqual({ '0건': 2, '1~2건': 0, '3건 이상': 0 });
  });
});

describe('커밋된 보고서', () => {
  it('리스트 규칙·추정 안 함 문장과 4절(호출 안 함)', () => {
    const t = fs.readFileSync('docs/review/DATA_COVERAGE.md', 'utf8');
    expect(t).toContain('가격을 추정해서 채우지 않는다');
    expect(t).toMatch(/확실한 연결 \*\*\d+곳\*\*/);
    expect(t).toContain('호출하지 않음');
    expect(t).not.toMatch(/@[a-z0-9-]+\.[a-z]/);
  });
});
