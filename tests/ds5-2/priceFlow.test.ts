/**
 * DS5-2 A 가격 흐름 순수 규칙 — 1년 비교(±2% 경계·거래 부족·직거래 뺌), 기간·평수 거르기, 그래프 점 개수, 월 중앙값 선, 목록 기준.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHART_MIN_POINTS, chartModel, flowPoints, monthsBefore, selectPoints, yearCompare, yearLine, type FlowPoint } from '../../src/app/v2/list/priceFlow';

const pt = (d: string, p: number, direct = false, band = '30'): FlowPoint => ({ band, d, p, m2: 84.9, floor: 7, direct });

describe('monthsBefore', () => {
  it('해를 넘어감', () => {
    expect(monthsBefore('2026-11', 11)).toBe('2025-12');
    expect(monthsBefore('2026-11', 23)).toBe('2024-12');
    expect(monthsBefore('2026-01', 1)).toBe('2025-12');
  });
});

describe('1년 비교(D471)', () => {
  const prior = [pt('2025-03-01', 100000), pt('2025-05-01', 100000)];
  it('올랐어요 — 반올림 정수', () => {
    const c = yearCompare([pt('2026-03-01', 104000), pt('2026-05-01', 104400), ...prior], '2026-11');
    expect(c).toEqual({ kind: 'up', pct: 4 });
    expect(yearLine(c)).toBe('한 해 전보다 약 4% 올랐어요');
  });
  it('내렸어요', () => {
    expect(yearLine(yearCompare([pt('2026-03-01', 90000), pt('2026-05-01', 90000), ...prior], '2026-11'))).toBe('한 해 전보다 약 10% 내렸어요');
  });
  it('±2% 안(경계 포함)이면 비슷해요', () => {
    expect(yearCompare([pt('2026-03-01', 102000), pt('2026-05-01', 102000), ...prior], '2026-11')).toEqual({ kind: 'same' });
    expect(yearCompare([pt('2026-03-01', 98000), pt('2026-05-01', 98000), ...prior], '2026-11')).toEqual({ kind: 'same' });
    expect(yearCompare([pt('2026-03-01', 102100), pt('2026-05-01', 102100), ...prior], '2026-11').kind).toBe('up');
  });
  it('각 기간 2건 미만이면 확인 불가', () => {
    expect(yearCompare([pt('2026-03-01', 104000), ...prior], '2026-11')).toEqual({ kind: 'unknown' });
    expect(yearCompare([pt('2026-03-01', 104000), pt('2026-04-01', 104000), pt('2025-03-01', 100000)], '2026-11')).toEqual({ kind: 'unknown' });
    expect(yearCompare([], null)).toEqual({ kind: 'unknown' });
  });
  it('직거래는 셈에서 뺌', () => {
    expect(yearCompare([pt('2026-03-01', 104000), pt('2026-05-01', 50000, true), ...prior], '2026-11')).toEqual({ kind: 'unknown' });
  });
  it('2년보다 오래된 거래는 셈에서 뺌', () => {
    expect(yearCompare([pt('2026-03-01', 104000), pt('2026-05-01', 104000), pt('2024-11-01', 1), ...prior], '2026-11')).toEqual({ kind: 'up', pct: 4 });
  });
});

describe('기간·평수 거르기와 그래프', () => {
  const byBand = new Map<string, FlowPoint[]>([
    ['30', [pt('2026-10-01', 120000), pt('2026-02-01', 118000, true), pt('2024-02-01', 100000)]],
    ['20', [pt('2026-09-01', 90000, false, '20')]],
  ]);
  it('1년 = 자료 끝 달 포함 12달, 평수별 · 모든 평수', () => {
    expect(selectPoints(byBand, '2026-11', 'y1', '30').map((x) => x.d)).toEqual(['2026-10-01', '2026-02-01']);
    expect(selectPoints(byBand, '2026-11', 'y3', '30')).toHaveLength(3);
    expect(selectPoints(byBand, '2026-11', 'y1', null)).toHaveLength(3);
  });
  it('점 개수 = 거래 수, 한 평수면 월 중앙값 선(직거래 뺌), 모든 평수면 선 없음', () => {
    const pts = selectPoints(byBand, '2026-11', 'y3', '30');
    const m = chartModel(pts, '2026-11', 'y3', true);
    expect(m.dots).toHaveLength(pts.length);
    expect(m.line?.split(' ')).toHaveLength(2);
    expect(chartModel(selectPoints(byBand, '2026-11', 'y3', null), '2026-11', 'y3', false).line).toBeNull();
    for (const d of m.dots) {
      expect(d.x).toBeGreaterThanOrEqual(0);
      expect(d.x).toBeLessThanOrEqual(m.w);
      expect(d.y).toBeGreaterThanOrEqual(0);
      expect(d.y).toBeLessThanOrEqual(m.h);
    }
  });
  it('그래프 기준 3건', () => expect(CHART_MIN_POINTS).toBe(3));
});

describe('실제 사실 파일(은마)', () => {
  it('점 = 사실 points_36m 그대로, 자료 끝 달', () => {
    const f = JSON.parse(readFileSync('public/data/gangnam/complex-facts/kapt-A13583507.json', 'utf8'));
    const { byBand, asOf } = flowPoints(f);
    expect(asOf).toMatch(/^\d{4}-\d{2}$/);
    const raw = f.facts.filter((x: { id: string }) => /points_36m$/.test(x.id)).reduce((a: number, x: { value: unknown[] }) => a + x.value.length, 0);
    expect([...byBand.values()].flat()).toHaveLength(raw);
    expect(raw).toBeGreaterThan(50);
  });
});
