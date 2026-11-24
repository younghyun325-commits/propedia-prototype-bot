/**
 * P32 B-3·G 조건 넓혀 보기: 초록 개수로 세고 "초록이 많이 늘어나는 순", 잠기지 않은 후보 0개 + 잠긴 후보 1개 이상이면 펼침
 * ("고정한 조건을 바꾸면 이렇게 돼요", 줄마다 "고정한 값이에요"), 잠기지 않은 후보가 있으면 접힘.
 */
import { describe, expect, it } from 'vitest';
import { render, within } from '@testing-library/react';
import {
  RELAX_LOCKED_LINE,
  RELAX_LOCKED_OPEN_TITLE,
  RELAX_SORT_TEXT,
  lockedOpenByDefault,
  relaxOptions,
} from '../src/engine/conditions/relax';
import { profileFromSections } from '../src/engine/conditions/profile';
import { RelaxPanel } from '../src/components/conditions/ConditionChipBar';
import { PRESETS } from '../src/dev/presets';
import type { RelaxOption } from '../src/engine/conditions/relax';

const opt = (id: string, count: number, locked: boolean): RelaxOption => ({
  id,
  changes: [{ key: 'regions.band', value: ['20', '30'], source: 'user' }],
  sentence: `평형대에 20평대를 더하면 초록 ${count}곳`,
  count,
  changed: 1,
  locked,
});

describe('P32 조건 넓혀 보기(초록 기준)', () => {
  it('문장·정렬 문구는 초록 기준', () => {
    // P46 D117 초록 + 파랑 기준
    expect(RELAX_SORT_TEXT).toBe('초록·파랑이 많이 늘어나는 순으로 보여 줘요');
    const s = PRESETS[0]!.build().sections;
    const p = profileFromSections(s, { now: '2026-11-20T00:00:00.000Z', batchId: 'm' });
    const r = relaxOptions(p, { count: () => 8, adjacency: {}, dongName: (b) => b });
    for (const o of [...r.options, ...r.locked]) expect(o.sentence).toMatch(/ 초록·파랑 8곳$/);
    // 옮긴 값은 잠겨 있어 잠긴 후보만 → 펼침
    expect(r.options).toHaveLength(0);
    expect(r.locked.length).toBeGreaterThan(0);
    expect(lockedOpenByDefault(r)).toBe(true);
  });

  it('펼침 조건: 잠기지 않은 후보 0 + 잠긴 후보 1 이상만', () => {
    expect(lockedOpenByDefault({ options: [], locked: [opt('a', 3, true)] })).toBe(true);
    expect(
      lockedOpenByDefault({ options: [opt('b', 2, false)], locked: [opt('a', 3, true)] }),
    ).toBe(false);
    expect(lockedOpenByDefault({ options: [], locked: [] })).toBe(false);
  });

  it('화면: 펼친 채로 제목·"고정한 값이에요" / 잠기지 않은 후보가 있으면 접힘', () => {
    const open = render(<RelaxPanel relax={{ options: [], locked: [opt('a', 3, true)] }} />);
    const box = open.getByTestId('relax-locked');
    expect(box.dataset.open).toBe('true');
    expect(box.tagName).toBe('DIV');
    expect(within(box).getByText(RELAX_LOCKED_OPEN_TITLE)).toBeTruthy();
    expect(within(box).getByTestId('relax-locked-line').textContent).toContain(RELAX_LOCKED_LINE);
    open.unmount();
    const closed = render(
      <RelaxPanel relax={{ options: [opt('b', 2, false)], locked: [opt('a', 3, true)] }} />,
    );
    const d = closed.getByTestId('relax-locked');
    expect(d.dataset.open).toBe('false');
    expect(d.tagName).toBe('DETAILS');
    expect((d as HTMLDetailsElement).open).toBe(false);
  });
});
