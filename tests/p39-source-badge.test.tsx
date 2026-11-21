/**
 * P39 A-4 '내 조건' 팝오버 안 조건 칩의 출처·잠금 표시 = SourceBadge 하나. 같은 값은 같은 이름
 * (출처 이름은 SOURCE_BADGE_LABEL 하나, 활용 방식은 USE_MODE_LABEL "매수 후 …" 하나 — 옛 'AI가 추측'·'AI 대화에서 내가 말함'·'전세 놓기' 없음).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DashTopBarExtras from '../src/components/DashTopBarExtras';
import { installFetch } from './helpers/smokeHarness';
import { resetAllDataCaches } from '../src/data/resetData';
import { useAnalysisStore, emptySections } from '../src/store/analysis';
import { applyConditionChanges } from '../src/lib/conditionProfileStore';
import { SOURCE_LABEL, USE_LABEL } from '../src/lib/conditionChips';
import { LOCKED_LABEL, SOURCE_BADGE_LABEL } from '../src/lib/dashCopy';
import { USE_MODE_LABEL } from '../src/lib/depositNotes';
import { USE_LABEL as CALL_USE_LABEL } from '../src/lib/callScript';
import { preloadAllScreens } from '../src/lazyScreens';

beforeEach(async () => {
  resetAllDataCaches();
  localStorage.clear();
  installFetch();
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
  await preloadAllScreens();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P39 A-4 이름 하나', () => {
  it('출처 이름: 조건 칩 = SourceBadge 표', () => {
    for (const [k, v] of Object.entries(SOURCE_LABEL)) expect(v).toBe(SOURCE_BADGE_LABEL[k as keyof typeof SOURCE_BADGE_LABEL]);
    expect(Object.values(SOURCE_LABEL)).not.toContain('AI가 추측');
    expect(Object.values(SOURCE_LABEL)).not.toContain('AI 대화에서 내가 말함');
  });
  it('활용 방식 이름: 조건 칩 = 매물 조건·통화 대본(매수 후 …)', () => {
    expect(USE_LABEL).toEqual({ ...USE_MODE_LABEL });
    expect(USE_LABEL).toEqual({ ...CALL_USE_LABEL });
  });
});

describe('P39 A-4 팝오버 칩 = SourceBadge', () => {
  it('출처·잠금이 SourceBadge 안에, 고치기 그대로', async () => {
    render(
      <MemoryRouter>
        <DashTopBarExtras />
      </MemoryRouter>,
    );
    await screen.findByTestId('my-conditions');
    act(() => {
      applyConditionChanges([{ key: 'listing.use', value: 'jeonse', source: 'user_edited' }], 'chip');
    });
    fireEvent.click(screen.getByTestId('my-conditions'));
    const pop = await screen.findByTestId('my-conditions-popover');
    await waitFor(() => expect(within(pop).getByTestId('condition-chip-listing.use')).toBeTruthy(), { timeout: 10_000 });
    const chips = [...pop.querySelectorAll<HTMLElement>('[aria-haspopup="dialog"][data-testid^="condition-chip-"]')];
    expect(chips.length).toBeGreaterThan(3);
    for (const c of chips) {
      const badges = c.querySelectorAll('[data-testid="chip-source-badge"]');
      expect(badges).toHaveLength(1);
      // 출처 글자와 잠금이 배지 하나 안에만 있다
      expect(badges[0]!.contains(within(c).getByTestId('chip-source'))).toBe(true);
      const lock = c.querySelector('[data-testid="chip-locked"]');
      if (c.dataset.locked === 'true') {
        expect(lock).not.toBeNull();
        expect(badges[0]!.contains(lock)).toBe(true);
        expect(lock!.textContent).toContain(LOCKED_LABEL);
      } else expect(lock).toBeNull();
    }
    const use = within(pop).getByTestId('condition-chip-listing.use');
    expect(use.textContent).toContain('매수 후 전세 놓기');
    expect(within(use).getByTestId('chip-source').textContent).toBe(SOURCE_BADGE_LABEL.user_edited);
  });
});
