/**
 * P10 S12 화면(실제 public/data): 아파트 전세 모드 전세가율 보정 표시·필요한 내 돈 범위·전세 3년 변동률 열·고시 '자료 없음'·coverage 문구,
 * 오피스텔 모드 고지·대출 없음 문구·면적 칩, 함께 보기 유형 열·소계. fetch는 같은 출처 /data/ 파일만.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { legacyRoutes as routes } from '../src/router';
import { resetRulesCache } from '../src/data/loadRules';
import { resetRatesCache } from '../src/data/loadRates';
import { resetProductsCache } from '../src/data/loadProducts';
import { resetGangnamCache } from '../src/data/loadGangnam';
import {
  emptySections,
  pickSections,
  useAnalysisStore,
  type AnalysisSections,
} from '../src/store/analysis';
import {
  OFFICETEL_NOTE_GRADE,
  OFFICETEL_NOTE_RULES,
  OFFICETEL_NO_LOAN_NOTE,
} from '../src/lib/officetelNotes';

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

const renderS12 = () =>
  render(
    <RouterProvider
      router={createMemoryRouter(routes, { initialEntries: ['/analyze/regions'] })}
    />,
  );
const setAll = (s: AnalysisSections) => useAnalysisStore.setState({ ...pickSections(s) });
/** 대출 없이 현금 10억 */
const CASH = (man: number, p: Partial<AnalysisSections> = {}): AnalysisSections => ({
  ...emptySections(),
  funding: { cashMan: man, disposableAssetsMan: 0, loanChoice: 'none' },
  ...p,
});

describe('P10 S12', () => {
  it('아파트 전세 모드: 전세가율 보정 표시, 필요한 내 돈 범위, 전세 3년 변동률 열, 고시 자료 없음·coverage', async () => {
    setAll(
      CASH(100000, {
        listing: { assetTypes: ['apartment'], use: 'jeonse' },
        // P11 A-4 전세 3년 변동률은 기본 숨김 열
        regions: { columns: ['median_price', 'jeonse_ratio', 'required_g', 'jeonse_change_3y'] },
      }),
    );
    renderS12();
    const table = await screen.findByTestId('regions-table', {}, { timeout: 8000 });
    expect(within(table).getAllByTestId('jeonse-basis').length).toBeGreaterThan(0);
    expect(within(table).getAllByTestId('jeonse-basis')[0]).toHaveTextContent('면적 보정');
    expect(within(table).getAllByTestId('jeonse-basis-detail')[0]).toHaveTextContent(
      '추정 대상 면적',
    );
    expect(within(table).getAllByTestId('funds-needed')[0]!.textContent).toMatch(
      /\(\d+\.\d~\d+\.\d억\)/,
    );
    expect(screen.getByTestId('jeonse-change-head')).toHaveTextContent('전세 3년 변동률');
    expect(screen.getByTestId('required-g-head')).toHaveTextContent(
      '조건을 만족한 단지들의 중앙 시세 기준',
    );
    expect(screen.getByTestId('gosi-head-note')).toHaveTextContent(
      '14개 동 중 3개 동에 항목이 붙어 있어요',
    );
    expect(within(table).getAllByTestId('gosi-no-data').length).toBeGreaterThan(0);
    expect(screen.getByTestId('s12-disclaimer')).toHaveTextContent(
      "'해당 사항이 없다'는 뜻이 아니에요",
    );
    expect(requested.every((u) => u.startsWith('/data/'))).toBe(true);
  });

  it('오피스텔 모드: 고지·대출 없음 문구, 면적 구간 칩, 등급 최고 B 설명', async () => {
    setAll(CASH(50000, { listing: { assetTypes: ['officetel'], use: 'jeonse' } }));
    renderS12();
    const notes = await screen.findByTestId('officetel-notes', {}, { timeout: 8000 });
    expect(notes).toHaveTextContent(OFFICETEL_NOTE_RULES);
    expect(notes).toHaveTextContent(OFFICETEL_NOTE_GRADE);
    expect(notes).toHaveTextContent(OFFICETEL_NO_LOAN_NOTE);
    expect(notes).toHaveTextContent('검증 기간 오차 중앙값은');
    expect(screen.getByTestId('officetel-band-chips')).toHaveTextContent('전용 25~40㎡');
    expect(screen.queryByTestId('band-chips')).toBeNull();
    expect(screen.getByTestId('grade-cap-head')).toHaveTextContent('최고 B');
    expect(screen.getByTestId('s12-max-price')).toHaveTextContent('5억');
  });

  it('아파트·오피스텔(P12 S01에서 둘 다): 유형 열이 첫 열, 유형별 소계, 합친 값 없음', async () => {
    setAll(
      CASH(50000, {
        listing: { assetTypes: ['apartment', 'officetel'], use: 'live' },
        regions: { matchesOnly: false },
      }),
    );
    renderS12();
    const table = await screen.findByTestId('combined-table', {}, { timeout: 8000 });
    expect(within(table).getAllByRole('columnheader')[0]).toHaveTextContent('유형');
    const rows = within(table).getAllByTestId('combined-row');
    expect(rows.length).toBeLessThanOrEqual(200);
    expect(new Set(rows.map((r) => r.getAttribute('data-type')))).toEqual(
      new Set(['apartment', 'officetel']),
    );
    const sub = screen.getByTestId('combined-subtotals');
    expect(sub).toHaveTextContent('아파트');
    expect(sub).toHaveTextContent('오피스텔');
    expect(sub).toHaveTextContent('두 유형을 더한 값은 만들지 않아요');
    // P12 A-4 유형 필터·유형 칩이 없다(유형은 S01에서만). 조건 줄 이름은 "아파트·오피스텔"
    expect(screen.queryByTestId('combined-type')).toBeNull();
    expect(screen.queryByTestId('asset-chips')).toBeNull();
    expect(screen.getByTestId('s12-condition-line')).toHaveTextContent(
      /^아파트·오피스텔 · 매수 후 실거주/,
    );
    expect(screen.getByTestId('s12-conditions')).not.toHaveTextContent('함께 보기');
    // 동을 고르면 그 동 전월세 범위를 유형별로 보여 준다
    fireEvent.change(screen.getByTestId('combined-bjd'), { target: { value: '1168010600' } });
    const ranges = await screen.findByTestId('dong-rent-ranges');
    expect(within(ranges).getByTestId('rent-range-apartment')).toBeInTheDocument();
    expect(within(ranges).getByTestId('rent-range-officetel')).toBeInTheDocument();
  });
});
