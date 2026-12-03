/**
 * P43 D 인스펙터 흐름 카드: 관심 단지 → 카드 3장(① 단지 확인 ② 근처 중개사 ③ 대화 준비), 관심 아님 → 지금 단지 카드 그대로,
 * 카드 머리 ☆로 담으면 그 자리에서 흐름 카드로, 기본은 ①만 펼침, 펼침은 단지별로 uiPrefs에 기억, 단계 표시 "n/3", 잠금 없음,
 * ① 안에 기존 섹션은 지우지 않고 "더 보기"로, 글자 예산 interest-flow 200자.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { buildRoutes } from '../src/router';
import { installFetch } from './helpers/smokeHarness';
import { resetAllDataCaches } from '../src/data/resetData';
import { applyPresetState, presetById } from '../src/dev/presets';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { useUiPrefs, interestOpenOf, withInterestOpen, INTEREST_OPEN_DEFAULT, parseUiPrefs } from '../src/store/uiPrefs';
import { useAnalysisStore } from '../src/store/analysis';
import { FLOW_STEPS, flowStepMark } from '../src/lib/interestCopy';
import { TEXT_BUDGET_AREA_MAX } from '../src/config/textBudget';
import { measureTextBudget } from '../scripts/review/text-budget';

vi.mock('../src/features/map/map/MapView', () => ({ default: () => <div data-testid="map-mock" /> }));

beforeEach(() => {
  resetAllDataCaches();
  localStorage.clear();
  installFetch();
  useUiPrefs.getState().reload();
  useAppLayer.setState({ bjd: null, points: [], noLocation: [], dongs: [], interestOnly: false, brokerDots: [] });
  useMapStore.setState({ selected: null });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function openWith(sel: string, favorites?: 'keep' | 'none') {
  const st = presetById('baseline').build();
  applyPresetState(favorites === 'none' ? { ...st, favorites: [] } : st);
  const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: [`/?sel=${encodeURIComponent(sel)}`] });
  render(<RouterProvider router={r} />);
  return st;
}
const favOf = () => presetById('baseline').build().favorites.find((x) => x.kind === 'complex')!;

describe('P43 D 흐름 카드', () => {
  it('관심 단지 → 카드 3장, 단계 1/3·2/3·3/3, 기본은 ①만 펼침, ①에 기존 단지 카드 + "더 보기"', async () => {
    const fav = favOf();
    await openWith(`cx:${fav.id}`);
    const flow = await screen.findByTestId('interest-flow', {}, { timeout: 20_000 });
    expect(flow.dataset.complex).toBe(fav.id);
    for (let i = 0; i < 3; i++) {
      const card = screen.getByTestId(`flow-card-${i + 1}`);
      expect(screen.getByTestId(`flow-card-${i + 1}-badge`).textContent).toBe(flowStepMark(i));
      expect(card.textContent).toContain(FLOW_STEPS[i]);
      expect(card.dataset.open).toBe(i === 0 ? '1' : '0');
    }
    const c1 = screen.getByTestId('flow-card-1');
    await waitFor(() => expect(within(c1).getByTestId('app-card-body')).toBeTruthy(), { timeout: 20_000 });
    expect(within(c1).getByTestId('dash-card-stats')).toBeTruthy();
    // 나머지 섹션은 지우지 않고 "더 보기" 안(접힘)
    const more = within(c1).getByTestId('flow-more');
    expect(more.dataset.open).toBe('0');
    fireEvent.click(within(more).getByTestId('flow-more-head'));
    expect(within(more).getByTestId('dash-sec-price')).toBeTruthy();
    expect(within(more).getByTestId('dash-sec-edu')).toBeTruthy();
  });

  it('잠금 없음: ①을 열지 않고 ③을 바로 연다 · 펼침은 단지별로 기억(다시 그려도 그대로)', async () => {
    const fav = favOf();
    await openWith(`cx:${fav.id}`);
    await screen.findByTestId('interest-flow', {}, { timeout: 20_000 });
    fireEvent.click(screen.getByTestId('flow-card-3-toggle'));
    expect(screen.getByTestId('flow-card-3').dataset.open).toBe('1');
    expect(await screen.findByTestId('talk-body', {}, { timeout: 10_000 })).toBeTruthy();
    expect(interestOpenOf(useUiPrefs.getState().interestOpen, fav.id)).toEqual([true, false, true]);
    // 저장값에서 다시 읽어도 같음(localStorage propedia-ui)
    expect(interestOpenOf(parseUiPrefs(JSON.parse(localStorage.getItem('propedia-ui')!)).interestOpen, fav.id)).toEqual([true, false, true]);
    cleanup();
    await openWith(`cx:${fav.id}`);
    await screen.findByTestId('interest-flow', {}, { timeout: 20_000 });
    expect(screen.getByTestId('flow-card-3').dataset.open).toBe('1');
  });

  it('관심 아님 → 지금 단지 카드 그대로, 카드 머리 ☆로 담으면 흐름 카드로 바뀜', async () => {
    const fav = favOf();
    await openWith(`cx:${fav.id}`, 'none');
    await waitFor(() => expect(document.querySelector('[data-testid="app-card-body"]')).not.toBeNull(), { timeout: 20_000 });
    expect(screen.queryByTestId('interest-flow')).toBeNull();
    // P49 D140 단지 카드는 inspector-complex(200자)
    expect(document.querySelector('[data-testid="inspector-body"]')!.getAttribute('data-text-budget')).toBe('inspector-complex');
    const star = within(document.querySelector('[data-testid="dash-card-head"]') as HTMLElement).getByTestId('favorite-star');
    act(() => fireEvent.click(star));
    expect(useAnalysisStore.getState().favorites.some((f) => f.id === fav.id)).toBe(true);
    expect(await screen.findByTestId('interest-flow', {}, { timeout: 20_000 })).toBeTruthy();
  });

  it('글자 예산: 세 카드 기본 상태 합계 200자 이하(이름·숫자·목록 데이터 제외)', async () => {
    const fav = favOf();
    await openWith(`cx:${fav.id}`);
    await screen.findByTestId('interest-flow', {}, { timeout: 20_000 });
    await waitFor(() => expect(within(screen.getByTestId('flow-card-1')).getByTestId('dash-card-stats')).toBeTruthy(), { timeout: 20_000 });
    await new Promise((res) => setTimeout(res, 100));
    const m = measureTextBudget(document).find((x) => x.area === 'interest-flow')!;
    expect(m).toBeTruthy();
    expect(m.chars - m.nameChars).toBeLessThanOrEqual(TEXT_BUDGET_AREA_MAX['interest-flow']!);
  });

  it('펼침 기억(순수): 기본 [펼침, 접힘, 접힘], 30곳까지, 형식이 틀린 값은 버림', () => {
    expect(INTEREST_OPEN_DEFAULT).toEqual([true, false, false]);
    let m = {};
    for (let i = 0; i < 35; i++) m = withInterestOpen(m, `c${i}`, 1, true);
    expect(Object.keys(m)).toHaveLength(30);
    expect(interestOpenOf(m, 'c0')).toEqual(INTEREST_OPEN_DEFAULT);
    expect(interestOpenOf(m, 'c34')).toEqual([true, true, false]);
    expect(parseUiPrefs({ interestOpen: { a: [true, 1, false], b: [false, false, true] } }).interestOpen).toEqual({ b: [false, false, true] });
  });
});
