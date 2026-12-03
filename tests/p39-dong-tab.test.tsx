/**
 * P39 E-1 '동별' 탭(강남구 전체): 대시보드 기본 탭, StatTile 2개(조건에 맞아요·확인이 필요해요) + "그 밖 n곳" 접기, 정렬 두 가지(같은 수는 가나다),
 * 줄 = 동 들어가기 ≠ 끝 작은 펼침(빨강·회색 수), 조건이 없으면 "단지 n" + 안내 + [질문으로 채우기], 동을 알 수 없는 단지 줄, 건물 나이 기준 3단계.
 * 글자 예산: 동 이름은 데이터 이름(한도 제외), 동 목록은 7항목 한도 밖(D51), 합계 250자 이하.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LeftPanel } from '../src/features/map/panel/LeftPanel';
import { DongTab } from '../src/features/map/panel/DongTab';
import { DashModeContext } from '../src/lib/dashMode';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { useFitStore } from '../src/lib/fitStore';
import { useUiPrefs } from '../src/store/uiPrefs';
import { DONG_COPY, dongSortLabel } from '../src/lib/dongCopy';
import { DASH_TAB_LABEL } from '../src/lib/dashCopy';
import { FIT_TEXT } from '../src/engine/fit';
import { budgetProblems, measureTextBudget, netChars } from '../scripts/review/text-budget';
import { D, FIT, seedP39 } from './helpers/p39Fixture';
import { installFetch } from './helpers/smokeHarness';

beforeEach(() => {
  localStorage.clear();
  installFetch();
  useUiPrefs.getState().reload();
  useMapStore.setState({ panelTab: 'dong', selected: null });
  seedP39();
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

const rowOrder = () => [...screen.getByTestId('dong-list').querySelectorAll<HTMLElement>(':scope > li')].map((li) => li.dataset.testid!.replace('dong-row-', ''));

describe('P39 E-1 기본 탭·구성', () => {
  it('대시보드 탭: 동별 / 관심(P43) / 사업·고시 / 레이어, 기본 동별', () => {
    wrap(<LeftPanel style={{}} />);
    const tabs = screen.getAllByRole('tab').map((t) => t.textContent);
    expect(tabs).toEqual([DASH_TAB_LABEL.dong, DASH_TAB_LABEL.favorites, DASH_TAB_LABEL.projects, DASH_TAB_LABEL.layers]);
    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('동별');
    expect(screen.getByTestId('dong-tab').dataset.scope).toBe('gu');
  });

  it('StatTile: 조건에 맞아요 · 확인이 필요해요(전체 합), 그 밖은 접힘', () => {
    wrap(<DongTab />);
    expect(screen.getByTestId('dong-gu-tile-green').textContent).toContain(FIT_TEXT.green);
    expect(screen.getByTestId('dong-gu-tile-green-value').textContent).toBe('9');
    expect(screen.getByTestId('dong-gu-tile-yellow-value').textContent).toBe('3');
    const rest = screen.getByTestId('dong-gu-rest');
    expect(rest.dataset.open).toBe('0');
    expect(rest.textContent).toContain(DONG_COPY.rest(3));
    fireEvent.click(screen.getByTestId('dong-gu-rest-head'));
    expect(screen.getByTestId('dong-gu-rest-red').dataset.count).toBe('2');
    expect(screen.getByTestId('dong-gu-rest-gray').dataset.count).toBe('1');
  });
});

describe('P39 E-1 정렬', () => {
  it('가나다(기본) | 초록 많은 순, 같은 수는 가나다', () => {
    wrap(<DongTab />);
    expect(screen.getByTestId('dong-sort-name')).toHaveAttribute('aria-pressed', 'true');
    expect(rowOrder()).toEqual([D.gaepo, D.daechi, D.yeoksam]); // 개포 · 대치 · 역삼
    fireEvent.click(screen.getByTestId('dong-sort-most'));
    expect(screen.getByTestId('dong-sort-most').textContent).toBe(dongSortLabel('most', 'fit'));
    // 역삼(초록 9) 다음, 개포·대치는 초록 0으로 같아 가나다
    expect(rowOrder()).toEqual([D.yeoksam, D.gaepo, D.daechi]);
  });
  it('건물 나이 기준: StatTile 나이 3단계, 둘째 칸 이름 "새 건물 많은 순"', () => {
    act(() => useUiPrefs.getState().setMapColorMode('age'));
    wrap(<DongTab />);
    expect(screen.getByTestId('dong-gu-tiles').querySelectorAll('[data-testid$="-value"]')).toHaveLength(3);
    expect(screen.getByTestId('dong-sort-most').textContent).toBe('새 건물 많은 순');
    expect(screen.getByTestId('dong-gu-tile-young-value')).toBeTruthy();
  });
});

describe('P39 E-1 줄: 들어가기 ≠ 펼침', () => {
  it('줄 = 동 들어가기(범위 바뀜), 끝 펼침 = 빨강·회색 수(범위 그대로), 둘 다 키보드로 닿는 버튼', () => {
    wrap(<DongTab />);
    const row = screen.getByTestId(`dong-row-${D.gaepo}`);
    const enter = within(row).getByTestId(`dong-enter-${D.gaepo}`);
    const expand = within(row).getByTestId(`dong-expand-${D.gaepo}`);
    expect(enter.tagName).toBe('BUTTON');
    expect(expand.tagName).toBe('BUTTON');
    expect(enter).not.toBe(expand);
    // P46 D117 동별 탭은 동마다 초록·파랑·노랑 수
    expect(enter.getAttribute('aria-label')).toBe('개포동, 내 돈으로 맞아요 0곳, 대출을 더하면 맞아요 0곳, 확인이 필요해요 2곳');
    fireEvent.click(expand);
    expect(expand).toHaveAttribute('aria-expanded', 'true');
    expect(useAppLayer.getState().bjd).toBeNull();
    const rest = screen.getByTestId(`dong-rest-${D.gaepo}`);
    expect(rest.querySelector('[data-cat="gray"]')!.getAttribute('data-count')).toBe('1');
    fireEvent.click(enter);
    expect(useAppLayer.getState().bjd).toBe(D.gaepo);
  });
  it('0이어도 0으로 보인다', () => {
    wrap(<DongTab />);
    const row = screen.getByTestId(`dong-row-${D.daechi}`);
    expect(row.querySelector('[data-cat="green"]')!.getAttribute('data-count')).toBe('0');
    expect(row.querySelector('[data-cat="yellow"]')!.getAttribute('data-count')).toBe('0');
  });
});

describe('P39 D-2 조건이 없을 때', () => {
  it('동마다 "단지 n곳"만 + 안내 한 줄 + [질문으로 채우기](첫 방문 카드와 같은 모달)', () => {
    const open = vi.fn();
    seedP39({ filled: false });
    useAppLayer.setState({ openQuestions: open });
    wrap(<DongTab />);
    expect(screen.getByTestId('dong-nocond').textContent).toContain(DONG_COPY.noConditions);
    expect(screen.queryByTestId('dong-sort')).toBeNull();
    expect(screen.getByTestId(`dong-row-${D.yeoksam}`).textContent).toContain(DONG_COPY.complexCount(11));
    expect(screen.queryByTestId('dong-gu-tile-green')).toBeNull();
    fireEvent.click(screen.getByTestId('dong-nocond-fill'));
    expect(open).toHaveBeenCalledTimes(1);
  });
});

describe('P39 D-1 동을 알 수 없는 단지', () => {
  it('0이면 줄 없음, 있으면 맨 아래 한 줄', () => {
    wrap(<DongTab />);
    expect(screen.queryByTestId('dong-unknown')).toBeNull();
    cleanup();
    const meta = { ...FIT.meta, 'kapt:Y0': { ...FIT.meta['kapt:Y0']!, bjd: '' } };
    useFitStore.setState({ fit: { value: { byId: FIT.byId, meta }, trace: { formula: '', rules: [], assumptions: [], warnings: [] } } });
    wrap(<DongTab />);
    expect(screen.getByTestId('dong-unknown').textContent).toBe(DONG_COPY.unknown(1));
  });
});

describe('P39 E-3 글자 예산(구 전체)', () => {
  it('동 목록은 7항목 한도 밖, 동 이름은 데이터 이름, 합계 250자 이하', () => {
    wrap(<LeftPanel style={{}} />);
    const m = measureTextBudget(document).find((x) => x.area === 'left-panel')!;
    expect(m.items).toBe(0);
    expect(m.nameChars).toBe('역삼동개포동대치동'.length);
    expect(netChars(m)).toBeLessThanOrEqual(250);
    expect(budgetProblems([m])).toEqual([]);
    console.info(`[P39 E-3] left-panel 구 전체 ${netChars(m)}자(이름 ${m.nameChars}자 제외)`);
  });
});
