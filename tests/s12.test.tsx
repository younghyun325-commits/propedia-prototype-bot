/**
 * P8 C S12 화면(실제 public/data): S09 미완료 안내, 표·정렬 기준 표시, 빈 상태, 행 펼침(사업 카드·지도 버튼 준비 중),
 * 단지 → Ctrl K 요약(s12 모드), 외부 요청 없음. fetch는 같은 출처 /data/ 파일만 돌려준다.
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
import {
  emptySections,
  pickSections,
  useAnalysisStore,
  type AnalysisSections,
} from '../src/store/analysis';
import { EXAMPLE_SECTIONS } from '../src/store/example';
import { useSearchDialog } from '../src/store/searchDialog';
import {
  FUNDING_FIRST_S12,
  NO_MATCH_TEXT,
  S12_DISCLAIMER,
} from '../src/pages/analyze/S12RegionsPage';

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
for (const k of ['rent-compare', 'complexes', 'index', 'estimates', 'gosi', 'trades'])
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
  useSearchDialog.setState({ open: false, mode: 'browse', complexId: null, band: null });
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
const setAll = (s: AnalysisSections) => useAnalysisStore.setState({ ...pickSections(s) });
const tableRows = () => within(screen.getByTestId('regions-table')).queryAllByTestId('region-row');

/** 대출 없이 현금 35억(최대 매입가 = 자기자본) */
const CASH_35 = (): AnalysisSections => ({
  ...emptySections(),
  funding: { cashMan: 350000, disposableAssetsMan: 0, loanChoice: 'none' },
});

describe('S12 지역 목록', () => {
  it('S09 미완료: 안내와 S09 링크, 표는 조건 필터 없이 14개 동', async () => {
    renderAt('/analyze/regions');
    expect(await screen.findByTestId('s12-funding-first', {}, { timeout: 5000 })).toHaveTextContent(
      FUNDING_FIRST_S12,
    );
    await waitFor(() => expect(tableRows()).toHaveLength(14));
    expect(screen.getByTestId('s12-max-price')).toHaveTextContent('자금 계획 전');
    // P29: 고지 글의 사전 용어(실거래 등)가 쉬운 설명(<Term>)으로 나뉘어 글 전체로 본다
    expect(screen.getByTestId('s12-disclaimer').textContent).toContain(S12_DISCLAIMER);
    expect(requested.every((u) => u.startsWith('/data/'))).toBe(true);
  });

  it('최대 매입가 35억: 정렬 기준 이름을 늘 보이고, 필요 상승률·3년 변동률(과거 기록) 열이 있다', async () => {
    // P11 A-4 3년 변동률은 기본 숨김 열이라 열 선택으로 켠다
    setAll({ ...CASH_35(), regions: { columns: ['jeonse_ratio', 'required_g', 'change_3y'] } });
    renderAt('/analyze/regions');
    await waitFor(() => expect(screen.getByTestId('s12-max-price')).toHaveTextContent('35억 원'));
    expect(screen.getByTestId('sort-label')).toHaveTextContent(
      '가격·교육 조건 맞음(추정 중심) 순으로 정렬 · 높은 순',
    );
    expect(screen.getByTestId('regions-table')).toHaveTextContent('과거 기록');
    expect(tableRows().length).toBeGreaterThan(0);
    // 정렬 기준을 바꾸면 이름도 바뀐다
    fireEvent.change(screen.getByTestId('sort-key'), { target: { value: 'median_price' } });
    expect(screen.getByTestId('sort-label')).toHaveTextContent('추정 시세 중앙값 순으로 정렬');
    expect(screen.queryByTestId('s12-empty')).toBeNull();
    const g = within(screen.getByTestId('regions-table')).getAllByTestId('required-g');
    // P11 A-4 단위(연 %)는 열 머리로 옮기고 셀에는 숫자만
    expect(g.some((c) => /^\d+\.\d{2}/.test(c.textContent ?? ''))).toBe(true);
  });

  it('빈 상태: 최대 매입가가 낮으면 문구, 추정 시세 낮은 5곳과 차액, 평형대 칩', async () => {
    setAll({ ...emptySections(), funding: { cashMan: 10000, loanChoice: 'none' } });
    renderAt('/analyze/regions');
    expect(await screen.findByTestId('s12-empty', {}, { timeout: 5000 })).toHaveTextContent(
      NO_MATCH_TEXT,
    );
    expect(screen.getByTestId('empty-sort-label')).toHaveTextContent('추정 시세 낮은 순');
    const items = within(screen.getByTestId('lowest-complexes')).getAllByRole('listitem');
    expect(items).toHaveLength(5);
    expect(items[0]!.textContent).toMatch(/최대 매입가보다 .+ 많아요/);
    expect(within(screen.getByTestId('s12-empty')).getByText('20평대')).toBeInTheDocument();
  });

  it('압구정동 펼침: 사업 카드(단계·기준일), 항목 근거, 지도 버튼(P11: S13으로 이동)', async () => {
    setAll({ ...CASH_35(), regions: { matchesOnly: false } });
    renderAt('/analyze/regions');
    await waitFor(() => expect(tableRows().length).toBe(14));
    const row = tableRows().find((r) => r.getAttribute('data-bjd') === '1168011000')!;
    fireEvent.click(within(row).getByRole('button', { name: '압구정동' }));
    const detail = await screen.findAllByTestId('row-detail');
    const d = detail[0]!;
    expect(within(d).getAllByTestId('gosi-project')[0]).toHaveTextContent('정비계획 입안·주민공람');
    expect(within(d).getAllByTestId('gosi-item').length).toBeGreaterThan(0);
    expect(within(d).getByTestId('map-button')).toBeEnabled();
    expect(within(d).getByTestId('map-button')).toHaveTextContent('압구정동 단지 고르기');
  });

  it('단지를 누르면 요약(s12 모드)이 열리고 "이 단지로 자금 계획 다시 보기"가 있다', async () => {
    setAll(CASH_35());
    renderAt('/analyze/regions');
    await waitFor(() => expect(tableRows().length).toBeGreaterThan(0));
    fireEvent.click(within(tableRows()[0]!).getAllByRole('button')[0]!);
    const list = (await screen.findAllByTestId('dong-complexes'))[0]!;
    fireEvent.click(within(list).getAllByRole('button')[0]!);
    expect(await screen.findByTestId('complex-summary')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '이 단지로 자금 계획 다시 보기' }),
    ).toBeInTheDocument();
  });

  it('P9 전세 모드(보유 자산 10억): 필요한 내 돈 열·문구 묶음·정렬 필요한 내 돈 적은 순, P12 조건 칩 없음', async () => {
    setAll({
      ...emptySections(),
      funding: { cashMan: 100000, disposableAssetsMan: 0, loanChoice: 'none' },
      listing: { assetTypes: ['apartment'], use: 'jeonse' },
      opportunity: { jeonseDepositMan: 50000 },
    });
    renderAt('/analyze/regions');
    await waitFor(() => expect(screen.getByTestId('s12-max-price')).toHaveTextContent('10억 원'));
    expect(screen.getByTestId('s12-mode')).toHaveTextContent('매수 후 전세 놓기');
    expect(screen.getByTestId('funds-head')).toBeInTheDocument();
    expect(screen.getByTestId('deposit-notes')).toHaveTextContent(
      '보증금은 돌려줘야 하는 돈이에요',
    );
    expect(screen.getByTestId('sort-label')).toHaveTextContent(
      '필요한 내 돈(중심값 기준) 순으로 정렬 · 적은 순',
    );
    expect(screen.getByTestId('coverage-line')).toHaveTextContent('공시가격이 확정되면 늘어나요');
    expect(screen.getByTestId('s12-no-open-deadline')).toHaveTextContent(
      '지금 의견을 낼 수 있는 공람·공고는 없어요',
    );
    // P12 A-4 유형·모드 칩이 없고, 읽기 전용 조건 줄과 "조건 바꾸기"(S01로)만 있다
    expect(screen.queryByTestId('mode-chips')).toBeNull();
    expect(screen.queryByTestId('asset-chips')).toBeNull();
    expect(screen.getByTestId('s12-condition-line')).toHaveTextContent(
      '아파트 · 매수 후 전세 놓기 · 30평대 · 보유 자산 10억 원',
    );
    fireEvent.click(screen.getByTestId('change-conditions'));
    await screen.findByRole('heading', { name: '어떤 매물을 찾고 계세요?' });
    expect(useAnalysisStore.getState().nav.returnTo).toBe('S12');
    fireEvent.click(screen.getByTestId('return-button'));
    await waitFor(() => expect(screen.getByTestId('s12-condition-line')).toBeInTheDocument());
    expect(useAnalysisStore.getState().nav.returnTo).toBeUndefined();
  });

  it('P9 A-4 대출 없음·실거주(35억): 동마다 필요 상승률이 같아 안내 줄, 열 머리 설명', async () => {
    setAll({ ...CASH_35(), listing: { assetTypes: ['apartment'], use: 'live' } });
    renderAt('/analyze/regions');
    expect(await screen.findByTestId('required-g-flat', {}, { timeout: 5000 })).toHaveTextContent(
      '지금 조건(대출 없음·실거주)에서는',
    );
    expect(screen.getByTestId('required-g-head')).toHaveTextContent('활용 방식과 대출에 따라');
  });

  it('예시 입력(4.5%): 최대 매입가 2억 3,700만', async () => {
    setAll({ ...EXAMPLE_SECTIONS, assumptions: { mortgageRatePct: 4.5 } });
    renderAt('/analyze/regions');
    await waitFor(
      () => expect(screen.getByTestId('s12-max-price')).toHaveTextContent('2억 3,700만 원'),
      { timeout: 5000 },
    );
  });
});
