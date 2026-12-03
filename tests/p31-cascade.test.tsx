// @vitest-environment jsdom
/**
 * P31 D-1·D-2 연쇄 재계산: 바꾼 값 → 영향받는 값. 잠기지 않았으면 다시 계산, 잠겼으면 값 유지 + 제안.
 * 300ms 디바운스(가짜 타이머, 빠르게 여러 번 바꾸면 마지막만).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { PRESETS } from '../src/dev/presets';
import { applyChanges } from '../src/engine/conditions/merge';
import { profileFromSections, writeFields } from '../src/engine/conditions/profile';
import { deriveProfile } from '../src/engine/conditions/derive';
import { countMatchingComplexes } from '../src/engine/matchCount';
import { createRecalcScheduler, deriveCandidates, RECALC_DELAY_MS, useDebounced } from '../src/lib/conditionProfileModel';
import { limitTargetOf } from '../src/lib/regionsModel';
import { formatMan } from '../src/lib/money';
import { countDataOf, modelOf } from './helpers/p31Data';
import type { AnalysisSections } from '../src/store/analysis';
import type { Change, ConditionProfile } from '../src/engine/conditions/types';

const NOW = '2026-11-20T00:00:00.000Z';
afterEach(() => vi.useRealTimers());

/** 칩 변경 → 섹션 → 파생(실제 엔진) */
function step(s: AnalysisSections, p: ConditionProfile, changes: Change[]) {
  const r = applyChanges(p, changes, 'chip', { now: NOW, batchId: 'b' });
  const s2 = writeFields(s, r.applied.map((c) => ({ key: c.key, field: r.profile.fields[c.key]! })));
  const d = deriveProfile(r.profile, { now: NOW, candidates: deriveCandidates(s2, modelOf(s2).model) });
  return { s: s2, p: d.profile, d };
}
function start(id: (typeof PRESETS)[number]['id']) {
  const s = PRESETS.find((x) => x.id === id)!.build().sections;
  const p0 = profileFromSections(s, { now: NOW, batchId: 'm' });
  const p = deriveProfile(p0, { now: NOW, candidates: deriveCandidates(s, modelOf(s).model) }).profile;
  return { s, p };
}

describe('P31 D-2 연쇄 재계산', () => {
  it('보유 자산 → 가격 기준(잠기지 않음): 다시 계산 + 업데이트됨, 개수도 다시', () => {
    const { s, p } = start('baseline');
    const before = p.fields['price.limit']!.value as number;
    expect(p.fields['price.limit']).toMatchObject({ source: 'derived', locked: false, calcRef: 'maxPrice.withSelectedLoans' });
    const r = step(s, p, [{ key: 'funding.totalAssetsMan', value: 200000, source: 'user' }]);
    expect(r.d.updated).toContain('price.limit');
    expect(r.p.fields['price.limit']!.value as number).toBeGreaterThan(before);
    const c0 = countMatchingComplexes(p, countDataOf(s)).value.total;
    const c1 = countMatchingComplexes(r.p, countDataOf(r.s)).value.total;
    expect(c1).toBeGreaterThanOrEqual(c0);
  });

  it('보유 자산 → 가격 기준(잠김): 값 유지 + "보유 자산 기준 최대 매입가는 ○○이에요. 바꿀까요?"', () => {
    const { s, p } = start('baseline');
    const locked = step(s, p, [{ key: 'price.limit', value: 100000, source: 'user' }]);
    expect(locked.p.fields['price.limit']).toMatchObject({ value: 100000, locked: true });
    const r = step(locked.s, locked.p, [{ key: 'funding.totalAssetsMan', value: 200000, source: 'user' }]);
    expect(r.p.fields['price.limit']!.value).toBe(100000);
    // 가격 기준 제안 하나(잠근 합계가 S02 세부의 합과 달라 보유 자산 제안도 하나 더 생긴다)
    expect(r.d.suggestions.map((x) => x.key).sort()).toEqual(['funding.totalAssetsMan', 'price.limit']);
    const cand = deriveCandidates(r.s, modelOf(r.s).model)['price.limit']!.value!;
    expect(r.d.suggestions.find((x) => x.key === 'price.limit')!.message).toBe(`보유 자산 기준 최대 매입가는 ${formatMan(cand)}이에요. 바꿀까요?`);
    // 잠근 값이 계산에 쓰인다(가격 기준 100000만)
    expect(countDataOf(r.s).inputFor('apartment', '30')!.maxPriceMan).toBe(100000);
  });

  it('활용 방식 → 가격 기준 종류(최대 매입가 ↔ 필요한 내 돈): 잠기지 않으면 다시 계산, 잠기면 제안', () => {
    const { s, p } = start('baseline');
    expect(limitTargetOf(s)).toBe('max_purchase');
    const r = step(s, p, [{ key: 'listing.use', value: 'jeonse', source: 'user' }]);
    expect(limitTargetOf(r.s)).toBe('assets');
    expect(r.p.fields['price.limit']).toMatchObject({ source: 'derived', calcRef: 'funding.equity', value: 120000 });
    const lockedStart = step(s, p, [{ key: 'price.limit', value: 150000, source: 'user' }]);
    const r2 = step(lockedStart.s, lockedStart.p, [{ key: 'listing.use', value: 'jeonse', source: 'user' }]);
    expect(r2.p.fields['price.limit']!.value).toBe(150000);
    expect(r2.d.suggestions[0]!.message).toBe(`보유 자산(합계)은 ${formatMan(120000)}이에요. 가격 기준을 바꿀까요?`);
  });

  it('평형대 → 개수·전세 중앙값(단지·평형대) 기준 평형대가 바뀜', () => {
    const { s, p } = start('hanyang7_jeonse');
    const r = step(s, p, [{ key: 'regions.band', value: ['20'], source: 'user' }]);
    const d0 = countDataOf(s);
    const d1 = countDataOf(r.s);
    expect(d1.inputFor('apartment', '20')!.band).toBe('20');
    expect(r.s.regions.band).toBe('20');
    expect(countMatchingComplexes(r.p, d1).trace.assumptions.find((a) => a.key === 'bands')!.value).toBe('20');
    expect(countMatchingComplexes(p, d0).trace.assumptions.find((a) => a.key === 'bands')!.value).toBe('30');
  });

  it('관심 동 → 개수(그 동만)', () => {
    const { s, p } = start('baseline');
    const all = countMatchingComplexes(p, countDataOf(s)).value;
    // P46: 시나리오 1은 초록 0곳(대출을 더하면 맞는 파랑 2곳)이라 초록이 없으면 대치동으로 — 그 동 초록 수(없으면 0)와 같다
    const dong = Object.keys(all.byDong)[0] ?? '1168010600';
    const r = step(s, p, [{ key: 'conditions.dongs', value: [dong], source: 'user' }]);
    expect(r.s.conditions.dongs).toEqual([dong]);
    expect(countMatchingComplexes(r.p, countDataOf(r.s)).value.total).toBe(all.byDong[dong] ?? 0);
  });

  it("선호 조건 '꼭' ↔ '있으면 좋음' → 개수", () => {
    const { s, p } = start('hanyang7_jeonse');
    const c0 = countMatchingComplexes(p, countDataOf(s)).value.total;
    const r = step(s, p, [{ key: 'pref.elementary', value: { selected: true, level: 'nice' }, source: 'user' }]);
    expect(r.s.preferences.levels).toEqual({ elementary: 'nice' });
    const c1 = countMatchingComplexes(r.p, countDataOf(r.s)).value.total;
    expect(c1).toBeGreaterThanOrEqual(c0);
  });
});

describe('P31 D-1 300ms 디바운스', () => {
  it('schedule을 빠르게 여러 번 불러도 마지막 뒤 300ms에 한 번', () => {
    vi.useFakeTimers();
    const run = vi.fn();
    const s = createRecalcScheduler(run);
    s.schedule();
    vi.advanceTimersByTime(100);
    s.schedule();
    vi.advanceTimersByTime(100);
    s.schedule();
    vi.advanceTimersByTime(RECALC_DELAY_MS - 1);
    expect(run).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('useDebounced: 마지막 값만 300ms 뒤', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ v }) => useDebounced(v), { initialProps: { v: 1 } });
    expect(result.current).toBe(1);
    rerender({ v: 2 });
    act(() => vi.advanceTimersByTime(150));
    rerender({ v: 3 });
    act(() => vi.advanceTimersByTime(299));
    expect(result.current).toBe(1);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe(3);
  });
});

describe('P31 D-5 다시 계산 시간(파생 + 개수, 시나리오 4개)', () => {
  it('시나리오마다 잰다(목표 50ms 이내, 보고용으로 출력)', () => {
    const out: string[] = [];
    for (const preset of PRESETS) {
      const s = preset.build().sections;
      const { model } = modelOf(s);
      const data = countDataOf(s);
      const p = profileFromSections(s, { now: NOW, batchId: 'm' });
      // 처음(메모 없음): 지역 입력 만들기 + assetRows + 파생
      const t0 = performance.now();
      const d = deriveProfile(p, { now: NOW, candidates: deriveCandidates(s, model) });
      countMatchingComplexes(d.profile, data);
      const cold = performance.now() - t0;
      // 같은 입력이면 메모(다시 세지 않음)
      const t1 = performance.now();
      countMatchingComplexes(d.profile, data);
      const warm = performance.now() - t1;
      out.push(`${preset.id}: 처음 ${cold.toFixed(1)}ms · 같은 입력 ${warm.toFixed(2)}ms`);
      expect(warm).toBeLessThan(5);
      expect(cold).toBeLessThan(1000);
    }
    console.log(`[P31 D-5] ${out.join(' / ')}`);
  });
});
