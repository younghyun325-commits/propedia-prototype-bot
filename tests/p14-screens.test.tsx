/**
 * P14 화면 테스트(실제 public/data, 지도 그리기는 가짜 MapView — jsdom에는 WebGL이 없다).
 * - D: S13 하단 바(0개 비활성·n개 → S14), S14 목록·빈 상태
 * - C: 즐겨찾기 탭(다른 동 즐겨찾기 → 그 동으로), 별 버튼 접근성
 * - B-3·B-4: 고른 동 밖 클릭은 조회하지 않음 + 동 바꾸기, /api/parcel-at 요청은 pnu·lon·lat만(사용자 입력·즐겨찾기 없음), 네트워크 허용 목록
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { legacyRoutes as routes } from '../src/router';
import { resetAllDataCaches } from '../src/data/resetData';
import { emptySections, pickSections, useAnalysisStore, type AnalysisSections } from '../src/store/analysis';
import type { Favorite } from '../src/store/favorites';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { lookupParcelAt, lookupParcelByPnu, resetParcelLookupCache } from '../src/features/map/parcel/useParcelLookup';
import FavoriteStar from '../src/components/FavoriteStar';
import { S13_NEXT_EMPTY } from '../src/pages/analyze/S13Favorites';
import { S14_EMPTY } from '../src/pages/analyze/S14FavoritesPage';

vi.mock('../src/features/map/map/MapView', () => ({ default: () => <div data-testid="map-mock" /> }));

const DATA = path.resolve(__dirname, '../public/data');
const read = (...p: string[]) => fs.readFileSync(path.join(DATA, ...p), 'utf8');
const files: Record<string, string> = { '/data/rules.json': read('rules.json'), '/data/rates.json': read('rates.json') };
for (const k of ['mortgage', 'credit', 'deposit', 'savings']) files[`/data/products/${k}.json`] = read('products', `${k}.json`);
for (const k of ['rent-compare', 'complexes', 'index', 'estimates', 'gosi', 'trades', 'officetels', 'officetels-complexes', 'officetel-estimates', 'officetel-rent-compare', 'rent-ranges', 'complex-pnu-overrides'])
  files[`/data/gangnam/${k}.json`] = read('gangnam', `${k}.json`);
for (const k of ['layers/apartments.geojson', 'layers/ref_seoulplan.geojson', 'layers/ref_uije.geojson', 'base/bjd.geojson', 'manifest.json', 'notices.json', 'projects.json', 'feed.json', 'SNAPSHOT.json', 'snapshot-summary.json', 'parcel-context.json'])
  files[`/data/map/${k}`] = read('map', ...k.split('/'));

// 서버 함수(/api/parcel-at) 가짜: 압구정동 527 필지(경계·토지 정보는 최소 모양)
const SERVER_527 = {
  status: 'ok',
  message: null,
  pnu: '1168011000105270000',
  jibun_address: '서울특별시 강남구 압구정동 527',
  boundary: { type: 'Polygon', coordinates: [[[127.0429, 37.5287], [127.0439, 37.5287], [127.0439, 37.5299], [127.0429, 37.5299], [127.0429, 37.5287]]] },
  centroid: { lat: 37.5293, lon: 127.0434, source: 'vworld-2d:LP_PA_CBND_BUBUN centroid' },
  land: {
    status: 'ok', jimok: '대', area_m2: 7774.2, land_use_zone: '제3종일반주거지역', land_use_zone2: null, zones: [], official_price: null,
    use_situation: '아파트', missing: [], source: '브이월드(국토교통부 공간정보 오픈플랫폼)', fetched_at: '2026-11-16T09:00:00+09:00',
    from_cache: false, cache: null, found: true, note: '토지이음 토지이용계획확인서와 같은 원천 자료이며 참고용입니다',
    location: { lat: 37.5293, lon: 127.0434, source: 'vworld-2d:LP_PA_CBND_BUBUN centroid' },
  },
  as_of: '2026-11-16',
  source: '브이월드(국토교통부 공간정보 오픈플랫폼)',
};

let requested: string[] = [];
beforeEach(() => {
  resetAllDataCaches();
  resetParcelLookupCache();
  localStorage.clear();
  useAnalysisStore.setState({ ...emptySections(), recent: [], updatedAt: null, favorites: [] });
  useAppLayer.setState({ bjd: null, points: [], noLocation: [], dongs: [] });
  useMapStore.setState({ parcel: { status: 'idle', reqId: 0 }, selected: null });
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
  requested = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const u = String(url);
      requested.push(u);
      if (u.startsWith('/api/parcel-at?'))
        return new Response(JSON.stringify(SERVER_527), { status: 200, headers: { 'Content-Type': 'application/json' } });
      const body = files[u];
      return body === undefined
        ? new Response('not found', { status: 404 })
        : new Response(body, { status: 200, headers: { 'Content-Type': 'application/json' } });
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const renderAt = (at: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [at] });
  render(<RouterProvider router={router} />);
  return router;
};
const setAll = (s: AnalysisSections, favorites: Favorite[] = []) => useAnalysisStore.setState({ ...pickSections(s), favorites });
const CASH = (man: number, p: Partial<AnalysisSections> = {}): AnalysisSections => ({
  ...emptySections(),
  funding: { cashMan: man, disposableAssetsMan: 0, loanChoice: 'none' },
  ...p,
});
const APGUJEONG = '1168011000';
const ILWON = '1168011400';
const fav = (kind: Favorite['kind'], id: string, bjd: string, order: number, extra: Partial<Favorite> = {}): Favorite => ({
  key: `${kind}:${id}`,
  kind,
  id,
  bjd_code: bjd,
  added_at: '2026-11-16T00:00:00.000Z',
  order,
  ...extra,
});
const FAVS: Favorite[] = [
  fav('complex', 'aptseq:11680-384', APGUJEONG, 0, { area_band: '30', memo: '메모값테스트' }),
  fav('complex', 'kapt:A13589802', APGUJEONG, 1, { area_band: '40+' }),
  fav('parcel', '1168011400106190000', ILWON, 2),
];
// 사용자 입력(자산 3억 5천만 = 350000만 원)·메모가 요청 주소에 실리면 안 된다
const INPUT_VALUES = ['350000', '35000', '메모값테스트', encodeURIComponent('메모값테스트')];

describe('P14 D S13 하단 바 · S14', () => {
  it('즐겨찾기 0개면 "다음으로" 비활성 + 안내, 3개면 활성 → S14로', async () => {
    setAll(CASH(350000));
    const router = renderAt(`/analyze/map?bjd=${APGUJEONG}`);
    const bar = await screen.findByTestId('s13-next-bar', {}, { timeout: 8000 });
    const btn = within(bar).getByTestId('s13-next');
    expect(btn).toBeDisabled();
    expect(btn).toHaveTextContent('다음 · 즐겨찾기 정리 (0개)');
    expect(within(bar).getByTestId('s13-next-hint')).toHaveTextContent(S13_NEXT_EMPTY);
    act(() => useAnalysisStore.setState({ favorites: FAVS }));
    await waitFor(() => expect(btn).not.toBeDisabled());
    expect(btn).toHaveTextContent('다음 · 즐겨찾기 정리 (3개)');
    expect(within(bar).queryByTestId('s13-next-hint')).toBeNull();
    fireEvent.click(btn);
    await waitFor(() => expect(router.state.location.pathname).toBe('/analyze/favorites'));
    const list = await screen.findByTestId('s14-list', {}, { timeout: 8000 });
    const cards = within(list).getAllByTestId('fav-card');
    expect(cards.map((c) => c.getAttribute('data-key'))).toEqual(FAVS.map((f) => f.key));
    expect(within(cards[0]!).getByTestId('fav-name')).toHaveTextContent('한양7');
    expect(within(cards[0]!).getByTestId('fav-memo')).toHaveValue('메모값테스트');
    // 필지: 토지 정보는 저장하지 않으므로 다시 조회 안내
    expect(within(cards[2]!).getByTestId('fav-parcel-note')).toBeInTheDocument();
    // 순서 바꾸기·빼기
    fireEvent.click(within(cards[1]!).getByTestId('fav-up'));
    expect(useAnalysisStore.getState().favorites.sort((a, b) => a.order - b.order).map((f) => f.id)[0]).toBe('kapt:A13589802');
    // P18: 즐겨찾기가 있으면 S15로 가는 링크
    expect(screen.getByTestId('s14-next')).not.toBeDisabled();
    expect(screen.getByTestId('s14-next')).toHaveAttribute('href', '/analyze/agents');
    expect(screen.getByTestId('s14-next')).toHaveTextContent('다음 · 중개사무소 찾기');
  }, 20000);

  it('S14 빈 상태: "아직 별표한 단지가 없어요"와 "지도로 가기"', async () => {
    setAll(CASH(350000));
    renderAt('/analyze/favorites');
    const e = await screen.findByTestId('s14-empty', {}, { timeout: 8000 });
    expect(e).toHaveTextContent(S14_EMPTY);
    expect(within(e).getByRole('link', { name: '지도로 가기' })).toHaveAttribute('href', '/analyze/map');
  });

  it('S14 카드 "지도에서 보기"는 그 동·그 단지 선택으로 S13', async () => {
    setAll(CASH(350000), FAVS);
    const router = renderAt('/analyze/favorites');
    const list = await screen.findByTestId('s14-list', {}, { timeout: 8000 });
    fireEvent.click(within(within(list).getAllByTestId('fav-card')[2]!).getByTestId('fav-map'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/analyze/map'));
    expect(router.state.location.search).toBe(`?bjd=${ILWON}&sel=parcel:1168011400106190000`);
  });
});

describe('P14 C 즐겨찾기 탭·별 버튼', () => {
  it("'즐겨찾기' 탭: 이 동만/전체, 다른 동 즐겨찾기를 누르면 묻지 않고 그 동으로 바꾸고 고른다", async () => {
    setAll(CASH(350000), FAVS);
    renderAt(`/analyze/map?bjd=${APGUJEONG}`);
    await screen.findByTestId('dong-summary-panel', {}, { timeout: 8000 });
    fireEvent.click(screen.getByTestId('left-tab-favorites'));
    const panel = await screen.findByTestId('favorites-panel');
    expect(within(panel).getAllByTestId('favorite-row')).toHaveLength(2); // 이 동만(압구정)
    fireEvent.click(within(panel).getByTestId('fav-scope-all'));
    const rows = within(panel).getAllByTestId('favorite-row');
    expect(rows).toHaveLength(3);
    const other = rows.find((r) => r.getAttribute('data-key') === 'parcel:1168011400106190000')!;
    expect(other).toHaveTextContent('다른 동');
    fireEvent.click(within(other).getByTestId('favorite-go'));
    await waitFor(() => expect(useAnalysisStore.getState().map.bjd).toBe(ILWON));
    await waitFor(() => expect(useAppLayer.getState().bjd).toBe(ILWON));
    // 동이 바뀐 뒤 그 필지를 PNU로 조회한다(쿼리 키는 pnu 하나)
    await waitFor(() => expect(requested.some((u) => u === '/api/parcel-at?pnu=1168011400106190000')).toBe(true));
    expect(screen.queryByRole('dialog')).toBeNull(); // "이동할까요?" 확인 없음
  }, 20000);

  it('별 버튼: aria-pressed, 키보드(Enter·Space)로 넣고 빼기', async () => {
    const user = userEvent.setup();
    render(<FavoriteStar input={{ kind: 'complex', id: 'kapt:X', bjd_code: APGUJEONG, area_band: '30' }} name="시험단지" />);
    const b = screen.getByRole('button', { name: '시험단지 즐겨찾기에 넣기' });
    expect(b).toHaveAttribute('aria-pressed', 'false');
    b.focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: '시험단지 즐겨찾기에서 빼기' })).toHaveAttribute('aria-pressed', 'true');
    expect(useAnalysisStore.getState().favorites[0]).toMatchObject({ key: 'complex:kapt:X', area_band: '30' });
    await user.keyboard(' ');
    expect(useAnalysisStore.getState().favorites).toHaveLength(0);
  });

  it('30개가 차면 넣지 않고 "즐겨찾기는 30개까지예요"', () => {
    useAnalysisStore.setState({ favorites: Array.from({ length: 30 }, (_, i) => fav('complex', `kapt:F${i}`, APGUJEONG, i)) });
    render(<FavoriteStar input={{ kind: 'complex', id: 'kapt:NEW', bjd_code: APGUJEONG }} name="새 단지" />);
    fireEvent.click(screen.getByRole('button', { name: '새 단지 즐겨찾기에 넣기' }));
    expect(screen.getByTestId('favorite-full')).toHaveTextContent('즐겨찾기는 30개까지예요');
    expect(useAnalysisStore.getState().favorites).toHaveLength(30);
  });
});

describe('P14 B-3·B-4 필지 조회(동 밖 클릭·요청 주소·허용 목록)', () => {
  it('고른 동 밖을 누르면 조회하지 않고 안내 + 동 바꾸기 → 그 동으로 바꾸고 다시 조회', async () => {
    setAll(CASH(350000), FAVS);
    renderAt(`/analyze/map?bjd=${APGUJEONG}`);
    await screen.findByTestId('dong-summary-panel', {}, { timeout: 8000 });
    await waitFor(() => expect(useAppLayer.getState().bjd).toBe(APGUJEONG));
    await act(async () => {
      await lookupParcelAt(37.493922, 127.084139); // 일원동 대청마을 안
    });
    const p = useMapStore.getState().parcel;
    expect(p.status).toBe('outside_dong');
    expect(requested.some((u) => u.startsWith('/api/'))).toBe(false);
    const card = await screen.findByTestId('parcel-card', {}, { timeout: 8000 });
    expect(card).toHaveAttribute('data-status', 'outside_dong');
    expect(within(card).getByTestId('parcel-message')).toHaveTextContent('고른 동 밖이에요. 동을 바꾸면 볼 수 있어요');
    fireEvent.click(within(card).getByTestId('parcel-switch-dong'));
    await waitFor(() => expect(useAnalysisStore.getState().map.bjd).toBe(ILWON));
    await waitFor(() => expect(requested.some((u) => u === '/api/parcel-at?lon=127.084139&lat=37.493922')).toBe(true));
    // 강남구 밖(서초구)은 동 바꾸기 없이 안내만
    await act(async () => {
      await lookupParcelAt(37.4837, 127.0325);
    });
    expect(useMapStore.getState().parcel).toMatchObject({ status: 'outside_dong', target: null });
  }, 20000);

  it('같은 동 PNU 조회 → 서버 응답 + 정적 자료 조합(사업 포함 판정), 요청 주소에 사용자 입력·즐겨찾기 없음, 네트워크는 허용 목록만', async () => {
    setAll(CASH(350000), FAVS);
    renderAt(`/analyze/map?bjd=${APGUJEONG}`);
    await screen.findByTestId('dong-summary-panel', {}, { timeout: 8000 });
    await waitFor(() => expect(useAppLayer.getState().bjd).toBe(APGUJEONG));
    await act(async () => {
      await lookupParcelByPnu('1168011000105270000');
    });
    const p = useMapStore.getState().parcel;
    expect(p.status).toBe('done');
    if (p.status !== 'done') return;
    expect(p.data.status).toBe('ok');
    expect(p.data.included_projects[0]).toMatchObject({ project_id: 1, inclusion: 'possible', inclusion_label: '포함될 수 있음' });
    expect(p.data.land?.land_use_zone).toBe('제3종일반주거지역');
    expect(useMapStore.getState().selected).toEqual({ kind: 'parcel', id: '1168011000105270000' });
    // 다른 동 PNU는 조회하지 않는다
    const before = requested.length;
    await act(async () => {
      await lookupParcelByPnu('1168011400106190000');
    });
    expect(useMapStore.getState().parcel.status).toBe('outside_dong');
    expect(requested.length).toBe(before);

    const api = requested.filter((u) => u.startsWith('/api/'));
    expect(api).toEqual(['/api/parcel-at?pnu=1168011000105270000']);
    for (const u of requested) {
      const url = new URL(u, 'http://localhost');
      const ok =
        url.pathname.startsWith('/data/') ||
        url.pathname === '/api/map-config' ||
        (url.pathname === '/api/parcel-at' && [...url.searchParams.keys()].every((k) => ['lon', 'lat', 'pnu'].includes(k)));
      expect(ok, u).toBe(true);
      for (const v of INPUT_VALUES) expect(decodeURIComponent(u)).not.toContain(v);
      expect(u).not.toMatch(/favorite|memo|cash|income/i);
    }
  }, 20000);

  it('지도 코드의 fetch는 api/map.ts 한 곳, 필지 조회 주소는 /api/parcel-at(lon·lat 또는 pnu)', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../src/features/map/api/parcel.ts'), 'utf8');
    expect(src).toContain('`/api/parcel-at?lon=${lon.toFixed(6)}&lat=${lat.toFixed(6)}`');
    expect(src).toContain('`/api/parcel-at?pnu=${encodeURIComponent(pnu)}`');
    expect(src).not.toMatch(/\bfetch\(/);
  });
});
