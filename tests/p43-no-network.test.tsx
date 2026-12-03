/**
 * P43 E 관심·중개사·대화 기능은 네트워크로 아무것도 보내지 않는다.
 * - 관심 탭·흐름 카드 3장(펼치기·체크·복사)을 쓰는 동안 요청은 같은 출처 정적 자료(/data/…)·화면 묶음(/assets/…)뿐, 본문 없음,
 *   요청 주소에 관심 단지 id·질문 id가 없다.
 * - 조건 링크(#c=, 상단 바 '공유')·연결 코드로 보내는 조건에 관심 단지·물어봤음이 없다(조건 프로필만 담는다).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { buildRoutes } from '../src/router';
import { installFetch } from './helpers/smokeHarness';
import { resetAllDataCaches } from '../src/data/resetData';
import { applyPresetState, presetById } from '../src/dev/presets';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { useUiPrefs } from '../src/store/uiPrefs';
import { useAnalysisStore } from '../src/store/analysis';
import { currentConditionLink } from '../src/lib/shareLink';
import { ensureProfile } from '../src/lib/conditionProfileStore';
import { serializeForShare } from '../src/engine/conditions/share';

vi.mock('../src/features/map/map/MapView', () => ({ default: () => <div data-testid="map-mock" /> }));

let fetchSpy: ReturnType<typeof vi.fn>;
beforeEach(() => {
  resetAllDataCaches();
  localStorage.clear();
  installFetch();
  fetchSpy = vi.fn(globalThis.fetch);
  vi.stubGlobal('fetch', fetchSpy);
  useUiPrefs.getState().reload();
  useAppLayer.setState({ bjd: null, points: [], noLocation: [], dongs: [], interestOnly: false, brokerDots: [] });
  useMapStore.setState({ selected: null, panelTab: 'dong' });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn(async () => undefined) }, configurable: true });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P43 네트워크 요청 0', () => {
  it('관심 탭 → 흐름 카드 3장 사용: 같은 출처 정적 자료만, 본문 없음, 관심 단지 id 없음', async () => {
    const st = presetById('baseline').build();
    applyPresetState(st);
    const fav = st.favorites.find((x) => x.kind === 'complex')!;
    const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: [`/?sel=${encodeURIComponent(`cx:${fav.id}`)}`] });
    render(<RouterProvider router={r} />);
    await screen.findByTestId('interest-flow', {}, { timeout: 20_000 });
    const start = fetchSpy.mock.calls.length;
    fireEvent.click(screen.getByTestId('left-tab-favorites'));
    await screen.findByTestId('interest-list', {}, { timeout: 15_000 });
    fireEvent.click(screen.getByTestId('flow-card-2-toggle'));
    await screen.findByTestId('agents-body', {}, { timeout: 15_000 });
    fireEvent.click(screen.getByTestId('flow-card-3-toggle'));
    const body = await screen.findByTestId('talk-body', {}, { timeout: 15_000 });
    fireEvent.click(within(body).getAllByTestId('talk-asked')[0]!);
    fireEvent.click(within(body).getByTestId('talk-money'));
    fireEvent.click(within(body).getByTestId('talk-copy-all'));
    await new Promise((res) => setTimeout(res, 50));
    const calls = fetchSpy.mock.calls.slice(start);
    for (const c of calls) {
      const url = String(c[0]);
      expect(url.startsWith('/data/') || url.includes('/assets/'), url).toBe(true);
      expect(url).not.toContain(fav.id);
      expect(url).not.toContain(encodeURIComponent(fav.id));
      expect((c[1] as RequestInit | undefined)?.body ?? null).toBeNull();
    }
    expect(useAnalysisStore.getState().interestAsked[fav.key]?.length).toBe(1);
  });
  it('조건 링크·공유 직렬화에 관심 단지·물어봤음이 없다', () => {
    const st = presetById('baseline').build();
    applyPresetState(st);
    useAnalysisStore.setState({ interestAsked: { [st.favorites[0]!.key]: ['asking'] } });
    const link = currentConditionLink('https://example.test');
    const shared = JSON.stringify(serializeForShare(ensureProfile()));
    for (const f of st.favorites) {
      expect(link).not.toContain(f.id);
      expect(shared).not.toContain(f.id);
    }
    expect(shared).not.toMatch(/favorites|interestAsked|asking/);
    // 링크 본문을 풀어도 관심 단지 없음
    const payload = decodeURIComponent(link.split('#c=')[1] ?? '');
    const b64 = payload.replace(/^2\./, '').replace(/-/g, '+').replace(/_/g, '/');
    const json = Buffer.from(b64, 'base64').toString('utf8');
    for (const f of st.favorites) expect(json).not.toContain(f.id);
  });
});
