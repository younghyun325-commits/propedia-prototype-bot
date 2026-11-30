/**
 * P38 C-3 대시보드 상단 바: 규제 칩 짧은 이름(합계 20자 이하)·팝오버 긴 문구·출처·기준일, P40부터 '내 조건 n/m' → 내 조건 패널,
 * 톱니 → /settings/funding, 지금 지도 주소 기억.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DashTopBarExtras from '../src/components/DashTopBarExtras';
import DashTopBar from '../src/components/DashTopBar';
import { installFetch } from './helpers/smokeHarness';
import { resetAllDataCaches } from '../src/data/resetData';
import { measureTextBudget } from '../scripts/review/text-budget';
import { REGULATION_SHORT_NAME } from '../src/config/regulationLinks';
import { useAnalysisStore, emptySections } from '../src/store/analysis';
import { applyConditionChanges } from '../src/lib/conditionProfileStore';
import { dashboardReturnTo } from '../src/lib/dashReturn';
import { preloadAllScreens } from '../src/lazyScreens';
import { CONDITION_DEFS } from '../src/domain/conditionForm';
import { closeConditionPanel, resetConditionUi } from '../src/lib/conditionUiStore';

beforeEach(async () => {
  resetAllDataCaches();
  localStorage.clear();
  installFetch();
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
  resetConditionUi();
  await preloadAllScreens();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P38 C-3 규제 칩', () => {
  it('짧은 이름 3개(합계 20자 이하), 누르면 팝오버에 긴 이름·범위·출처·기준일, Esc로 닫고 칩으로 포커스', async () => {
    render(
      <MemoryRouter>
        <DashTopBarExtras />
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getAllByTestId('top-regulation-chip')).toHaveLength(3), { timeout: 10_000 });
    const chips = screen.getAllByTestId('top-regulation-chip');
    expect(chips.map((c) => c.firstChild!.textContent)).toEqual([REGULATION_SHORT_NAME['land-permit-seoul-apt'], REGULATION_SHORT_NAME['adjusted-area'], REGULATION_SHORT_NAME['overheated-district']]);
    const m = measureTextBudget(document).find((x) => x.area === 'top-regulation')!;
    expect(m.chars).toBeLessThanOrEqual(20);
    fireEvent.click(chips[1]!);
    const pop = screen.getByTestId('regulation-popover');
    expect(pop.getAttribute('role')).toBe('dialog');
    expect(pop.textContent).toContain('조정대상지역');
    expect(within(pop).getByTestId('regulation-popover-scope').textContent!.length).toBeGreaterThan(0);
    expect(within(pop).getByTestId('regulation-popover-source').textContent).toMatch(/기준일 \d{4}-\d{2}-\d{2}/);
    expect(pop.querySelector('a[target="_blank"][rel="noopener noreferrer"]')).not.toBeNull();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('regulation-popover')).toBeNull();
    expect(document.activeElement).toBe(chips[1]);
  });
});

describe('P38 C-3 → P40 E-4 내 조건', () => {
  it('"내 조건 n/m"(n = 채운 조건, m = 전체 항목), 누르면 내 조건 패널(P38 칩 바 팝오버 대신), 바뀐 기록은 패널 아래 접힌 섹션', async () => {
    render(
      <MemoryRouter>
        <DashTopBarExtras />
      </MemoryRouter>,
    );
    const btn = await screen.findByTestId('my-conditions');
    const m = CONDITION_DEFS.length;
    expect(btn.textContent).toBe(`내 조건 0/${m}`);
    act(() => {
      applyConditionChanges([{ key: 'listing.use', value: 'jeonse', source: 'user' }], 'chip');
    });
    await waitFor(() => expect(screen.getByTestId('my-conditions').textContent).toBe(`내 조건 1/${m}`));
    fireEvent.click(screen.getByTestId('my-conditions'));
    const panel = await screen.findByTestId('condition-panel', {}, { timeout: 10_000 });
    expect(screen.queryByTestId('my-conditions-popover')).toBeNull();
    fireEvent.click(within(panel).getByTestId('panel-tools').querySelector('button')!);
    await within(panel).findByTestId('condition-history-open', {}, { timeout: 10_000 });
    act(() => closeConditionPanel());
  });
});

describe('P38 C-3 톱니', () => {
  it('설정으로 가며 지금 대시보드 주소(지도 상태)를 기억한다', () => {
    // A01 D268: 대시보드는 `/pro`
    window.history.replaceState(null, '', '/pro?bjd=1168010600&v=3d');
    render(
      <MemoryRouter>
        <DashTopBar />
      </MemoryRouter>,
    );
    const gear = screen.getByTestId('dash-settings');
    // A01 D268: 설정은 `/pro/settings/*`
    expect(gear.getAttribute('href')).toBe('/pro/settings/funding');
    expect(gear.getAttribute('aria-label')).toBe('설정');
    fireEvent.click(gear);
    expect(dashboardReturnTo()).toBe('/pro?bjd=1168010600&v=3d');
  });
});
