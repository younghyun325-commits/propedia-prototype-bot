/**
 * P44 D 단지 카드 '평형 정보'(대시보드 인스펙터): 자리("왜 이 색이에요?" 바로 아래)·기본 접힘, 접힌 요약 3가지(자료 파일을 받기 전에도),
 * 펼치면 거래 줄 7 + 더 보기, '내 평형대'는 조건 평형대 줄에만(조건 없음이면 없음), K-apt 네 줄·안내·합 불일치·값 0 안내, 공급면적 줄,
 * 빈 안내, 불러오기 실패 → 다시 시도, 오피스텔·사업 카드에는 섹션 없음, 글자 예산 area-info 120자·inspector 160자.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, RouterProvider, createMemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import fs from 'node:fs';
import { buildRoutes } from '../src/router';
import { failing, installFetch, overrideBody } from './helpers/smokeHarness';
import { resetAllDataCaches } from '../src/data/resetData';
import { resetComplexAreasCache } from '../src/data/loadComplexAreas';
import { applyPresetState, presetById, type PresetId } from '../src/dev/presets';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { useUiPrefs } from '../src/store/uiPrefs';
import { setCondition } from '../src/lib/conditionProfileStore';
import Inspector from '../src/features/map/inspector/Inspector';
import { DashModeContext } from '../src/lib/dashMode';
import { DashAppCard } from '../src/pages/analyze/S13MapPage';
import { useAnalysisStore } from '../src/store/analysis';
import { myAreaBands } from '../src/lib/areaInfoCopy';
import { listingAssetTypes } from '../src/store/sections';
import { AREA_INFO_COPY } from '../src/lib/areaInfoCopy';
import { TEXT_BUDGET_AREA_MAX } from '../src/config/textBudget';
import { measureTextBudget, netChars } from '../scripts/review/text-budget';

vi.mock('../src/features/map/map/MapView', () => ({ default: () => <div data-testid="map-mock" /> }));

const URL_AREAS = '/data/gangnam/complex-areas.json';
const EUNMA = 'kapt:A13583507';
const LEVENTUS = 'kapt:A10019854';
const RTMS = 'aptseq:11680-1';
const AREAS = JSON.parse(fs.readFileSync('public/data/gangnam/complex-areas.json', 'utf8'));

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

async function openCard(id: string, preset: PresetId = 'baseline', noBand = false) {
  const st = presetById(preset).build();
  // noBand: 평형대를 넣지 않은 상태(조건 프로필 평형대 칸 = 기본값)
  applyPresetState({ ...st, favorites: [], ...(noBand ? { sections: { ...st.sections, regions: {} } } : {}) });
  const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: [`/?sel=${encodeURIComponent(`cx:${id}`)}`] });
  render(<RouterProvider router={r} />);
  await waitFor(() => expect(document.querySelector('[data-testid="app-card-body"]')).not.toBeNull(), { timeout: 20_000 });
  return document.querySelector('[data-testid="app-card-body"]') as HTMLElement;
}
const section = () => screen.getByTestId('dash-sec-area');
async function expand() {
  fireEvent.click(screen.getByTestId('dash-sec-area-head'));
  return screen.findByTestId('area-info-body', {}, { timeout: 15_000 });
}

describe('P44 D-1 자리·접힌 머리', () => {
  it('은마: "왜 이 색이에요?" 바로 아래, 기본 접힘, 요약 = 매매된 평형대(자료 파일을 받지 않고)', async () => {
    const card = await openCard(EUNMA);
    const secs = [...within(card).getByTestId('dash-card-sections').children].map((e) => e.getAttribute('data-testid'));
    expect(secs.indexOf('dash-sec-area')).toBe(secs.indexOf('dash-sec-fit') + 1);
    expect(section().dataset.open).toBe('0');
    expect(screen.getByTestId('dash-sec-area-summary').textContent).toBe('매매된 평형대 20평대·30평대');
    expect(within(section()).getByText(AREA_INFO_COPY.title)).toBeTruthy();
    expect(screen.queryByTestId('area-info-body')).toBeNull();
  });

  it('래미안 레벤투스(K-apt, 매매 0건): 요약 "최근 3년 매매 없음"', async () => {
    await openCard(LEVENTUS);
    expect(screen.getByTestId('dash-sec-area-summary').textContent).toBe('최근 3년 매매 없음');
  });

  it('매매 없는 실거래만 단지: 요약 없음(머리만)', async () => {
    const cx = JSON.parse(fs.readFileSync('public/data/gangnam/complexes.json', 'utf8')).complexes as { complex_id: string; source: string; area_bands: string[]; lat: number | null; bjd_code: string }[];
    const one = cx.find((c) => c.source === 'rtms_only' && c.area_bands.length === 0 && c.lat !== null)!;
    await openCard(one.complex_id);
    expect(screen.queryByTestId('dash-sec-area-summary')).toBeNull();
    expect(section()).toBeTruthy();
  });
});

describe('P44 D-2 펼친 내용', () => {
  it('은마: 거래 줄·K-apt 네 줄·안내·공급면적·기준 문장, 내 평형대는 조건 평형대 줄에만', async () => {
    await openCard(EUNMA);
    const body = await expand();
    const st = useAnalysisStore.getState();
    const mine = new Set<string>(myAreaBands(st.conditionProfile?.fields['regions.band'], listingAssetTypes(st)));
    const rows = within(body).getAllByTestId('area-row');
    expect(rows.map((r) => r.querySelector('[data-role="name"]')!.textContent)).toEqual(['전용 76.79㎡', '전용 84.43㎡']);
    expect(rows[0]!.textContent).toContain('20평대');
    expect(rows[0]!.textContent).toContain('매매 108 · 전월세 1,544');
    expect(rows[0]!.textContent).toContain('마지막 2026.10');
    for (const r of rows) expect(!!within(r).queryByTestId('area-my-band')).toBe(mine.has(r.dataset.band!));
    expect(within(body).queryByTestId('area-info-more')).toBeNull();
    expect(within(body).getByTestId('area-info-trade-source').textContent).toBe('국토교통부 실거래가 · 2023.12~2026.11 · 해제 거래 제외');
    // P44R D104: 은마는 K-apt 칸이 거래 면적과 맞지 않아(mismatch) 네 줄이 기본으로 접힘 → [자료 그대로 보기]
    expect(within(body).queryByTestId('area-kapt-le60')).toBeNull();
    fireEvent.click(within(body).getByTestId('area-kapt-show-raw'));
    expect(within(body).getByTestId('area-kapt-le60').textContent).toContain('60㎡ 이하');
    expect(within(body).getByTestId('area-kapt-le135').textContent).toContain('4,400세대');
    expect(within(body).getByTestId('area-kapt-gt135').textContent).toContain('0세대');
    expect(body.textContent).toContain(AREA_INFO_COPY.kaptRawNote);
    expect(within(body).queryByTestId('area-kapt-mismatch')).toBeNull();
    expect(within(body).getByTestId('area-info-kapt-source').textContent).toBe('공동주택 기본 정보 · 받은 날 2026.11.14');
    expect(within(body).getByTestId('area-info-supply').textContent).toBe('공급면적은 건축물대장 자료가 들어오면 보여 드려요.');
    expect(within(body).getByTestId('area-info-basis').textContent).toContain('평형대는 전용면적 기준이에요.');
  });

  it('실거래만 단지 13줄: 처음 7줄 + 더 보기 → 13줄, K-apt 칸 없음', async () => {
    await openCard(RTMS);
    const body = await expand();
    expect(within(body).getAllByTestId('area-row')).toHaveLength(7);
    const more = within(body).getByTestId('area-info-more');
    expect(more.textContent).toBe('더 보기 (6)');
    fireEvent.click(more);
    expect(within(body).getAllByTestId('area-row')).toHaveLength(13); // 고정 의도: build:areas 결과 회귀 값 — HARDCODED_COUNTS.md §6
    expect(within(body).queryByTestId('area-info-kapt')).toBeNull();
  });

  it('내 평형대: 조건 없음(기본값)이면 없음, 조건 평형대(사람이 고름) 줄에만 글자 표시, 색·별 없음', async () => {
    await openCard(RTMS, 'baseline', true);
    const body = await expand();
    fireEvent.click(within(body).getByTestId('area-info-more'));
    // 사람·AI가 채우지 않은 칸(기본값·답에서 정함)
    expect(['user', 'said', 'llm']).not.toContain(useAnalysisStore.getState().conditionProfile?.fields['regions.band']?.source);
    expect(within(body).queryAllByTestId('area-my-band')).toHaveLength(0);
    act(() => {
      setCondition('regions.band', ['20'], 'user');
    });
    const rows = within(body).getAllByTestId('area-row');
    for (const r of rows) {
      const mine = r.dataset.band === '20';
      expect(r.dataset.my).toBe(mine ? '1' : '0');
      expect(!!within(r).queryByTestId('area-my-band')).toBe(mine);
    }
    expect(within(body).getAllByTestId('area-my-band')[0]!.textContent).toBe('내 평형대');
    expect(body.innerHTML).not.toMatch(/★|☆|#[0-9a-f]{6}/i);
  });

  it('래미안 레벤투스(거래 0): "최근 3년 거래된 면적이 없어요." + K-apt 네 줄, 글자 예산 120자 이하', async () => {
    await openCard(LEVENTUS);
    const body = await expand();
    expect(within(body).getByTestId('area-info-no-trades').textContent).toBe(AREA_INFO_COPY.noTrades);
    expect(within(body).queryByTestId('area-info-trades')).toBeNull();
    expect(within(body).getByTestId('area-kapt-le85').textContent).toContain('172세대');
    expect(within(body).getByTestId('area-kapt-le135').textContent).toContain('136세대');
    const m = measureTextBudget(document).find((x) => x.area === 'area-info')!;
    expect(netChars(m)).toBeLessThanOrEqual(TEXT_BUDGET_AREA_MAX['area-info']!);
  });

  it('합 불일치·네 칸 모두 0 안내(자료 그대로)', async () => {
    const mod = structuredClone(AREAS);
    mod.complexes[EUNMA].kapt = { le60: 0, le85: 0, le135: 0, gt135: 0, households: 4424, sum_mismatch: true, check: 'empty' };
    overrideBody.set(URL_AREAS, JSON.stringify(mod));
    await openCard(EUNMA);
    const body = await expand();
    expect(within(body).getByTestId('area-kapt-mismatch').textContent).toBe(AREA_INFO_COPY.kaptMismatch);
    // P44R D104 empty: 0세대 네 줄 없이 한 줄
    expect(within(body).getByTestId('area-kapt-empty').textContent).toBe(AREA_INFO_COPY.kaptEmpty);
    expect(within(body).queryByTestId('area-kapt-le60')).toBeNull();
  });

  it('파일에 없는 단지: 빈 안내', async () => {
    const mod = structuredClone(AREAS);
    delete mod.complexes[EUNMA];
    overrideBody.set(URL_AREAS, JSON.stringify(mod));
    await openCard(EUNMA);
    const body = await expand();
    expect(within(body).getByTestId('area-info-empty').textContent).toBe('이 단지는 최근 3년 거래와 세대 구성 자료가 없어요.');
  });

  it('불러오기 실패 → "평형 자료를 불러오지 못했어요." + 다시 시도', async () => {
    failing.set(URL_AREAS, '404');
    await openCard(EUNMA);
    fireEvent.click(screen.getByTestId('dash-sec-area-head'));
    const err = await screen.findByTestId('area-info-error', {}, { timeout: 15_000 });
    expect(err.textContent).toContain('평형 자료를 불러오지 못했어요.');
    failing.delete(URL_AREAS);
    fireEvent.click(within(err).getByTestId('area-info-retry'));
    expect(await screen.findByTestId('area-info-body', {}, { timeout: 15_000 })).toBeTruthy();
  });
});

describe('P44 D 섹션이 없는 카드', () => {
  it('오피스텔 단지 카드에는 평형 정보가 없다(같은 카드 부품, 아파트면 있음)', () => {
    const base = { complexId: 'OF-1168010100-be6c4d25', name: '강남역 쉐르빌', bjd: '1168010100', lon: 127.03, lat: 37.5, coord: 'gis_building' as const, originId: null, status: 'gray' as const };
    const common = { row: undefined, gosi: null, mode: 'live' as never, band: '30', edu: undefined, eduFile: null, households: null, dongName: null };
    const r = render(
      <MemoryRouter>
        <DashAppCard {...common} p={{ ...base, assetType: 'officetel' }} />
      </MemoryRouter>,
    );
    expect(r.queryByTestId('dash-sec-area')).toBeNull();
    r.unmount();
    render(
      <MemoryRouter>
        <DashAppCard {...common} p={{ ...base, complexId: EUNMA, assetType: 'apartment' }} areaHead={{ bands: ['20', '30'], kapt: true }} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId('dash-sec-area')).toBeTruthy();
  });
  it('사업 카드에는 평형 정보가 없다', async () => {
    useMapStore.setState({ selected: { kind: 'project', id: '2' } });
    render(
      <MemoryRouter>
        <QueryClientProvider client={new QueryClient()}>
          <DashModeContext.Provider value={true}>
            <Inspector style={{}} />
          </DashModeContext.Provider>
        </QueryClientProvider>
      </MemoryRouter>,
    );
    await waitFor(() => expect(document.querySelector('[data-testid="dash-project-card"]')).not.toBeNull(), { timeout: 15_000 });
    expect(screen.queryByTestId('dash-sec-area')).toBeNull();
  });
  it('AreaInfoSection은 DashAppCard 한 곳에서만 쓴다(필지·사업·레거시 카드에 없음)', () => {
    const files = ['src/pages/analyze/S13MapPage.tsx', 'src/features/map/inspector/Inspector.tsx', 'src/features/map/inspector/ParcelView.tsx'];
    const uses = files.filter((f) => fs.existsSync(f) && fs.readFileSync(f, 'utf8').includes('<AreaInfoSection'));
    expect(uses).toEqual(['src/pages/analyze/S13MapPage.tsx']);
    expect(fs.readFileSync('src/pages/analyze/S13MapPage.tsx', 'utf8').match(/<AreaInfoSection/g)).toHaveLength(1);
  });
});

describe('P44 D-3 글자 예산', () => {
  // P49 D140: 단지 카드 인스펙터는 inspector-complex(200자)
  it('펼친 area-info ≤ 120자, 접힌 단지 카드 인스펙터 ≤ 200자', async () => {
    await openCard(EUNMA);
    await new Promise((res) => setTimeout(res, 50));
    const closed = measureTextBudget(document).find((m) => m.area === 'inspector-complex')!;
    expect(netChars(closed)).toBeLessThanOrEqual(TEXT_BUDGET_AREA_MAX['inspector-complex']!);
    await expand();
    const open = measureTextBudget(document).find((m) => m.area === 'area-info')!;
    expect(netChars(open)).toBeLessThanOrEqual(TEXT_BUDGET_AREA_MAX['area-info']!);
  });
});
