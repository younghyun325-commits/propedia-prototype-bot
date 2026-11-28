/**
 * P44R B P29 S13 쉬운 설명 창 "열지 못함"의 원인 재현(검사 쪽).
 * 시나리오 1의 선택 단지(즐겨찾기 1번)는 관심 단지라 P43부터 인스펙터가 흐름 카드 ①이고, '추정 시세'는 접힌 "더 보기"(flow-more) 안에 있다.
 * 예전 검사는 dash-sec-price-head만 눌렀는데 그 머리가 없어(접힌 "더 보기" 안이라 그려지지 않음) 본문 ? 버튼이 0개였다.
 * 고친 검사(TERM_S13_EXPAND)는 "더 보기" → '추정 시세'를 차례로 펼쳐 ? 버튼이 생긴다. 날짜·브라우저 상태와 무관(이 테스트는 시계를 쓰지 않음).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { buildRoutes } from '../src/router';
import { installFetch } from './helpers/smokeHarness';
import { resetAllDataCaches } from '../src/data/resetData';
import { applyPresetState, presetById } from '../src/dev/presets';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { useUiPrefs } from '../src/store/uiPrefs';
import { TERM_S13_EXPAND } from '../scripts/review/screens';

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

async function openBaselineCard() {
  const st = presetById('baseline').build();
  applyPresetState(st);
  const fav = st.favorites[0]!;
  const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: [`/?bjd=${fav.bjd_code}&sel=${encodeURIComponent(`cx:${fav.id}`)}`] });
  render(<RouterProvider router={r} />);
  await waitFor(() => expect(document.querySelector('[data-testid="app-card-body"]')).not.toBeNull(), { timeout: 20_000 });
}
// P63-2: 지도 아래 면책 줄 "더 알아보기"(접힘) 안의 쉬운 설명 버튼은 카드 검사 대상이 아니라 뺀다
const termButtons = () =>
  [...document.querySelectorAll('main [data-testid^="term-btn-"]')].filter((b) => !b.closest('[data-testid="disclaimer-more"]')).length;

describe('P44R B P29 S13 검사 절차', () => {
  it('관심 단지 흐름 카드: 예전 절차(시세 머리만 누름)로는 ? 버튼 0개', async () => {
    await openBaselineCard();
    expect(document.querySelector('[data-testid="flow-more"]')).not.toBeNull();
    expect(document.querySelector('[data-testid="dash-sec-price-head"]')).toBeNull();
    act(() => {
      (document.querySelector('[data-testid="dash-sec-price-head"]') as HTMLElement | null)?.click();
    });
    expect(termButtons()).toBe(0);
  });

  it('고친 절차(더 보기 → 추정 시세 펼침)로는 ? 버튼이 생긴다', async () => {
    await openBaselineCard();
    // 브라우저에서처럼 act 밖에서 돌린다(act 안이면 끝날 때까지 다시 그리지 않아 "더 보기" 안 머리를 찾지 못함)
    await (0, eval)(TERM_S13_EXPAND);
    await waitFor(() => expect(document.querySelector('[data-testid="dash-sec-price"]')?.getAttribute('data-open')).toBe('1'));
    expect(termButtons()).toBeGreaterThan(0);
  });
});
