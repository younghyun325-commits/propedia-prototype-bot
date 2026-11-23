/**
 * P44 D-1 관심 단지 흐름 카드 ①: 같은 카드 부품이라 '평형 정보' 섹션이 하나 생긴다("왜 이 색이에요?" 아래, "더 보기" 안에는 없음).
 * 평형 정보를 펼치고 접어도 흐름 카드 펼침 기억(uiPrefs interestOpen)은 바뀌지 않는다.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { buildRoutes } from '../src/router';
import { installFetch } from './helpers/smokeHarness';
import { resetAllDataCaches } from '../src/data/resetData';
import { resetComplexAreasCache } from '../src/data/loadComplexAreas';
import { applyPresetState, presetById } from '../src/dev/presets';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { useUiPrefs } from '../src/store/uiPrefs';

vi.mock('../src/features/map/map/MapView', () => ({ default: () => <div data-testid="map-mock" /> }));

beforeEach(() => {
  resetAllDataCaches();
  resetComplexAreasCache();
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

describe('P44 흐름 카드 ①의 평형 정보', () => {
  it('섹션 하나("더 보기" 안에 중복 없음), 펼침 기억과 무관', async () => {
    const st = presetById('baseline').build();
    applyPresetState(st);
    const fav = st.favorites.find((x) => x.kind === 'complex')!;
    const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: [`/?sel=${encodeURIComponent(`cx:${fav.id}`)}`] });
    render(<RouterProvider router={r} />);
    await screen.findByTestId('interest-flow', {}, { timeout: 20_000 });
    const c1 = screen.getByTestId('flow-card-1');
    await waitFor(() => expect(within(c1).getByTestId('app-card-body')).toBeTruthy(), { timeout: 20_000 });
    expect(within(c1).getAllByTestId('dash-sec-area')).toHaveLength(1);
    const more = within(c1).getByTestId('flow-more');
    fireEvent.click(within(more).getByTestId('flow-more-head'));
    expect(within(more).queryByTestId('dash-sec-area')).toBeNull();
    expect(within(c1).getAllByTestId('dash-sec-area')).toHaveLength(1);
    // "더 보기" 밖, "왜 이 색이에요?" 바로 아래
    const secs = [...within(c1).getByTestId('dash-card-sections').children].map((e) => e.getAttribute('data-testid'));
    expect(secs.indexOf('dash-sec-area')).toBe(secs.indexOf('dash-sec-fit') + 1);
    const before = JSON.stringify(useUiPrefs.getState().interestOpen);
    fireEvent.click(within(c1).getByTestId('dash-sec-area-head'));
    expect(await within(c1).findByTestId('area-info-body', {}, { timeout: 15_000 })).toBeTruthy();
    fireEvent.click(within(c1).getByTestId('dash-sec-area-head'));
    expect(JSON.stringify(useUiPrefs.getState().interestOpen)).toBe(before);
    expect(screen.getByTestId('flow-card-1').dataset.open).toBe('1');
  });
});
