/**
 * P47 A-3 "왜 이 색이에요?" 조건 줄: 역 가까움("역까지 직선 n m(○○역) — 기준 500m 안", 걸어서 재는 거리가 아니에요, 출처 줄 — 대표점·강남구 밖 역),
 * 신축·준신축("사용승인 2022.03 — 5년 이내" + 출처), 대단지("1,240세대 — 1,000세대 이상" + 출처), 판정 못함("자료가 없어 판정 못했어요").
 * 실제 자료(시나리오 1 + 네 항목)로 판정한 결과를 그대로 그린다.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import FitWhy from '../src/components/fit/FitWhy';
import { classifyAll } from '../src/engine/fit';
import { PRESETS } from '../src/dev/presets';
import { profileFromSections } from '../src/engine/conditions/profile';
import { countDataOf } from './helpers/p31Data';
import type { AnalysisSections } from '../src/store/analysis';
import { PREF_UNKNOWN_TEXT } from '../src/engine/preferenceJudge';

afterEach(() => cleanup());

const s0 = PRESETS.find((p) => p.id === 'baseline')!.build().sections;
const s = { ...s0, conditions: { ...s0.conditions, preferences: ['station_near', 'new_5y', 'large_complex'] } } as AnalysisSections;
const all = classifyAll(profileFromSections(s, { now: '2026-11-24T00:00:00.000Z', batchId: 't' }), countDataOf(s)).value;
const find = (pred: (facts: Record<string, string>) => boolean) => {
  for (const r of Object.values(all.byId)) {
    const facts = Object.fromEntries(r.items.map((i) => [i.key, i.fact]));
    if (pred(facts)) return r;
  }
  throw new Error('단지 없음');
};
const rowOf = (key: string) => [...screen.getAllByTestId('fit-item')].find((li) => li.dataset.key === key)!;

describe('P47 FitWhy 조건 줄', () => {
  it('역 가까움(기준 안) + 출처 줄', () => {
    const r = find((f) => /기준 500m 안/.test(f['pref.station_near'] ?? ''));
    render(<FitWhy result={r} trace={null} />);
    const li = rowOf('pref.station_near');
    expect(li.textContent).toMatch(/역 가까움\(꼭\): 역까지 직선 [\d,]+m\(.+역\) — 기준 500m 안\(걸어서 재는 거리가 아니에요\)/);
    expect(li.textContent).not.toMatch(/도보|\d+분/);
    const src = within(li).getByTestId('fit-item-source').textContent!;
    expect(src).toContain('출처: 서울시 역사마스터 정보');
    expect(src).toContain('기준일 2026-11-11');
    expect(src).toContain('역 대표점 기준(출입구 아님)');
    expect(src).toContain('강남구 밖 가까운 역 포함');
  });
  it('역 가까움(기준 밖)', () => {
    const r = find((f) => /기준 500m 밖/.test(f['pref.station_near'] ?? ''));
    render(<FitWhy result={r} trace={null} />);
    expect(rowOf('pref.station_near').dataset.verdict).toBe('fail');
  });
  it('신축: "사용승인 YYYY.MM — 5년 이내" + 건물 자료 출처·기준일', () => {
    const r = find((f) => /5년 이내/.test(f['pref.new_5y'] ?? ''));
    render(<FitWhy result={r} trace={null} />);
    const li = rowOf('pref.new_5y');
    expect(li.textContent).toMatch(/신축\(5년 이내\)\(꼭\): 사용승인 \d{4}\.\d{2} — 5년 이내/);
    expect(within(li).getByTestId('fit-item-source').textContent).toBe('출처: 건물 사용승인일(건물 나이 자료) · 기준일 2026-11-09');
  });
  it('대단지: "n세대 — 1,000세대 이상", 세대수 없으면 판정 못함', () => {
    const r = find((f) => /세대 — 1,000세대 이상/.test(f['pref.large_complex'] ?? ''));
    render(<FitWhy result={r} trace={null} />);
    expect(rowOf('pref.large_complex').textContent).toMatch(/[\d,]+세대 — 1,000세대 이상/);
    cleanup();
    const u = find((f) => (f['pref.large_complex'] ?? '').includes(PREF_UNKNOWN_TEXT));
    render(<FitWhy result={u} trace={null} />);
    expect(rowOf('pref.large_complex').textContent).toContain('자료가 없어 판정 못했어요');
    expect(rowOf('pref.large_complex').dataset.verdict).toBe('unknown');
  });
});
