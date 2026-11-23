/**
 * P44R D104 단지 카드 '평형 정보' 전용면적별 세대수 네 상태(실제 자료):
 *  match(역삼자이) 네 줄 그대로 · unchecked(래미안 레벤투스) 네 줄 + 안내 · mismatch(은마) 기본 접힘 + [자료 그대로 보기](aria-expanded, 펼치면 네 줄 + "자료 값 그대로예요.",
 *  펼침은 저장하지 않음) · empty(채널리저브 = id 순 첫 곳) 한 줄(0세대 줄 없음). 네 상태 모두 글자 예산 area-info 120자 이하.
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
import { AREA_INFO_COPY as C } from '../src/lib/areaInfoCopy';
import { TEXT_BUDGET_AREA_MAX } from '../src/config/textBudget';
import { measureTextBudget, netChars } from '../scripts/review/text-budget';

vi.mock('../src/features/map/map/MapView', () => ({ default: () => <div data-testid="map-mock" /> }));

const EUNMA = 'kapt:A13583507';
const XI = 'kapt:A10027474';
const LEVENTUS = 'kapt:A10019854';
const EMPTY = 'kapt:A10020032';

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

async function openBody(id: string) {
  const st = presetById('baseline').build();
  applyPresetState({ ...st, favorites: [] });
  const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: [`/?sel=${encodeURIComponent(`cx:${id}`)}`] });
  render(<RouterProvider router={r} />);
  await waitFor(() => expect(document.querySelector('[data-testid="app-card-body"]')).not.toBeNull(), { timeout: 20_000 });
  fireEvent.click(screen.getByTestId('dash-sec-area-head'));
  const body = await screen.findByTestId('area-info-body', {}, { timeout: 15_000 });
  return { body, kapt: within(body).getByTestId('area-info-kapt') };
}
const budget = () => netChars(measureTextBudget(document).find((x) => x.area === 'area-info')!);
const MAX = TEXT_BUDGET_AREA_MAX['area-info']!;

describe('P44R D104 전용면적별 세대수 네 상태', () => {
  it('match(역삼자이): 네 줄·구간 안내 그대로, 새 안내·버튼 없음', async () => {
    const { kapt } = await openBody(XI);
    expect(kapt.dataset.kaptCheck).toBe('match');
    expect(within(kapt).getByTestId('area-kapt-le60').textContent).toContain('104세대');
    expect(kapt.textContent).toContain(C.kaptNote);
    for (const t of ['area-kapt-show-raw', 'area-kapt-bucket-mismatch', 'area-kapt-unchecked', 'area-kapt-empty']) expect(within(kapt).queryByTestId(t)).toBeNull();
    expect(budget()).toBeLessThanOrEqual(MAX);
  });

  it('unchecked(래미안 레벤투스): 네 줄 + "거래 자료가 없어 면적 기준을 맞춰 보지 못했어요."', async () => {
    const { kapt } = await openBody(LEVENTUS);
    expect(kapt.dataset.kaptCheck).toBe('unchecked');
    expect(within(kapt).getByTestId('area-kapt-le85').textContent).toContain('172세대');
    expect(within(kapt).getByTestId('area-kapt-unchecked').textContent).toBe('거래 자료가 없어 면적 기준을 맞춰 보지 못했어요.');
    expect(budget()).toBeLessThanOrEqual(MAX);
  });

  it('mismatch(은마): 기본 접힘 + 안내 + [자료 그대로 보기](aria-expanded) → 네 줄 + "자료에 적힌 값 그대로예요."', async () => {
    const { kapt } = await openBody(EUNMA);
    expect(kapt.dataset.kaptCheck).toBe('mismatch');
    expect(within(kapt).getByTestId('area-kapt-bucket-mismatch').textContent).toBe('세대 구성 자료의 면적 구간이 거래된 전용면적과 맞지 않아요.');
    const btn = within(kapt).getByTestId('area-kapt-show-raw');
    expect(btn.tagName).toBe('BUTTON');
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    expect(btn.textContent).toBe('자료 그대로 보기');
    expect(within(kapt).queryByTestId('area-kapt-le135')).toBeNull();
    expect(kapt.textContent).not.toContain('4,400세대');
    expect(budget()).toBeLessThanOrEqual(MAX);
    fireEvent.click(btn);
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    expect(within(kapt).getByTestId('area-kapt-le135').textContent).toContain('4,400세대');
    expect(within(kapt).getByTestId('area-kapt-raw-note').textContent).toBe('자료 값 그대로예요.');
    // 줄마다 "(자료 그대로)"를 붙이지 않음
    for (const li of kapt.querySelectorAll('li')) expect(li.textContent).not.toContain('자료 그대로');
    expect(budget()).toBeLessThanOrEqual(MAX);
    fireEvent.click(btn);
    expect(within(kapt).queryByTestId('area-kapt-le135')).toBeNull();
  });

  it('mismatch 펼침은 저장하지 않음: 카드를 다시 그리면 접힘', async () => {
    const { kapt } = await openBody(EUNMA);
    fireEvent.click(within(kapt).getByTestId('area-kapt-show-raw'));
    cleanup();
    const again = await openBody(EUNMA);
    expect(within(again.kapt).getByTestId('area-kapt-show-raw').getAttribute('aria-expanded')).toBe('false');
    expect(within(again.kapt).queryByTestId('area-kapt-le135')).toBeNull();
  });

  it('empty(채널리저브): 0세대 네 줄 없이 "세대 구성 값이 비어 있어요(자료 그대로)." 한 줄', async () => {
    const { kapt } = await openBody(EMPTY);
    expect(kapt.dataset.kaptCheck).toBe('empty');
    expect(within(kapt).getByTestId('area-kapt-empty').textContent).toBe('세대 구성 값이 비어 있어요(자료 그대로).');
    expect(kapt.querySelectorAll('li')).toHaveLength(0);
    expect(kapt.textContent).not.toContain('0세대');
    expect(budget()).toBeLessThanOrEqual(MAX);
  });
});
