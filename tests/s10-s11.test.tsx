/**
 * P7 S10·S11 화면: 진입 막기, 입력 검증·저장, 결과 카드 표시(실거주·월세·단지 선택), 외부 요청 없음.
 * fetch는 같은 출처의 /data/ 파일만 돌려주고 요청 URL을 기록한다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { legacyRoutes as routes } from '../src/router';
import { resetRulesCache } from '../src/data/loadRules';
import { resetRatesCache } from '../src/data/loadRates';
import { resetProductsCache } from '../src/data/loadProducts';
import { resetGangnamCache } from '../src/data/loadGangnam';
import {
  ANALYSIS_STORAGE_KEY,
  emptySections,
  pickSections,
  useAnalysisStore,
  type AnalysisSections,
} from '../src/store/analysis';
import { EXAMPLE_SECTIONS } from '../src/store/example';
import { missingFields } from '../src/store/validation';
import { FUNDING_FIRST_HINT, NOT_READY_HINT } from '../src/components/SummaryPanel';

const DATA = path.resolve(__dirname, '../public/data');
const files: Record<string, string> = {
  '/data/rules.json': fs.readFileSync(path.join(DATA, 'rules.json'), 'utf8'),
  '/data/rates.json': fs.readFileSync(path.join(DATA, 'rates.json'), 'utf8'),
};
for (const k of ['mortgage', 'credit'])
  files[`/data/products/${k}.json`] = fs.readFileSync(
    path.join(DATA, 'products', `${k}.json`),
    'utf8',
  );
for (const k of ['rent-compare', 'complexes', 'index'])
  files[`/data/gangnam/${k}.json`] = fs.readFileSync(
    path.join(DATA, 'gangnam', `${k}.json`),
    'utf8',
  );

let requested: string[] = [];

beforeEach(() => {
  resetRulesCache();
  resetRatesCache();
  resetProductsCache();
  resetGangnamCache();
  localStorage.clear();
  useAnalysisStore.setState({ ...emptySections(), recent: [], updatedAt: null });
  requested = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      requested.push(String(url));
      const body = files[String(url)];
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

function renderAt(url: string) {
  const router = createMemoryRouter(routes, { initialEntries: [url] });
  render(<RouterProvider router={router} />);
  return router;
}

function setAll(s: AnalysisSections) {
  useAnalysisStore.setState({ ...pickSections(s) });
}

const DOGOK = { complexId: 'kapt:A13527203', name: '도곡렉슬', band: '30' as const };

describe('S10 진입과 입력', () => {
  it('S09 계산 전이면 S10은 S09로 돌려보내는 안내, S09의 다음은 막힘', async () => {
    useAnalysisStore.getState().setSection('funding', { loanChoice: 'none', cashMan: 0 });
    renderAt('/analyze/opportunity');
    expect(await screen.findByTestId('funding-first', {}, { timeout: 4000 })).toBeInTheDocument();
    cleanup();
    renderAt('/analyze/funding/result');
    const hint = await screen.findByTestId('next-hint', {}, { timeout: 4000 });
    expect(hint.textContent).toBe(FUNDING_FIRST_HINT);
  });

  it('S09 계산이 끝나면 S10 카드가 보이고 다음 버튼이 열린다', async () => {
    setAll(EXAMPLE_SECTIONS);
    renderAt('/analyze/funding/result');
    await waitFor(() => expect(screen.getByTestId('next-link').tagName).toBe('A'), {
      timeout: 4000,
    });
    cleanup();
    renderAt('/analyze/opportunity');
    expect(await screen.findByTestId('rate-card', {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByTestId('after-tax').textContent).toMatch(/^세후 연 \d+\.\d{2}%/);
    expect(screen.getByTestId('price-card')).toBeInTheDocument();
  });

  it('입력 검증: 전세 보증금·월세 보증금·직접 입력 금리·보유기간 범위', () => {
    // P12 활용 방식은 listing.use(S01)에서 읽는다
    const s = (o: AnalysisSections['opportunity'], use?: 'live' | 'jeonse' | 'wolse') => ({
      ...emptySections(),
      ...(use ? { listing: { assetTypes: ['apartment' as const], use } } : {}),
      opportunity: o,
    });
    expect(missingFields('opportunity', s({}))).toEqual([]);
    expect(missingFields('opportunity', s({}, 'jeonse'))).toEqual(['받을 전세 보증금']);
    expect(missingFields('opportunity', s({ wolseRentMan: 100 }, 'wolse'))).toEqual([
      '월세 보증금',
    ]);
    expect(missingFields('opportunity', s({ wolseDepositMan: 5000 }, 'wolse'))).toEqual([]);
    expect(
      missingFields('opportunity', s({ benchmark: { kind: 'deposit', source: 'manual' } })),
    ).toEqual(['비교할 예금 금리']);
    expect(missingFields('opportunity', s({ holdYears: 31 }))).toEqual(['보유기간(1~30년)']);
    expect(missingFields('opportunity', s({ holdYears: 0 }))).toEqual(['보유기간(1~30년)']);
  });

  it('S10 입력은 store opportunity에 저장되고 localStorage에 남는다', () => {
    useAnalysisStore
      .getState()
      .setSection('opportunity', { holdYears: 10, wolseDepositMan: 30000 });
    const saved = JSON.parse(localStorage.getItem(ANALYSIS_STORAGE_KEY)!) as {
      state: AnalysisSections;
    };
    expect(saved.state.opportunity).toMatchObject({ holdYears: 10, wolseDepositMan: 30000 });
    // P12 A-1 활용 방식은 opportunity에 두지 않는다
    expect(saved.state.opportunity).not.toHaveProperty('use');
  });
});

describe('S11 결과', () => {
  it('실거주: 핵심 카드·민감도·반영 안 된 항목은 있고 월세 카드는 없다', async () => {
    setAll({ ...EXAMPLE_SECTIONS, listing: { assetTypes: ['apartment'], use: 'live' } });
    renderAt('/analyze/required-return');
    const core = await screen.findByTestId('core-sentence', {}, { timeout: 4000 });
    expect(core.textContent).toMatch(
      /^보유 5년 기준, 집값이 연 -?\d+\.\d{2}% 오르면 예금에 넣은 경우와 같아져요$/,
    );
    expect(screen.queryByTestId('rent-card')).toBeNull();
    expect(screen.getByTestId('sensitivity-table').querySelectorAll('td')).toHaveLength(9);
    expect(
      screen.getByTestId('sensitivity-table').querySelectorAll('td[data-current]'),
    ).toHaveLength(1);
    const excluded = screen.getByTestId('excluded-list').textContent!;
    expect(excluded).toMatch(/양도소득세/);
    expect(excluded).toMatch(/매도 중개보수/);
    expect(excluded).toMatch(/보유세/);
    // P8: S12가 열려 지역 보기 버튼은 링크, 다음 버튼은 막히지 않는다
    expect(screen.getByTestId('regions-button').getAttribute('href')).toBe('/analyze/regions');
    expect(screen.getByTestId('regions-button').textContent).not.toMatch(/준비 중/);
    expect(screen.queryByTestId('next-hint')?.textContent ?? '').not.toBe(NOT_READY_HINT);
  });

  it('월세 + 단지 미선택: 손익분기 월세는 있고 단지 비교 목록은 없다', async () => {
    setAll({
      ...EXAMPLE_SECTIONS,
      listing: { assetTypes: ['apartment'], use: 'wolse' },
      opportunity: { wolseDepositMan: 5000 },
    });
    renderAt('/analyze/required-return');
    expect(await screen.findByTestId('rent-card', {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByTestId('r-star').textContent).toMatch(/^보증금 5,000만 원 기준, 월 /);
    expect(screen.queryByTestId('rent-compare')).toBeNull();
    expect(screen.queryByTestId('history-card')).toBeNull();
  });

  it('월세 + 단지 선택: 최근 월세·환산 월세(전환율 범위)·법정동 과거 기록', async () => {
    setAll({
      ...EXAMPLE_SECTIONS,
      mortgage: { ...EXAMPLE_SECTIONS.mortgage, selectedComplex: DOGOK },
      listing: { assetTypes: ['apartment'], use: 'wolse' },
      opportunity: {
        wolseDepositMan: 20000,
        wolseRentMan: 300,
        priceBasis: 'entered',
      },
    });
    renderAt('/analyze/required-return');
    expect(await screen.findByTestId('rent-compare', {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByTestId('recent-wolse').querySelectorAll('li').length).toBeGreaterThan(0);
    expect(screen.getByTestId('conv-scope').textContent).toMatch(
      /전환율 연 \d+\.\d{2}%\((이 단지|같은 법정동)/,
    );
    expect(screen.getByTestId('g-at-rent').textContent).toMatch(/입력한 월세 300만 원에서는/);
    const dong = await screen.findByTestId('dong-change', {}, { timeout: 4000 });
    expect(dong.textContent).toMatch(/도곡동/);
    expect(screen.getByTestId('history-card').textContent).toMatch(
      /과거 3년 기록이며 앞으로의 변동을 뜻하지 않아요/,
    );
    // 입력은 밖으로 나가지 않는다: 같은 출처의 /data/ 파일만
    expect(requested.every((u) => u.startsWith('/data/'))).toBe(true);
  });
});

describe('P8 A-4 S11 부족액 가정 문구', () => {
  it('S06 시세 기준(부족액 있음)이면 금액과 S09 링크, S09 최대 시세 기준(부족액 0)이면 문구 없음', async () => {
    setAll({
      ...EXAMPLE_SECTIONS,
      assumptions: { mortgageRatePct: 4.5 },
      opportunity: { priceBasis: 'entered' },
    });
    renderAt('/analyze/required-return');
    const note = await screen.findByTestId('shortfall-note', {}, { timeout: 4000 });
    expect(note.textContent).toMatch(
      /부족한 1억 2,400만 원은 따로 마련한다고 가정했어요\(자기자본에 포함\)/,
    );
    expect(note.querySelector('a')!.getAttribute('href')).toBe('/analyze/funding/result');
    cleanup();
    setAll({
      ...EXAMPLE_SECTIONS,
      assumptions: { mortgageRatePct: 4.5 },
      opportunity: { priceBasis: 'max' },
    });
    renderAt('/analyze/required-return');
    await screen.findByTestId('core-sentence', {}, { timeout: 4000 });
    expect(screen.queryByTestId('shortfall-note')).toBeNull();
  });
});
