/**
 * P11 화면(실제 public/data): S12 보증금 ≥ 추정 시세 묶음·열 선택 저장, S13 진입 3종·고정 단지·지도 링크 속성,
 * B-5 라우트 URL에 사용자 입력 없음, C-3 데이터 로드 실패·404·기준일. fetch는 같은 출처 /data/ 파일만.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider, createBrowserRouter, createMemoryRouter } from 'react-router-dom';
import { legacyRoutes as routes } from '../src/router';
import { resetAllDataCaches } from '../src/data/resetData';
import {
  ANALYSIS_STORAGE_KEY,
  emptySections,
  pickSections,
  useAnalysisStore,
  type AnalysisSections,
} from '../src/store/analysis';
import { SCREENS } from '../src/screens';
import { DEPOSIT_GE_NOTES } from '../src/lib/depositNotes';
import { DATA_ERROR_TEXT, RETRY_LABEL } from '../src/components/DataError';

// P13: jsdom에는 WebGL이 없어 지도(MapLibre)는 가짜로 바꾼다(지도 그리기는 미리보기 스크린샷으로 확인)
vi.mock('../src/features/map/map/MapView', () => ({
  default: () => <div data-testid="map-mock" />,
}));

const DATA = path.resolve(__dirname, '../public/data');
const files: Record<string, string> = {
  '/data/rules.json': fs.readFileSync(path.join(DATA, 'rules.json'), 'utf8'),
  '/data/rates.json': fs.readFileSync(path.join(DATA, 'rates.json'), 'utf8'),
};
for (const k of ['mortgage', 'credit', 'deposit', 'savings'])
  files[`/data/products/${k}.json`] = fs.readFileSync(
    path.join(DATA, 'products', `${k}.json`),
    'utf8',
  );
for (const k of [
  'rent-compare',
  'complexes',
  'index',
  'estimates',
  'gosi',
  'trades',
  'officetels-complexes',
  'officetel-estimates',
  'officetel-rent-compare',
  'rent-ranges',
])
  files[`/data/gangnam/${k}.json`] = fs.readFileSync(
    path.join(DATA, 'gangnam', `${k}.json`),
    'utf8',
  );

for (const k of [
  'layers/apartments.geojson',
  'base/bjd.geojson',
  'manifest.json',
  'notices.json',
  'projects.json',
  'feed.json',
])
  files[`/data/map/${k}`] = fs.readFileSync(path.join(DATA, 'map', ...k.split('/')), 'utf8');
files['/data/gangnam/officetels.json'] = fs.readFileSync(
  path.join(DATA, 'gangnam', 'officetels.json'),
  'utf8',
);

let requested: string[] = [];
let missing = new Set<string>();
beforeEach(() => {
  resetAllDataCaches();
  localStorage.clear();
  useAnalysisStore.setState({ ...emptySections(), recent: [], updatedAt: null });
  requested = [];
  missing = new Set();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      requested.push(String(url));
      const body = missing.has(String(url)) ? undefined : files[String(url)];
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

const memRouter = (at: string) => createMemoryRouter(routes, { initialEntries: [at] });
const renderAt = (at: string) => {
  const router = memRouter(at);
  render(<RouterProvider router={router} />);
  return router;
};
const setAll = (s: AnalysisSections) => useAnalysisStore.setState({ ...pickSections(s) });
const CASH = (man: number, p: Partial<AnalysisSections> = {}): AnalysisSections => ({
  ...emptySections(),
  funding: { cashMan: man, disposableAssetsMan: 0, loanChoice: 'none' },
  ...p,
});
const APGUJEONG = '1168011000';

describe('P11 S12', () => {
  it('오피스텔 전세: 보증금 ≥ 추정 시세 묶음은 접혀 있고, 펼치면 사실 문구 두 줄과 근거', async () => {
    setAll(
      CASH(50000, {
        listing: { assetTypes: ['officetel'], use: 'jeonse' },
        regions: { officetelBand: 'O1', matchesOnly: false },
      }),
    );
    renderAt('/analyze/regions');
    const b = await screen.findByTestId('deposit-ge-bundle', {}, { timeout: 8000 });
    expect(b).not.toHaveAttribute('open');
    expect(within(b).getByText(/받을 보증금이 추정 시세 이상인 곳 \d+곳/)).toBeInTheDocument();
    fireEvent.click(within(b).getByText(/받을 보증금이 추정 시세 이상인 곳/));
    const notes = within(b)
      .getAllByTestId('deposit-ge-note')
      .map((n) => n.textContent);
    expect(notes).toEqual([...DEPOSIT_GE_NOTES]);
    const rows = within(b).getAllByTestId('deposit-ge-row');
    expect(rows.length).toBeGreaterThan(0);
    expect(within(rows[0]!).getByTestId('deposit-ge-evidence')).toHaveTextContent(
      /매매 사례 \d+건/,
    );
    // 묶음 단지는 동 행의 조건 맞는 단지 목록에 없다
    const name = rows[0]!.querySelector('span')!.textContent!;
    const tableRows = within(screen.getByTestId('regions-table')).getAllByTestId('region-row');
    for (const tr of tableRows) fireEvent.click(within(tr).getAllByRole('button')[0]!);
    for (const l of screen.queryAllByTestId('dong-complexes'))
      expect(within(l).queryByText(name, { exact: true })).toBeNull();
  });

  it('열 선택: 늘 보이는 열은 끌 수 없고, 고른 열은 store(localStorage)에 저장·복원', async () => {
    setAll(CASH(350000));
    renderAt('/analyze/regions');
    const picker = await screen.findByTestId('column-picker', {}, { timeout: 8000 });
    const table = screen.getByTestId('regions-table');
    expect(table.querySelector('th[data-col="conv_rate"]')).toBeNull();
    const dong = picker.querySelector('[data-col="dong"] input') as HTMLInputElement;
    expect(dong).toBeDisabled();
    expect(dong).toBeChecked();
    fireEvent.click(picker.querySelector('[data-col="conv_rate"] input')!);
    await waitFor(() => expect(table.querySelector('th[data-col="conv_rate"]')).not.toBeNull());
    expect(useAnalysisStore.getState().regions.columns).toContain('conv_rate');
    const saved = JSON.parse(localStorage.getItem(ANALYSIS_STORAGE_KEY)!);
    expect(saved.state.regions.columns).toContain('conv_rate');
    // 첫 열 고정·숫자 열 오른쪽 정렬
    expect(table.querySelector('th[data-col="dong"]')!.className).toContain('sticky');
    expect(table.querySelector('th[data-col="median_price"]')!.className).toContain('text-right');
    // 복원: 새로 그려도 같은 열
    cleanup();
    renderAt('/analyze/regions');
    const t2 = await screen.findByTestId('regions-table', {}, { timeout: 8000 });
    expect(t2.querySelector('th[data-col="conv_rate"]')).not.toBeNull();
  });

  it('S13 진입 ①: 동 행 "지도에서 보기"는 S13으로 가서 그 동을 고른 상태', async () => {
    setAll({ ...CASH(350000), regions: { matchesOnly: false } });
    const router = renderAt('/analyze/regions');
    const t = await screen.findByTestId('regions-table', {}, { timeout: 8000 });
    const row = within(t)
      .getAllByTestId('region-row')
      .find((r) => r.getAttribute('data-bjd') === APGUJEONG)!;
    fireEvent.click(within(row).getByRole('button', { name: '압구정동' }));
    // 데스크톱 표와 모바일 카드가 같은 펼침을 그린다
    fireEvent.click((await screen.findAllByTestId('map-button'))[0]!);
    await waitFor(() => expect(router.state.location.pathname).toBe('/analyze/map'));
    // P13: 단지 고르기 없이 바로 그 동. URL에는 bjd만
    expect(router.state.location.search).toBe(`?bjd=${APGUJEONG}`);
    expect(useAnalysisStore.getState().map.bjd).toBe(APGUJEONG);
    expect(
      await screen.findByTestId('dong-summary-panel', {}, { timeout: 8000 }),
    ).toHaveTextContent('압구정동');
  });

  it('S13 진입 ②: S12 다음 버튼은 "다음 · 동네 지도"', async () => {
    setAll(CASH(350000));
    renderAt('/analyze/regions');
    const next = await screen.findByTestId('next-link', {}, { timeout: 8000 });
    expect(next).toHaveTextContent('다음 · 동네 지도');
    expect(next).toHaveAttribute('href', '/analyze/map');
  });
});

describe('P11 S13', () => {
  it('진입 ③ 사이드바 5단계는 앱 안 S13 링크(외부 링크 아님)', async () => {
    renderAt('/analyze/conditions');
    const nav = await screen.findByRole('navigation', { name: '투자 흐름' });
    const a = within(nav).getByRole('link', { name: /5 동네 지도/ });
    expect(a).toHaveAttribute('href', '/analyze/map');
    expect(a).not.toHaveAttribute('target');
  });
});

// ── B-5 라우트 URL에 사용자 입력이 나오지 않는다 ─────────────────────

/** store 입력 필드 목록(값을 일부러 눈에 띄게 채운다). 새 입력 필드를 만들면 여기에 넣는다 */
const SENTINEL: AnalysisSections = {
  conditions: {
    sizeMode: 'size',
    sizeBand: '30',
    regions: ['11680'],
    preferences: ['station_near'],
  },
  listing: { assetTypes: ['apartment', 'officetel'], use: 'jeonse' },
  preferences: {
    education: [
      { key: 'elementary', threshold: 400 },
      { key: 'academy', threshold: 200 },
    ],
    stationM: 700,
  },
  funding: {
    cashMan: 987654,
    disposableAssetsMan: 876543,
    returningDepositMan: 765432,
    loanChoice: 'use',
    loanTypes: ['mortgage', 'credit'],
  },
  loanCommon: {
    annualIncomeMan: 654321,
    creditScoreBand: '800-899',
    existingMortgageMan: 543219,
    existingCreditLimitMan: 432198,
    existingOtherMan: 321987,
    monthlyOverrideOn: true,
    monthlyPaymentMan: 219876,
  },
  credit: { job: 'employee_general', tenure: 'gte1y' },
  mortgage: {
    priceMan: 198765,
    region: 'regulated',
    homes: 'none_or_disposal',
    youthUnder34: true,
    unitFloor: 37,
    selectedComplex: { complexId: 'aptseq:11680-384', name: '한양7', band: '30' },
  },
  selectedProducts: { creditTier: 1, mortgageTier: 1, includeOverdraft: true },
  opportunity: {
    holdYears: 17,
    benchmark: { kind: 'deposit', source: 'manual' },
    manualRatePct: 3.777,
    jeonseDepositMan: 187654,
    wolseDepositMan: 176543,
    wolseRentMan: 1654,
    holdingTaxMan: 1543,
    otherCostMan: 1432,
    priceBasis: 'max',
  },
  assumptions: { mortgageRatePct: 4.321, mortgageTermMonths: 333 },
  regions: { band: '30', columns: ['conv_rate'] },
  map: { bjd: APGUJEONG },
};
/** URL에 나와도 되는 키(장소·화면·지도를 가리키는 값). P13 S13: bjd와 지도 값 sel·c·z·layers·base */
const URL_KEY_EXCEPTIONS = ['bjd', 'sel', 'c', 'z', 'layers', 'base'];
const INPUT_VALUES = [
  '987654',
  '876543',
  '765432',
  '654321',
  '543219',
  '432198',
  '321987',
  '219876',
  '198765',
  '187654',
  '176543',
  '1654',
  '1543',
  '1432',
  '3.777',
  '4.321',
  '333',
];

describe('P11 B-5 사용자 입력이 URL로 나가지 않는다', () => {
  it('입력 필드 목록이 store 섹션과 맞다(새 섹션이 생기면 실패)', () => {
    expect(Object.keys(SENTINEL).sort()).toEqual(Object.keys(emptySections()).sort());
  });

  it('S01~S17을 거치는 동안 window.location.href·화면 안 링크에 입력값이 없다(P14: S14 즐겨찾기 정리·S15~S17 준비 중 포함)', async () => {
    setAll(SENTINEL);
    window.history.replaceState(null, '', '/analyze/conditions');
    const router = createBrowserRouter(routes);
    render(<RouterProvider router={router} />);
    const seen: string[] = [];
    for (const s of SCREENS) {
      await act(async () => {
        await router.navigate(s.path);
      });
      await screen.findByRole('heading', { level: 1 }, { timeout: 8000 });
      await act(async () => {
        await new Promise((r) => setTimeout(r, 30));
      });
      seen.push(window.location.href);
      const hrefs = [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')!);
      // 앱 안 링크(같은 출처)만 본다. 고시 원문 링크(공개 기관 주소)는 데이터 파일의 고정 값이다. P13: 외부 대시보드 링크 없음
      expect(hrefs.some((h) => h.includes('propedia-prototype.vercel.app'))).toBe(false);
      const own = hrefs.filter((h) => h.startsWith('/'));
      for (const h of [window.location.href, ...own]) {
        const u = new URL(h, 'http://localhost');
        const keys = [...u.searchParams.keys()];
        for (const k of keys) expect(URL_KEY_EXCEPTIONS).toContain(k);
        for (const v of INPUT_VALUES) expect(decodeURIComponent(h)).not.toContain(v);
      }
      expect(window.location.hash).toBe('');
    }
    expect(seen).toHaveLength(17);
    expect(seen[12]).toBe(`http://localhost:3000/analyze/map?bjd=${APGUJEONG}`);
    // A01 D268: S14~S17은 `/pro` 아래
    expect(seen[13]).toBe('http://localhost:3000/pro/analyze/favorites');
    router.dispose();
  });

  it('앱 코드에 postMessage·window.opener·sendBeacon·WebSocket·XMLHttpRequest·document.cookie가 없다', () => {
    const walk = (d: string): string[] =>
      fs
        .readdirSync(d, { withFileTypes: true })
        .flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
    // /dev 화면은 운영 빌드에 없다(C-1). 개발 서버에서만 /data/dev/를 읽는다
    const src = walk(path.resolve(__dirname, '../src')).filter(
      (f) => /\.(ts|tsx)$/.test(f) && !/\.test\./.test(f) && !/[\\/]pages[\\/]dev[\\/]/.test(f),
    );
    const bad =
      /postMessage|window\.opener|sendBeacon|new WebSocket|XMLHttpRequest|document\.cookie/;
    expect(src.filter((f) => bad.test(fs.readFileSync(f, 'utf8')))).toEqual([]);
    const fetches = src.filter((f) => /\bfetch\(/.test(fs.readFileSync(f, 'utf8')));
    // P13: 지도 화면은 api/map.ts getJson 한 곳(같은 출처 /data/map/·개발 서버 /api/map-config)
    expect(
      fetches
        .map((f) => path.relative(path.resolve(__dirname, '../src'), f).replaceAll('\\', '/'))
        .sort(),
    ).toEqual(['app/complex/MiniMap.tsx', 'app/v2/ImportV2.tsx', 'app/v2/list/ListMap.tsx', 'app/v2/list/ListV2.tsx', 'app/v2/list/PlanList.tsx', 'app/v2/list/PubTab.tsx', 'app/v2/list/PurposeBox.tsx', 'app/v2/list/TradeTab.tsx', 'app/v2/list/ZoningBody.tsx', 'app/v2/list/estLoad.ts', 'app/v2/list/futureSources.ts', 'app/v2/list/gosiCard.ts', 'app/v2/list/map3d.ts', 'app/v2/list/mapExtras.ts', 'app/v2/list/planData.ts','data/loadJson.ts', 'data/loadRules.ts', 'features/map/api/map.ts', 'features/map/areas/loader.ts', 'features/map/future/loader.ts', 'features/map/future/massing.ts', 'features/map/map/wmsProbe.ts', 'features/map/three/loader.ts']);
    // DS14-A 실거래가 탭: 같은 출처 /data/gangnam/complex-origin-ids.json·/data/map/apartments/<id>.json만(바깥 주소 없음)
    expect(fs.readFileSync(path.resolve(__dirname, '../src/app/v2/list/TradeTab.tsx'), 'utf8')).not.toMatch(/fetch\(\s*['"`]https?:/);
    // DS14-B 공시가격 탭: 같은 출처 /data/gangnam/complex-pubprice-trend.json만(땅 공시지가는 기존 landPriceLoader)
    expect(fs.readFileSync(path.resolve(__dirname, '../src/app/v2/list/PubTab.tsx'), 'utf8')).not.toMatch(/fetch\(\s*['"`]https?:/);
    // DS14-C 추정가: 같은 출처 /data/gangnam/complex-estimate.json·complex-estimate-card.json만
    const estLoad = fs.readFileSync(path.resolve(__dirname, '../src/app/v2/list/estLoad.ts'), 'utf8');
    expect(estLoad).not.toMatch(/https?:/);
    expect(estLoad).toMatch(/'\/data\/gangnam\/complex-estimate\.json'/);
    // A07-2 상세 미니 지도: 같은 출처 /api/map-config(기존 배경 지도 키 — 지도 화면과 같은 주소) 한 번뿐, 바깥 주소 없음
    const mini = fs.readFileSync(path.resolve(__dirname, '../src/app/complex/MiniMap.tsx'), 'utf8');
    expect(mini).not.toMatch(/fetch\(\s*['"`]https?:/);
    expect(mini).toMatch(/const MINI_MAP_CONFIG_URL = '\/api\/map-config'/);
    // DS4 새 리스트 지도: 같은 출처 /api/map-config + (DS5-1 D458) 켤 때만 같은 출처 정적 점 파일 둘(역·학교 — 원 없음)
    const listMap = fs.readFileSync(path.resolve(__dirname, '../src/app/v2/list/ListMap.tsx'), 'utf8');
    expect(listMap).not.toMatch(/fetch\(\s*['"`]https?:/);
    expect(listMap).not.toMatch(/https?:\/\//);
    expect(listMap).toMatch(/const MAP_CONFIG_URL = '\/api\/map-config'/);
    expect(listMap).toContain("url: '/data/map/layers/stations.geojson'");
    // DS5-1 D459 구역 보기: 같은 출처 /api/parcel-at(땅 번호 하나만)
    const zoning = fs.readFileSync(path.resolve(__dirname, '../src/app/v2/list/ZoningBody.tsx'), 'utf8');
    expect(zoning).not.toMatch(/https?:\/\//);
    expect(zoning).toMatch(/const PARCEL_AT_URL = '\/api\/parcel-at'/);
    const listV2 = fs.readFileSync(path.resolve(__dirname, '../src/app/v2/list/ListV2.tsx'), 'utf8');
    expect(listV2).not.toMatch(/fetch\(\s*['"`]https?:/);
    expect(listV2).toMatch(/const PERSONA_RULES_URL = '\/data\/persona-rules\.json'/);
    // DS10 S6(D534) 지도 고시 구역 카드: 카드를 열 때 같은 출처 정적 파일 둘(고시 쉬운 말·원문 쪽 목록)만
    const gosiCard = fs.readFileSync(path.resolve(__dirname, '../src/app/v2/list/gosiCard.ts'), 'utf8');
    expect(gosiCard).not.toMatch(/fetch\(\s*['"`]https?:/);
    expect(gosiCard).toContain("'/data/gangnam/gosi-plain.json'");
    // DS10 S7(D535) 3D: 3D를 켤 때만 같은 출처 동 경계 파일 하나(건물 파일은 /pro 3D 로더 — features/map/three/loader)
    const map3d = fs.readFileSync(path.resolve(__dirname, '../src/app/v2/list/map3d.ts'), 'utf8');
    expect(map3d).not.toMatch(/https?:\/\//);
    expect(map3d).toContain("const BJD_URL = '/data/map/base/bjd.geojson'");
    // DS10 S8(D536) 조감도·배치도 찾기: 같은 출처 정적 파일 둘(미래 사업·계획 모형 목록)
    const futureSrc = fs.readFileSync(path.resolve(__dirname, '../src/app/v2/list/futureSources.ts'), 'utf8');
    expect(futureSrc).not.toMatch(/fetch\(\s*['"`]https?:/);
    expect(futureSrc).toContain("FUTURE_PROJECTS_URL = '/data/gangnam/future-projects.json'");
    expect(futureSrc).toContain("MASSING_INDEX_URL = '/data/massing/index.json'");
    // DS10 S9(D537) 나에게 중요한 것: 같은 출처 정적 파일 둘(목적별 규칙·고시)
    const purposeBox = fs.readFileSync(path.resolve(__dirname, '../src/app/v2/list/PurposeBox.tsx'), 'utf8');
    expect(purposeBox).not.toMatch(/fetch\(\s*['"`]https?:/);
    expect(purposeBox).toContain("PERSONA_URL = '/data/persona-rules.json'");
    expect(purposeBox).toContain("GOSI_URL = '/data/gangnam/gosi.json'");
    // DS10 S11(D541) 가져오기 "연결 확인": 누를 때만 같은 출처 /api/health 하나(서버가 답하는지만 — 조건 값 없음)
    const importV2 = fs.readFileSync(path.resolve(__dirname, '../src/app/v2/ImportV2.tsx'), 'utf8');
    expect(importV2).not.toMatch(/fetch\(\s*['"`]https?:/);
    expect(importV2).toContain("const HEALTH_URL = '/api/health'");
    // P60 계획 모형도 같은 출처 정적 파일(/data/massing/)만 받는다
    expect(fs.readFileSync(path.resolve(__dirname, '../src/features/map/future/massing.ts'), 'utf8')).not.toMatch(/https?:\/\//);
    // P51R D157 WMS 시험 그림도 같은 출처 /api/wms 한 장뿐(브이월드 주소 없음)
    expect(fs.readFileSync(path.resolve(__dirname, '../src/features/map/map/wmsProbe.ts'), 'utf8')).not.toMatch(/https?:\/\//);
    // P50 D-6: 단지 영역 파일도 같은 출처 정적 파일(/data/gangnam/complex-footprints·complex-parcels)만 받는다
    expect(fs.readFileSync(path.resolve(__dirname, '../src/features/map/areas/loader.ts'), 'utf8')).not.toMatch(/https?:\/\//);
    // P35 D-1: 3D 건물 불러오기도 같은 출처 정적 파일(/data/gangnam/buildings/)만 받는다(주소는 data/buildingFiles.ts 한 곳)
    const loader = fs.readFileSync(path.resolve(__dirname, '../src/features/map/three/loader.ts'), 'utf8');
    expect(loader).not.toMatch(/https?:\/\//);
    // P37 B-1: 미래 사업 불러오기도 같은 출처 정적 파일(/data/gangnam/future-*)만(주소는 future/ids.ts 한 곳)
    expect(fs.readFileSync(path.resolve(__dirname, '../src/features/map/future/loader.ts'), 'utf8')).not.toMatch(/https?:\/\//);
    const futureIds = fs.readFileSync(path.resolve(__dirname, '../src/features/map/future/ids.ts'), 'utf8');
    expect(futureIds).not.toMatch(/https?:\/\//);
    expect([...futureIds.matchAll(/'(\/data\/[^']+)'/g)].map((m) => m[1]).every((u) => u!.startsWith('/data/gangnam/'))).toBe(true);
    expect(fs.readFileSync(path.resolve(__dirname, '../src/data/buildingFiles.ts'), 'utf8')).toMatch(/BUILDINGS_BASE_URL = '\/data\/gangnam\/buildings'/);
  });

  it('index.html referrer 기본값은 same-origin(다른 사이트로 보내지 않음)', () => {
    const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');
    expect(html).toMatch(/<meta name="referrer" content="same-origin"/);
  });
});

// ── C-3 ─────────────────────────────────────────────────────────

describe('P11 C-3 오류·빈 데이터 화면', () => {
  it('데이터 파일을 못 읽으면 공통 오류 화면과 "다시 시도"', async () => {
    missing.add('/data/gangnam/estimates.json');
    setAll(CASH(350000));
    renderAt('/analyze/regions');
    const e = await screen.findByTestId('data-error', {}, { timeout: 8000 });
    expect(e).toHaveTextContent(DATA_ERROR_TEXT);
    expect(within(e).getByRole('button', { name: RETRY_LABEL })).toBeInTheDocument();
  });

  it('없는 경로는 404, "처음으로" 버튼', async () => {
    renderAt('/nope/here');
    expect(await screen.findByText('페이지를 찾을 수 없어요')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '처음으로' })).toHaveAttribute(
      'href',
      '/analyze/conditions',
    );
  });

  it('사이드바 아래 데이터 기준일(추정 시세·금리·고시)', async () => {
    renderAt('/analyze/conditions');
    const d = await screen.findByTestId('data-dates');
    await waitFor(() => expect(d).toHaveTextContent('추정 시세 2026-10'));
    expect(d).toHaveTextContent('금리 2026-09');
    expect(d).toHaveTextContent('계획·사업 고시');
    expect(requested.every((u) => u.startsWith('/data/'))).toBe(true);
  });
});
