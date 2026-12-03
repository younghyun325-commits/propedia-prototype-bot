/**
 * P38 F-1 대시보드 왼쪽 패널(P39 탭 3개 → P43 탭 4개 — 동별(기본) / 관심 / 사업·고시 / 레이어), 데이터 상태 탭 없음, [사업 | 고시] 전환·ListRow,
 * 레이어 그룹 기본 접힘·켜진 수·겹침 스위치 짧은 이름. 기존 흐름(대시보드 아님)은 P37 탭 5개 그대로.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LeftPanel } from '../src/features/map/panel/LeftPanel';
import { DashModeContext } from '../src/lib/dashMode';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { installFetch } from './helpers/smokeHarness';
import { resetAllDataCaches } from '../src/data/resetData';
import { DASH_OVERLAP_LABEL, DASH_TAB_LABEL } from '../src/lib/dashCopy';
import { measureTextBudget, budgetProblems } from '../scripts/review/text-budget';

beforeEach(() => {
  resetAllDataCaches();
  localStorage.clear();
  installFetch();
  useMapStore.setState({ panelTab: 'dong', selected: null });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderPanel(dash: boolean) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <DashModeContext.Provider value={dash}>
        <LeftPanel style={{}} collapsible />
      </DashModeContext.Provider>
    </QueryClientProvider>,
  );
}

describe('P38 F-1 탭', () => {
  // P39 E-1: 대시보드 탭은 동별(기본) / 사업·고시 / 레이어 — 옛 '이 동' 자리(MapLeftTab 'dong')가 '동별'
  it('대시보드: 탭 4개(동별 · 관심(P43) · 사업·고시 · 레이어), 기본은 동별, 상태 탭 없음', async () => {
    renderPanel(true);
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual([DASH_TAB_LABEL.dong, DASH_TAB_LABEL.favorites, DASH_TAB_LABEL.projects, DASH_TAB_LABEL.layers]);
    expect(tabs[0]!.getAttribute('aria-selected')).toBe('true');
    expect(screen.queryByText('상태')).toBeNull();
    fireEvent.click(screen.getByTestId('left-tab-projects'));
    expect(await screen.findByTestId('dash-projects-tab')).toBeTruthy();
  });
  it('기존 흐름: P37 탭 5개 그대로', () => {
    renderPanel(false);
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['이 동', '즐겨찾기', '레이어', '사업', '고시']);
  });
});

describe('P38 F-1 사업·고시', () => {
  it('[사업 | 고시] 전환, 항목은 ListRow(이름 · 배지/날짜 · 화살표), 기본 상태 글자 예산 안', async () => {
    renderPanel(true);
    fireEvent.click(screen.getByTestId('left-tab-projects'));
    const list = await screen.findByTestId('project-list', {}, { timeout: 10_000 });
    const rows = within(list).getAllByRole('button');
    expect(rows.length).toBeGreaterThan(0);
    expect(rows[0]!.querySelector('[data-role="name"]')).not.toBeNull();
    expect(budgetProblems(measureTextBudget(document).filter((m) => m.area === 'left-panel'))).toEqual([]);
    fireEvent.click(screen.getByTestId('dash-projects-view-notices'));
    expect(screen.getByTestId('dash-projects-tab').dataset.view).toBe('notices');
    await waitFor(() => expect(screen.getAllByTestId('feed-card').length).toBeGreaterThan(0), { timeout: 10_000 });
    expect(screen.getAllByTestId('feed-card').length).toBeLessThanOrEqual(7);
    expect(budgetProblems(measureTextBudget(document).filter((m) => m.area === 'left-panel'))).toEqual([]);
  });
});

describe('P38 F-1 레이어', () => {
  it('그룹만 보이고 모두 접힘, 그룹 줄 = 체크박스 · 이름 · 켜진 수, 겹침 스위치는 짧은 이름 + (i)', async () => {
    renderPanel(true);
    fireEvent.click(screen.getByTestId('left-tab-layers'));
    const tree = await screen.findByTestId('layer-tree', {}, { timeout: 10_000 });
    const groups = within(tree).getAllByRole('treeitem').filter((t) => t.getAttribute('aria-level') === '1');
    expect(groups.length).toBe(5);
    for (const g of groups) expect(g.getAttribute('aria-expanded')).toBe('false');
    expect(within(tree).getAllByTestId('layer-group-on').length).toBe(4);
    expect(screen.getByTestId('overlap-switch').textContent).toContain(DASH_OVERLAP_LABEL);
    expect(screen.getByTestId('overlap-info').getAttribute('aria-label')!.length).toBeGreaterThan(DASH_OVERLAP_LABEL.length);
    const m = measureTextBudget(document).filter((x) => x.area === 'left-panel');
    expect(budgetProblems(m), JSON.stringify(m)).toEqual([]);
  });
});
