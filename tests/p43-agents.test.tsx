/**
 * P43 D-2 근처 중개사 카드.
 * - 연결 규칙은 P18 brokersNear 그대로(단지 안 → 같은 법정동, 인접 동 없음). **반경 숫자는 config·rules 어디에도 없어 만들지 않는다**(머리 글에 "반경 n m" 없음).
 * - 가까운 순(같은 거리는 가나다, 거리 모르면 뒤), 처음 7곳 + [더 보기], 전화가 있을 때만 tel:, [복사] = 이름·주소·전화, 0곳 안내.
 * - 지도 점은 카드가 펼쳐진 동안만(보이는 7곳, 번호 없음). 평점·추천·순위 표시 없음.
 * 표본 사무소 9곳(가짜 자료) + 실제 화면(기준 시나리오) 한 번.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { agentsFor } from '../src/features/interest/useInterestData';
import { AgentsBody } from '../src/features/interest/InterestFlow';
import { AGENTS_COPY, AGENTS_PAGE, agentCopyText } from '../src/lib/interestCopy';
import type { Broker, BrokersFile } from '../src/data/brokers';
import type { FavoritePlace } from '../src/lib/contactPlaces';
import { buildRoutes } from '../src/router';
import { installFetch } from './helpers/smokeHarness';
import { resetAllDataCaches } from '../src/data/resetData';
import { applyPresetState, presetById } from '../src/dev/presets';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { useUiPrefs } from '../src/store/uiPrefs';

vi.mock('../src/features/map/map/MapView', () => ({ default: () => <div data-testid="map-mock" /> }));

const BJD = '1168010300';
const OTHER = '1168010600';
const PLACE: FavoritePlace = {
  key: 'complex:kapt:T1', kind: 'complex', id: 'kapt:T1', name: '표본단지', dongName: '개포동', band: '30', bandLabel: '30평대',
  bjd_code: BJD, pnus: ['1168010300100010000'], lon: 127.05, lat: 37.48,
};
const b = (id: string, name: string, dLat: number | null, extra: Partial<Broker> = {}): Broker => ({
  id, reg_no: id, name, phone: null, bjd_code: BJD, pnu: null,
  lon: dLat === null ? null : 127.05, lat: dLat === null ? null : 37.48 + dLat,
  rep_name: null, address: `서울특별시 강남구 개포동 ${id}`, status: '영업중', ...extra,
});
const BROKERS: Broker[] = [
  b('B1', '나무공인중개사사무소', 0.002, { phone: '02-555-1234' }),
  b('B2', '가람공인중개사사무소', 0.002),
  b('B3', '다솜부동산', 0.001, { pnu: '1168010300100010000' }),
  b('B4', '라온부동산', null, { phone: '557-7677(15.06.22.변경)' }),
  b('B5', '마루부동산', 0.004),
  b('B6', '바다부동산', 0.005),
  b('B7', '사랑부동산', 0.006),
  b('B8', '아라부동산', 0.007),
  b('B9', '다른동부동산', 0.0005, { bjd_code: OTHER }),
];
const FILE = { status: 'ok', source: { title: '서울시 부동산 중개업소 정보(서울 열린데이터광장 OA-23037)', url: 'https://x', fetched_at: '2026-11-15' }, source_as_of: '2026-11-16', terms: '공공누리 1유형 출처표시 (상업적 이용 및 변경 가능)' } as unknown as BrokersFile;

beforeEach(() => {
  localStorage.clear();
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn(async () => undefined) }, configurable: true });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P43 D-2 근처 중개사(순수·표본)', () => {
  it('묶음 = 단지 안 + 같은 동(다른 동 제외), 가까운 순 · 같은 거리는 가나다 · 거리 모름은 뒤', () => {
    const a = agentsFor(PLACE, BROKERS);
    expect(a.items.map((x) => x.broker.id)).toEqual(['B3', 'B2', 'B1', 'B5', 'B6', 'B7', 'B8', 'B4']);
    expect(a.counts).toEqual({ in_complex: 1, same_dong: 7, adjacent: 0 });
    expect(a.items[1]!.dist_m).toBe(a.items[2]!.dist_m);
    expect(a.items.at(-1)!.dist_m).toBeNull();
    for (const it of a.items) expect(Object.keys(it).sort()).toEqual(['broker', 'dist_m', 'group']);
  });
  it('머리 글에 반경 숫자 없음(규칙 숫자 고정 — 반경 규칙이 없음), 7곳 + [더 보기], tel:은 전화 있을 때만, 복사 글', async () => {
    render(<AgentsBody agents={agentsFor(PLACE, BROKERS)} file={FILE} ready />);
    const head = screen.getByTestId('agents-head').textContent!;
    expect(head).toBe(AGENTS_COPY.head(8, 1));
    expect(head).not.toMatch(/반경|\d+\s*m\s*안/);
    expect(screen.getByTestId('agents-source').textContent).toContain('기준일 2026-11-16');
    expect(screen.getByTestId('agents-source').textContent).toContain('공공누리 1유형');
    expect(screen.getAllByTestId('agent-row')).toHaveLength(AGENTS_PAGE);
    fireEvent.click(screen.getByTestId('agents-more'));
    const rows = screen.getAllByTestId('agent-row');
    expect(rows).toHaveLength(8);
    const tels = screen.getAllByTestId('agent-tel');
    expect(tels.map((t) => t.getAttribute('href'))).toEqual(['tel:025551234', 'tel:5577677']);
    const r1 = rows.find((r) => r.dataset.id === 'B2')!;
    expect(within(r1).queryByTestId('agent-tel')).toBeNull();
    fireEvent.click(within(rows.find((r) => r.dataset.id === 'B1')!).getByTestId('agent-copy'));
    await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledWith('나무공인중개사사무소\n서울특별시 강남구 개포동 B1\n02-555-1234'));
    expect(agentCopyText({ name: 'X', address: '', phone: null })).toBe('X');
    // 순위처럼 보이는 표시 없음(번호·평점·추천)
    const text = screen.getByTestId('agents-body').textContent!;
    expect(text).not.toMatch(/추천|평점|리뷰|순위|인기|거래 건수|광고|1위|★/);
    for (const r of rows) expect(r.textContent).not.toMatch(/^\s*\d+\./);
  });
  it('0곳이면 안내 한 줄(반경을 넓히는 단추 없음)', () => {
    render(<AgentsBody agents={agentsFor({ ...PLACE, bjd_code: '1168099999', pnus: [] }, BROKERS)} file={FILE} ready />);
    expect(screen.getByTestId('agents-none').textContent).toBe(AGENTS_COPY.none);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});

describe('P43 D-2 지도 점(실제 화면, 기준 시나리오)', () => {
  beforeEach(() => {
    resetAllDataCaches();
    installFetch();
    useUiPrefs.getState().reload();
    useAppLayer.setState({ bjd: null, points: [], noLocation: [], dongs: [], interestOnly: false, brokerDots: [] });
    useMapStore.setState({ selected: null });
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
  });
  it('카드가 펼쳐진 동안만 점(보이는 7곳 이하, 번호 없음), 접으면 지움', async () => {
    const st = presetById('baseline').build();
    applyPresetState(st);
    const fav = st.favorites.find((x) => x.kind === 'complex')!;
    const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: [`/?sel=${encodeURIComponent(`cx:${fav.id}`)}`] });
    render(<RouterProvider router={r} />);
    await screen.findByTestId('interest-flow', {}, { timeout: 20_000 });
    expect(useAppLayer.getState().brokerDots).toEqual([]);
    fireEvent.click(screen.getByTestId('flow-card-2-toggle'));
    await screen.findByTestId('agents-body', {}, { timeout: 20_000 });
    await waitFor(() => expect(useAppLayer.getState().brokerDots.length).toBeGreaterThan(0), { timeout: 10_000 });
    expect(useAppLayer.getState().brokerDots.length).toBeLessThanOrEqual(AGENTS_PAGE);
    for (const d of useAppLayer.getState().brokerDots) expect(Object.keys(d).sort()).toEqual(['id', 'lat', 'lon']);
    fireEvent.click(screen.getByTestId('flow-card-2-toggle'));
    await waitFor(() => expect(useAppLayer.getState().brokerDots).toEqual([]));
  });
});
