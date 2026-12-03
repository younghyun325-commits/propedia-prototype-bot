/**
 * P39 E-2 '동별' 탭(동 범위): 경로 "강남구 전체 › 역삼동"(누르면 구 전체), 그 동 StatTile, 색별 단지 묶음 초록 → 노랑 → 빨강 → 회색,
 * 기본 열림 = 초록만(0이면 노랑, 둘 다 0이면 모두 접힘), 7곳 + [n곳 더 보기], 가나다순 하나, 줄을 누르면 단지 선택 + 지도 이동(줌 유지·15 이상).
 * 이웃 동 버튼 없음. Esc는 범위를 바꾸지 않는다(단지 선택 해제는 지도 단축키 그대로).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DongTab } from '../src/features/map/panel/DongTab';
import { LeftPanel } from '../src/features/map/panel/LeftPanel';
import { DashModeContext } from '../src/lib/dashMode';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { DONG_COPY } from '../src/lib/dongCopy';
import { budgetProblems, measureTextBudget, netChars } from '../scripts/review/text-budget';
import { D, seedP39 } from './helpers/p39Fixture';
import { installFetch } from './helpers/smokeHarness';

beforeEach(() => {
  localStorage.clear();
  installFetch();
  useMapStore.setState({ panelTab: 'dong', selected: null, viewRequest: null, zoom: 13 });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const wrap = (node: React.ReactNode) =>
  render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient()}>
        <DashModeContext.Provider value={true}>{node}</DashModeContext.Provider>
      </QueryClientProvider>
    </MemoryRouter>,
  );

describe('P39 E-2 경로', () => {
  it('"강남구 전체 › 역삼동", 강남구 전체를 누르면 구 전체로', () => {
    seedP39({ bjd: D.yeoksam });
    wrap(<DongTab />);
    const path = screen.getByTestId('dong-path');
    expect(path.textContent!.replace(/\s+/g, '')).toBe('강남구전체›역삼동');
    expect(screen.getByTestId('dong-tab').dataset.scope).toBe(`dong:${D.yeoksam}`);
    fireEvent.click(within(path).getByTestId('dong-path-gu'));
    expect(useAppLayer.getState().bjd).toBeNull();
  });
  it('Esc는 범위를 바꾸지 않는다, 이웃 동 버튼 없음', () => {
    seedP39({ bjd: D.yeoksam });
    wrap(<DongTab />);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useAppLayer.getState().bjd).toBe(D.yeoksam);
    expect(document.body.textContent).not.toMatch(/이웃 동/);
  });
});

describe('P39 E-2 색별 묶음', () => {
  it('순서 초록 → 노랑 → 빨강 → 회색, 기본 열림 초록만', () => {
    seedP39({ bjd: D.yeoksam });
    wrap(<DongTab />);
    const groups = [...screen.getByTestId('dong-groups').querySelectorAll<HTMLElement>(':scope > section')];
    // P46: 초록 → 파랑 → 노랑 → 빨강 → 회색
    expect(groups.map((g) => g.dataset.testid)).toEqual(['dong-group-green', 'dong-group-blue', 'dong-group-yellow', 'dong-group-red', 'dong-group-gray']);
    expect(groups.map((g) => g.dataset.open)).toEqual(['1', '0', '0', '0', '0']);
    expect(screen.getByTestId('dong-group-green-summary').textContent).toBe(DONG_COPY.groupSummary(9));
  });
  it('초록이 0이면 노랑을 연다, 둘 다 0이면 모두 접힘', () => {
    seedP39({ bjd: D.gaepo });
    wrap(<DongTab />);
    expect(screen.getByTestId('dong-group-yellow').dataset.open).toBe('1');
    expect(screen.getByTestId('dong-group-green').dataset.open).toBe('0');
    cleanup();
    seedP39({ bjd: D.daechi });
    wrap(<DongTab />);
    for (const k of ['green', 'yellow', 'red', 'gray']) expect(screen.getByTestId(`dong-group-${k}`).dataset.open).toBe('0');
  });
  it('7곳 + [n곳 더 보기], 가나다순, 위치 없는 단지는 이름 + 위치 없음', () => {
    seedP39({ bjd: D.yeoksam });
    wrap(<DongTab />);
    const list = () => [...screen.getByTestId('dong-group-green-list').querySelectorAll('[data-role="name"]')].map((e) => e.textContent!);
    expect(list()).toHaveLength(7);
    expect(list()).toEqual([...list()].sort((a, b) => a.localeCompare(b, 'ko')));
    const more = screen.getByTestId('dong-group-green-more');
    expect(more.textContent).toBe(DONG_COPY.more(2));
    fireEvent.click(more);
    expect(list()).toHaveLength(9);
    expect(list()[0]).toBe('가람아파트');
    const unloc = screen.getByTestId('dong-member-kapt:Y8');
    expect(unloc.dataset.located).toBe('0');
    expect(unloc.textContent).toContain(DONG_COPY.noLocation);
  });
});

describe('P39 E-2 단지 고르기', () => {
  it('줄 = 단지 선택(인스펙터) + 지도 이동(점, 줌 15 이상)', () => {
    seedP39({ bjd: D.yeoksam });
    wrap(<DongTab />);
    fireEvent.click(screen.getByTestId('dong-member-kapt:Y1'));
    expect(useMapStore.getState().selected).toEqual({ kind: 'cx', id: 'kapt:Y1' });
    const v = useMapStore.getState().viewRequest!;
    expect(v.type).toBe('point');
    // P48 D130 단지 고르는 길 하나(focusComplex) — 줌 15 → 17
    expect(v.type === 'point' && v.minZoom).toBe(17);
    expect(useAppLayer.getState().bjd).toBe(D.yeoksam);
    expect(screen.getByTestId('dong-member-kapt:Y1')).toHaveAttribute('aria-current', 'true');
  });
});

describe('P39 E-3 글자 예산(동 범위)', () => {
  it('합계 250자 이하(동·단지 이름은 데이터 이름)', () => {
    seedP39({ bjd: D.yeoksam });
    wrap(<LeftPanel style={{}} />);
    const m = measureTextBudget(document).find((x) => x.area === 'left-panel')!;
    expect(netChars(m)).toBeLessThanOrEqual(250);
    expect(budgetProblems([m])).toEqual([]);
    console.info(`[P39 E-3] left-panel 동 범위 ${netChars(m)}자(이름 ${m.nameChars}자 제외)`);
  });
});
