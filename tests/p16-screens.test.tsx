/**
 * P16 화면: S10 비교 기준 탭(예금·주가지수), S11 비교 기준별 표·민감도·반영 안 됨, S09 g 열 머리·조건 안내, S12 열 머리.
 * fetch는 같은 출처의 /data/ 파일만 돌려준다(외부 요청 없음).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { legacyRoutes as routes } from '../src/router';
import { resetRulesCache } from '../src/data/loadRules';
import { resetRatesCache } from '../src/data/loadRates';
import { resetProductsCache } from '../src/data/loadProducts';
import { resetGangnamCache } from '../src/data/loadGangnam';
import { indicesLoader } from '../src/data/loadIndices';
import {
  emptySections,
  pickSections,
  useAnalysisStore,
  type AnalysisSections,
} from '../src/store/analysis';
import { EXAMPLE_SECTIONS } from '../src/store/example';
import { INDEX_NOTES } from '../src/lib/benchmark';
import { forbiddenIn } from '../src/lib/wording';

const DATA = path.resolve(__dirname, '../public/data');
const read = (p: string) => fs.readFileSync(path.join(DATA, p), 'utf8');
const files: Record<string, string> = {
  '/data/rules.json': read('rules.json'),
  '/data/rates.json': read('rates.json'),
  '/data/indices.json': read('indices.json'),
};
for (const k of ['mortgage', 'credit'])
  files[`/data/products/${k}.json`] = read(`products/${k}.json`);
for (const k of ['rent-compare', 'complexes', 'index', 'estimates', 'gosi', 'trades'])
  files[`/data/gangnam/${k}.json`] = read(`gangnam/${k}.json`);

let requested: string[] = [];
beforeEach(() => {
  resetRulesCache();
  resetRatesCache();
  resetProductsCache();
  resetGangnamCache();
  indicesLoader.reset();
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
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [url] })} />);
}
const setAll = (s: AnalysisSections) => useAnalysisStore.setState({ ...pickSections(s) });
const T = { timeout: 5000 };
// 시나리오 ①(P2, 4.5%·4억)
const P2: AnalysisSections = { ...EXAMPLE_SECTIONS, assumptions: { mortgageRatePct: 4.5 } };
const KOSPI5 = { kind: 'index' as const, series: 'kospi' as const, years: 5 as const };

describe('S10 비교 기준', () => {
  it('예금 탭이 기본, 주가지수 탭으로 바꾸면 KOSPI 5년·S&P500 비활성·고지 문구·기간 범위', async () => {
    setAll(P2);
    renderAt('/analyze/opportunity');
    const card = await screen.findByTestId('rate-card', {}, T);
    expect(within(card).getByText('비교 기준')).toBeInTheDocument();
    expect(within(card).getByTestId('deposit-tab')).toBeInTheDocument();
    fireEvent.click(within(card).getByRole('radio', { name: '주가지수' }));
    expect(useAnalysisStore.getState().opportunity.benchmark).toEqual(KOSPI5);
    const tab = await within(card).findByTestId('index-tab', {}, T);
    await waitFor(() =>
      expect(within(tab).getByRole('radio', { name: /^KOSPI/ })).not.toBeDisabled(),
    );
    const kospi = within(tab).getByRole('radio', { name: /^KOSPI/ });
    expect(kospi.textContent).toMatch(/5년 연평균 [+−]\d+\.\d{2}% · 최대 하락 −\d+%/);
    for (const name of [/^S&P500\(원화 환산\)/, /^S&P500\(달러 기준\)/]) {
      const r = within(tab).getByRole('radio', { name });
      expect(r).toBeDisabled();
      expect(r.textContent).toContain('자료 출처 확인 중');
    }
    const notes = within(tab).getByTestId('index-notes').textContent!;
    expect(notes).toContain(INDEX_NOTES.past);
    expect(notes).toContain(INDEX_NOTES.priceIndex);
    expect(within(tab).getByTestId('index-source').textContent).toMatch(/기준월 2026\.09/);
    expect(within(tab).getByTestId('rolling-range').textContent).toMatch(
      /^지난 \d+년 동안 5년 연평균은 최저/,
    );
    // 기간 바꾸기
    fireEvent.click(within(tab).getByRole('radio', { name: /^10년/ }));
    expect(useAnalysisStore.getState().opportunity.benchmark).toEqual({ ...KOSPI5, years: 10 });
    // 예금 탭으로 돌아가면 마지막 예금 선택지
    fireEvent.click(within(card).getByRole('radio', { name: '예금' }));
    expect(useAnalysisStore.getState().opportunity.benchmark).toEqual({
      kind: 'deposit',
      source: 'ecos',
    });
    expect(forbiddenIn(card.textContent ?? '')).toEqual([]);
    expect(requested.every((u) => u.startsWith('/data/'))).toBe(true);
  });
});

describe('S11 비교 기준별 표·민감도', () => {
  it('KOSPI 5년 기준: 핵심 문장, 표 8행(P17 중앙값 행 포함, 강조 kospi_5), 고지, 민감도 축, 반영 안 됨', async () => {
    setAll({ ...P2, opportunity: { benchmark: KOSPI5 } });
    renderAt('/analyze/required-return');
    const core = await screen.findByTestId('core-sentence', {}, T);
    expect(core.textContent).toMatch(
      /KOSPI 5년 연평균\([+−]\d+\.\d{2}%\)으로 계속 오른 경우와 같아져요$/,
    );
    expect(screen.getByTestId('core-index-notes').textContent).toContain(INDEX_NOTES.past);
    const table = screen.getByTestId('benchmark-table');
    const rows = table.querySelectorAll('tbody tr');
    expect([...rows].map((r) => (r as HTMLElement).dataset.row)).toEqual([
      'deposit',
      'kospi_3',
      'kospi_5',
      'kospi_10',
      'kospi_median',
      'sp500_krw_3',
      'sp500_krw_5',
      'sp500_krw_10',
    ]);
    const cur = table.querySelectorAll('tr[data-current="true"]');
    expect(cur).toHaveLength(1);
    expect((cur[0] as HTMLElement).dataset.row).toBe('kospi_5');
    expect(table.querySelector('tr[data-row="sp500_krw_5"]')!.textContent).toContain(
      '자료 출처 확인 중',
    );
    expect(screen.getByTestId('benchmark-table-note').textContent).toBe(INDEX_NOTES.past);
    expect(screen.getByTestId('benchmark-usd-note').textContent).toContain(
      'S&P500(달러 기준)은 이 표에 넣지 않았어요',
    );
    expect(screen.getByTestId('sensitivity-axis').textContent).toBe('KOSPI 연평균(기간)');
    expect(screen.getByTestId('sensitivity-table').querySelectorAll('tbody tr')).toHaveLength(3);
    const ex = screen.getByTestId('excluded-list');
    for (const k of [
      'tax.stock.domestic_capital_gains',
      'tax.stock.dividend',
      'cost.stock.trading',
    ])
      expect(ex.querySelector(`[data-key="${k}"]`)).not.toBeNull();
    expect(forbiddenIn(document.body.textContent ?? '')).toEqual([]);
  });
  it('예금 기준: 예금 행 강조, 민감도는 금리 ±1%p, 주식 규칙 없음', async () => {
    setAll(P2);
    renderAt('/analyze/required-return');
    const table = await screen.findByTestId('benchmark-table', {}, T);
    await waitFor(() =>
      expect(table.querySelector('tr[data-row="kospi_5"]')!.textContent).toMatch(/\d+\.\d{2}/),
    );
    expect((table.querySelector('tr[data-current="true"]') as HTMLElement).dataset.row).toBe(
      'deposit',
    );
    expect(screen.getByTestId('core-sentence').textContent).toContain(
      '예금에 넣은 경우와 같아져요',
    );
    expect(screen.getByTestId('sensitivity-table').textContent).toContain('예금 금리(세전)');
    expect(
      screen.getByTestId('excluded-list').querySelector('[data-key="tax.stock.dividend"]'),
    ).toBeNull();
  });
});

describe('S09 도우미', () => {
  it('g 열 머리에 기준 이름(예금 → KOSPI 5년)', async () => {
    setAll(P2);
    renderAt('/analyze/funding/result');
    const sec = await screen.findByTestId('funding-mix', {}, T);
    expect((await within(sec).findByTestId('mix-g-basis', {}, T)).textContent).toBe('예금 기준');
    cleanup();
    setAll({ ...P2, opportunity: { benchmark: KOSPI5 } });
    renderAt('/analyze/funding/result');
    const sec2 = await screen.findByTestId('funding-mix', {}, T);
    await waitFor(() =>
      expect(within(sec2).getByTestId('mix-g-basis').textContent).toBe('KOSPI 5년 기준'),
    );
    expect(within(sec2).getByTestId('mix-growth-note').textContent).toContain(INDEX_NOTES.past);
  });
  it('조건 만족 행이 없으면 조건별 안내', async () => {
    setAll({
      ...P2,
      funding: {
        ...P2.funding,
        mix: { maxMonthlyPayment: 50, livingCostMonthly: 300, bufferMonths: 6 },
      },
    });
    renderAt('/analyze/funding/result');
    const note = await screen.findByTestId('mix-nearest', {}, T);
    expect(note.textContent).toContain('넣은 조건을 모두 만족하는 행이 없어요');
    expect(note.textContent).toContain(
      '비상금 1,800만 원 조건: 가장 가까운 행(대출 1억 5,600만 원)도 1억 4,200만 원 모자라요',
    );
    expect(note.textContent).toContain('월 상환 50만 원 조건: 대출 9천만 원 이하 행이 만족해요');
  });
});

describe('S12', () => {
  it('필요 상승률 열 머리에 기준 이름, 안내 문구는 "비교 기준 수익률과"', async () => {
    setAll({
      ...emptySections(),
      funding: { cashMan: 350000, disposableAssetsMan: 0, loanChoice: 'none' },
      listing: { assetTypes: ['apartment'], use: 'live' },
      opportunity: { benchmark: KOSPI5 },
    });
    renderAt('/analyze/regions');
    expect(await screen.findByTestId('required-g-flat', {}, T)).toHaveTextContent(
      '비교 기준 수익률과 같아져서',
    );
    expect(screen.getByTestId('required-g-basis').textContent).toBe('KOSPI 5년 기준');
  });
});
