/**
 * DS6-3 찜 `/watch`: 스위치 켜짐(새 셸 · 아래 탭 '찜'), 빈 상태, 카드 → 새 상세 주소, 하트로 빼고 3초 되돌리기, 자료에서 사라진 단지는 오류 없이 지우기.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, RouterProvider, createMemoryRouter } from 'react-router-dom';
import { WatchV2View } from '../../src/app/v2/watch/WatchV2';
import { watchRows } from '../../src/app/v2/watch/watchModel';
import { FIXTURE_EXCLUDED, FIXTURE_FAVORITES, FIXTURE_ITEMS, FIXTURE_ROWS, FIXTURE_TODAY } from '../../src/app/v2/list/listFixture';
import { plainDetail as D } from '../../src/copy/plainDetail';
import { useAnalysisStore } from '../../src/store/analysis';
import { clearAllState } from '../../src/dev/presets';
import { UI_V2_FLAGS } from '../../src/config/uiV2Flags';
import { buildRoutes } from '../../src/router';
import { setUiForce } from '../../src/ui/uiV2';
import { preloadV2Pages } from '../../src/app/v2/V2Pages';

function Live() {
  const favorites = useAnalysisStore((s) => s.favorites);
  return <WatchV2View favorites={favorites} rows={FIXTURE_ROWS} items={FIXTURE_ITEMS} excluded={FIXTURE_EXCLUDED} today={FIXTURE_TODAY} judged />;
}
const show = () =>
  render(
    <MemoryRouter>
      <div data-ui="v2">
        <Live />
      </div>
    </MemoryRouter>,
  );

beforeEach(() => {
  clearAllState();
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  setUiForce('v1');
});

describe('찜 규칙', () => {
  it('단지 찜만 · 순서대로 · 자료에 없으면 gone(자료를 받기 전에는 gone 아님)', () => {
    const r = watchRows([...FIXTURE_FAVORITES, { key: 'parcel:1', kind: 'parcel', id: '1', bjd_code: '', added_at: '', order: 3 }], FIXTURE_ROWS, FIXTURE_ITEMS, FIXTURE_EXCLUDED);
    expect(r.map((x) => [x.fav.id, x.gone, !!x.item, !!x.excluded])).toEqual([
      ['fx-1', false, true, false],
      ['fx-x1', true, false, false],
      ['fx-gone', true, false, false],
    ]);
    expect(watchRows(FIXTURE_FAVORITES, null, [], []).every((x) => !x.gone)).toBe(true);
  });
});

describe('찜 화면', () => {
  it('빈 상태: 안내 + 지도 보러 가기', () => {
    show();
    expect(screen.getByTestId('v2w-empty').textContent).toContain(D.watch.empty);
    expect(screen.getByTestId('v2w-to-map').getAttribute('href')).toBe('/list');
  });
  it('카드 → 새 상세 주소(c·d만), 하트로 빼고 되돌리기, 3초 뒤 알림 사라짐', () => {
    vi.useFakeTimers();
    useAnalysisStore.setState({ favorites: FIXTURE_FAVORITES.slice(0, 1) });
    show();
    expect(screen.getByTestId('v2w-card').getAttribute('href')).toBe('/list?c=fx-1&d=1');
    fireEvent.click(screen.getByTestId('v2w-heart'));
    expect(useAnalysisStore.getState().favorites).toEqual([]);
    fireEvent.click(screen.getByTestId('v2w-undo'));
    expect(useAnalysisStore.getState().favorites.map((f) => f.key)).toEqual(['complex:fx-1']);
    fireEvent.click(screen.getByTestId('v2w-heart'));
    act(() => {
      vi.advanceTimersByTime(3100);
    });
    expect(screen.queryByTestId('v2w-undo-toast')).toBeNull();
  });
  it('자료에서 사라진 단지: "자료가 바뀌었어요" 줄 + 지우기(오류 없음)', () => {
    useAnalysisStore.setState({ favorites: FIXTURE_FAVORITES });
    show();
    const gone = screen.getAllByTestId('v2w-row').filter((r) => r.getAttribute('data-gone'));
    expect(gone).toHaveLength(2);
    expect(gone[0]!.textContent).toContain(D.watch.gone);
    fireEvent.click(within(gone[0]!).getByTestId('v2w-gone-remove'));
    expect(useAnalysisStore.getState().favorites.map((f) => f.id)).toEqual(['fx-1', 'fx-gone']);
  });
});

describe('/watch 스위치', () => {
  it('켜짐 → 새 셸(full) · 아래 탭 찜 활성', async () => {
    expect(UI_V2_FLAGS['/watch']).toBe(true);
    await preloadV2Pages();
    setUiForce(null);
    vi.stubGlobal('fetch', vi.fn(() => new Promise<never>(() => {})));
    render(<RouterProvider router={createMemoryRouter(buildRoutes(false, false), { initialEntries: ['/watch'] })} />);
    const shell = await screen.findByTestId('v2-shell');
    expect(shell.getAttribute('data-chrome')).toBe('full');
    expect(await screen.findByTestId('watch-v2')).toBeTruthy();
    const saved = screen.getAllByRole('link', { name: /찜/ }).find((a) => a.getAttribute('aria-current') === 'page');
    expect(saved?.getAttribute('href')).toBe('/watch');
    vi.unstubAllGlobals();
  });
});
