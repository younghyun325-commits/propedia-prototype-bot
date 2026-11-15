/**
 * P11 화면(실제 public/data): S12 보증금 ≥ 추정 시세 묶음·열 선택 저장, S13 진입 3종·고정 단지·지도 링크 속성,
 * B-5 라우트 URL에 사용자 입력 없음, C-3 데이터 로드 실패·404·기준일. fetch는 같은 출처 /data/ 파일만.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider, createBrowserRouter, createMemoryRouter } from 'react-router-dom';
import { routes } from '../src/router';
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
import { S13_NOT_SENT, S13_PINNED_TITLE, S13_SENT } from '../src/lib/s13Model';
import { DATA_ERROR_TEXT, RETRY_LABEL } from '../src/components/DataError';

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
    expect(useAnalysisStore.getState().regions.mapBjd).toBe(APGUJEONG);
    expect(await screen.findByTestId('s13-dong', {}, { timeout: 8000 })).toHaveTextContent(
      '압구정동 단지',
    );
    // 검색어·입력값이 URL에 붙지 않는다
    expect(router.state.location.search).toBe('');
  });

  it('S13 진입 ②: S12 다음 버튼은 "다음 · 지도 대시보드 연결"', async () => {
    setAll(CASH(350000));
    renderAt('/analyze/regions');
    const next = await screen.findByTestId('next-link', {}, { timeout: 8000 });
    expect(next).toHaveTextContent('다음 · 지도 대시보드 연결');
    expect(next).toHaveAttribute('href', '/analyze/map');
  });
});

describe('P11 S13', () => {
  it('진입 ③ 사이드바 5단계는 앱 안 S13 링크(외부 링크 아님)', async () => {
    renderAt('/analyze/conditions');
    const nav = await screen.findByRole('navigation', { name: '투자 흐름' });
    const a = within(nav).getByRole('link', { name: /5 지도 대시보드/ });
    expect(a).toHaveAttribute('href', '/analyze/map');
    expect(a).not.toHaveAttribute('target');
  });

  it('기본: 설명·넘기는 정보 상자·동 칩 14개, 동 고르기 전 목록 없음, 다시 시도 안내', async () => {
    renderAt('/analyze/map');
    expect(await screen.findByTestId('s13-sent-box', {}, { timeout: 8000 })).toHaveTextContent(
      S13_SENT,
    );
    expect(screen.getByTestId('s13-sent-box')).toHaveTextContent(S13_NOT_SENT);
    const chips = await screen.findByTestId('s13-dong-chips', {}, { timeout: 8000 });
    expect(within(chips).getAllByRole('button')).toHaveLength(14);
    expect(screen.queryByTestId('s13-table')).toBeNull();
    expect(screen.getByTestId('s13-retry')).toHaveTextContent('대시보드가 열리지 않으면');
    // S13은 마지막 화면: 다음 버튼 없음, 진행 바 끝
    expect(screen.queryByTestId('next-link')).toBeNull();
    const pb = screen.getByRole('progressbar');
    expect(pb.getAttribute('aria-valuenow')).toBe(pb.getAttribute('aria-valuemax'));
  });

  it('동을 고르면 단지 표, 조건 맞음 칩, 링크는 새 탭·noopener noreferrer·no-referrer·쿼리 키 q 하나', async () => {
    setAll({ ...CASH(1000000), regions: { mapBjd: APGUJEONG } });
    renderAt('/analyze/map');
    const table = await screen.findByTestId('s13-table', {}, { timeout: 8000 });
    expect(within(table).getAllByTestId('match-chip').length).toBeGreaterThan(0);
    // 조건 맞음이 위에
    const rows = within(table).getAllByTestId('s13-row');
    const firstNo = rows.findIndex((r) => !r.hasAttribute('data-match'));
    expect(rows.slice(firstNo).some((r) => r.hasAttribute('data-match'))).toBe(false);
    const links = within(table).getAllByTestId('map-link');
    expect(links.length).toBeGreaterThan(5);
    for (const a of links) {
      expect(a).toHaveAttribute('target', '_blank');
      const rel = a.getAttribute('rel')!.split(/\s+/);
      expect(rel).toContain('noopener');
      expect(rel).toContain('noreferrer');
      expect(a.getAttribute('referrerpolicy')).toBe('no-referrer');
      const u = new URL(a.getAttribute('href')!);
      expect(u.origin + u.pathname).toBe('https://propedia-prototype.vercel.app/lookup.html');
      expect([...u.searchParams.keys()]).toEqual(['q']);
      expect(u.searchParams.get('q')).toMatch(/^서울특별시 강남구 압구정동 (산 )?\d+(-\d+)?$/);
    }
    expect(within(table).getByText(/압구정동 528/)).toBeInTheDocument();
    // 동 칩을 바꾸면 store에 저장
    fireEvent.click(
      within(screen.getByTestId('s13-dong-chips')).getByRole('button', { name: '일원동' }),
    );
    expect(useAnalysisStore.getState().regions.mapBjd).toBe('1168011400');
  });

  it('S06에서 고른 단지는 맨 위 "자금 계획에서 고른 단지"로 고정', async () => {
    setAll({
      ...CASH(350000),
      mortgage: {
        selectedComplex: { complexId: 'aptseq:11680-384', name: '한양7', band: '30' },
      },
    });
    renderAt('/analyze/map');
    const pin = await screen.findByTestId('s13-pinned', {}, { timeout: 8000 });
    expect(pin).toHaveTextContent(S13_PINNED_TITLE);
    expect(pin).toHaveTextContent('한양7');
    expect(within(pin).getByTestId('map-link').getAttribute('href')).toBe(
      `https://propedia-prototype.vercel.app/lookup.html?q=${encodeURIComponent('서울특별시 강남구 압구정동 528')}`,
    );
  });
});

// ── B-5 라우트 URL에 사용자 입력이 나오지 않는다 ─────────────────────

/** store 입력 필드 목록(값을 일부러 눈에 띄게 채운다). 새 입력 필드를 만들면 여기에 넣는다 */
const SENTINEL: AnalysisSections = {
  conditions: {
    sizeMode: 'size',
    sizeBand: '30',
    regions: ['11680'],
    preferences: ['station_10min'],
  },
  listing: { assetTypes: ['apartment', 'officetel'], use: 'jeonse' },
  preferences: { education: ['elementary', 'academy'] },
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
    rateSource: 'manual',
    manualRatePct: 3.777,
    jeonseDepositMan: 187654,
    wolseDepositMan: 176543,
    wolseRentMan: 1654,
    holdingTaxMan: 1543,
    otherCostMan: 1432,
    priceBasis: 'max',
  },
  assumptions: { mortgageRatePct: 4.321, mortgageTermMonths: 333 },
  regions: { band: '30', mapBjd: APGUJEONG, columns: ['conv_rate'] },
};
/** URL에 나와도 되는 키(장소·화면을 가리키는 값). 지금은 쿼리를 쓰지 않는다 */
const URL_KEY_EXCEPTIONS = ['bjd_code', 'complex_id', 'officetel_id', 'area_band', 'screen'];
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

  it('S01~S13을 거치는 동안 window.location.href·화면 안 링크에 입력값이 없다', async () => {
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
      // 앱 안 링크(같은 출처)와 대시보드 링크만 본다. 고시 원문 링크(공개 기관 주소)는 데이터 파일의 고정 값이다
      const own = hrefs.filter(
        (h) => h.startsWith('/') || h.includes('propedia-prototype.vercel.app'),
      );
      for (const h of [window.location.href, ...own]) {
        const u = new URL(h, 'http://localhost');
        const isDashboard = u.pathname === '/lookup.html';
        const keys = [...u.searchParams.keys()];
        if (isDashboard) expect(keys).toEqual(['q']);
        else for (const k of keys) expect(URL_KEY_EXCEPTIONS).toContain(k);
        for (const v of INPUT_VALUES) expect(decodeURIComponent(h)).not.toContain(v);
      }
      expect(window.location.hash).toBe('');
    }
    expect(seen).toHaveLength(13);
    expect(seen.at(-1)).toBe('http://localhost:3000/analyze/map');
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
    expect(fetches.map((f) => path.basename(f)).sort()).toEqual(['loadJson.ts', 'loadRules.ts']);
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
