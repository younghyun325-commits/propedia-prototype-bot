/**
 * P15 화면: S09 자금 구성 도우미(그래프·표·행 선택·지우기·키보드·가격 출처 칩 3종·조건 만족),
 * S10·S11이 고른 대출을 씀, 조건이 바뀐 배너, S12 참고 줄, 사이드바는 지도 기준일 요약 파일만 읽음, 금지어.
 * fetch는 같은 출처의 /data/ 파일만 돌려준다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { legacyRoutes as routes } from '../src/router';
import { resetRulesCache } from '../src/data/loadRules';
import { resetRatesCache } from '../src/data/loadRates';
import { resetProductsCache } from '../src/data/loadProducts';
import { resetGangnamCache } from '../src/data/loadGangnam';
import { resetMapCache } from '../src/data/mapData';
import {
  emptySections,
  pickSections,
  useAnalysisStore,
  type AnalysisSections,
} from '../src/store/analysis';
import { EXAMPLE_SECTIONS } from '../src/store/example';
import { forbiddenInFundingMix } from '../src/lib/wording';
import { CHOSEN_STALE_TEXT } from '../src/lib/fundingMixModel';
import { PRICE_BASIS_NOTE } from '../src/pages/analyze/FundingMixSection';

const DATA = path.resolve(__dirname, '../public/data');
const files: Record<string, string> = {
  '/data/rules.json': fs.readFileSync(path.join(DATA, 'rules.json'), 'utf8'),
  '/data/rates.json': fs.readFileSync(path.join(DATA, 'rates.json'), 'utf8'),
  '/data/map/snapshot-summary.json': fs.readFileSync(
    path.join(DATA, 'map', 'snapshot-summary.json'),
    'utf8',
  ),
};
for (const k of ['mortgage', 'credit'])
  files[`/data/products/${k}.json`] = fs.readFileSync(
    path.join(DATA, 'products', `${k}.json`),
    'utf8',
  );
for (const k of ['rent-compare', 'complexes', 'index', 'gosi'])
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
  resetMapCache();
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
const T = { timeout: 5000 };
// 금리 4.5%로 고정(P2 기준 시나리오)
const P2: AnalysisSections = { ...EXAMPLE_SECTIONS, assumptions: { mortgageRatePct: 4.5 } };

describe('S09 자금 구성 도우미', () => {
  it('처음 방문은 펼침: 그래프(축·범례·요약)와 표, 가격 출처 칩 s06', async () => {
    setAll(P2);
    renderAt('/analyze/funding/result');
    const sec = await screen.findByTestId('funding-mix', {}, T);
    expect(sec.querySelector('details')!.open).toBe(true);
    expect(await within(sec).findByTestId('mix-chart', {}, T)).toBeInTheDocument();
    expect(within(sec).getByTestId('mix-axis-pay').textContent).toContain('만 원/월');
    expect(within(sec).getByTestId('mix-axis-growth').textContent).toContain('%/년');
    expect(within(sec).getByTestId('mix-axis-x').textContent).toContain('대출 합계');
    expect(within(sec).getByTestId('mix-legend').textContent).toContain('월 상환액');
    expect(within(sec).getByTestId('mix-legend').textContent).toContain('필요 연 상승률');
    expect(within(sec).getByTestId('mix-chart-summary').textContent).toMatch(/17개 행/);
    expect(within(sec).getByTestId('mix-price-basis').dataset.basis).toBe('s06');
    const rows = within(sec).getAllByTestId('mix-row');
    expect(rows).toHaveLength(17);
    expect(rows.at(-1)!.dataset.loan).toBe('15600');
    expect(rows[0]!.textContent).toContain('대출 없음');
    expect(rows.at(-1)!.textContent).toContain('최대 대출');
    expect(rows.at(-1)!.querySelector('[data-testid="mix-cash"]')!.textContent).toBe(
      '1억 2,400만 원 부족',
    );
    expect(within(sec).queryByTestId('mix-current-line')).toBeNull();
    expect(within(sec).getByTestId('mix-excluded').textContent).toContain('반영 안 됨');
    expect(forbiddenInFundingMix(sec.textContent ?? '')).toEqual([]);
  });

  it('행을 누르면 funding.chosen 저장·강조·세로선, 고른 것 지우기', async () => {
    setAll(P2);
    renderAt('/analyze/funding/result');
    const sec = await screen.findByTestId('funding-mix', {}, T);
    const row = (await within(sec).findAllByTestId('mix-row', {}, T)).find(
      (r) => r.dataset.loan === '8000',
    )!;
    fireEvent.click(row);
    const c = useAnalysisStore.getState().funding.chosen!;
    expect(c).toMatchObject({ mortgage: 8000, credit: 0, price: 40000, priceBasis: 's06' });
    expect(typeof c.chosenAt).toBe('string');
    await waitFor(() => expect(within(sec).getByTestId('mix-current-line')).toBeInTheDocument());
    const cur = within(sec)
      .getAllByTestId('mix-row')
      .find((r) => r.dataset.loan === '8000')!;
    expect(cur.dataset.current).toBe('true');
    expect(cur.textContent).toContain('지금 고른 대출');
    expect(within(sec).getByTestId('mix-to-s10')).toHaveTextContent('이 대출로 기회비용 보기');
    fireEvent.click(within(sec).getByTestId('mix-clear'));
    expect(useAnalysisStore.getState().funding.chosen).toBeNull();
  });

  it('키보드: 라디오에 초점을 두고 스페이스로 고른다', async () => {
    setAll(P2);
    renderAt('/analyze/funding/result');
    const sec = await screen.findByTestId('funding-mix', {}, T);
    const radios = await within(sec).findAllByRole('radio', {}, T);
    expect(radios.every((r) => (r as HTMLInputElement).name === 'funding-mix-row')).toBe(true);
    const user = userEvent.setup();
    radios[3]!.focus();
    await user.keyboard(' ');
    expect(useAnalysisStore.getState().funding.chosen).toMatchObject({ mortgage: 3000 });
  });

  it('조건(월 150만·생활비 300만 × 6개월): 만족 행에 "조건 만족"과 그래프 배경', async () => {
    setAll({
      ...P2,
      funding: {
        ...P2.funding,
        mix: { maxMonthlyPayment: 50, livingCostMonthly: 300, bufferMonths: 6 },
      },
    });
    renderAt('/analyze/funding/result');
    const sec = await screen.findByTestId('funding-mix', {}, T);
    await within(sec).findAllByTestId('mix-row', {}, T);
    // 보유 자산 1억 2,000만이라 모든 행이 부족 → 비상금 조건 만족 행 없음
    expect(within(sec).queryAllByTestId('mix-band')).toHaveLength(0);
    cleanup();
    setAll({
      ...P2,
      funding: {
        ...P2.funding,
        cashMan: 40000,
        mix: { maxMonthlyPayment: 50, livingCostMonthly: 300, bufferMonths: 6 },
      },
    });
    renderAt('/analyze/funding/result');
    const sec2 = await screen.findByTestId('funding-mix', {}, T);
    const rows = await within(sec2).findAllByTestId('mix-row', {}, T);
    const meets = rows
      .filter((r) => r.textContent!.includes('조건 만족'))
      .map((r) => r.dataset.loan);
    expect(meets.length).toBeGreaterThan(0);
    expect(within(sec2).getAllByTestId('mix-band').length).toBeGreaterThan(0);
  });

  it('가격 출처 칩 3종: s06 · manual · s09_max', async () => {
    setAll({ ...P2, funding: { ...P2.funding, mix: { priceMan: 30000 } } });
    renderAt('/analyze/funding/result');
    expect((await screen.findByTestId('mix-price-basis', {}, T)).dataset.basis).toBe('manual');
    cleanup();
    // 신용대출만, 시세 없음 → S09 최대 매입가
    setAll({
      ...P2,
      funding: { ...P2.funding, loanTypes: ['credit'] },
      mortgage: {},
    });
    renderAt('/analyze/funding/result');
    expect((await screen.findByTestId('mix-price-basis', {}, T)).dataset.basis).toBe('s09_max');
    expect(screen.getByTestId('mix-basis-note')).toHaveTextContent(PRICE_BASIS_NOTE);
  });
});

describe('S10·S11이 고른 대출을 쓴다', () => {
  it('맨 위 자금 구성 줄, S11 대출·근거에 고른 대출과 검토 가격', async () => {
    setAll({
      ...P2,
      funding: {
        ...P2.funding,
        chosen: {
          mortgage: 8000,
          credit: 0,
          price: 40000,
          priceBasis: 's06',
          chosenAt: '2026-11-16T00:00:00Z',
        },
      },
    });
    renderAt('/analyze/opportunity');
    const line = await screen.findByTestId('chosen-line', {}, T);
    expect(line.textContent).toContain(
      '자금 구성: 대출 8천만 원(담보 8천만 원·신용 0원), 자기자본 3억 2천만 원 — S09에서 고름',
    );
    expect(screen.getByTestId('chosen-change')).toHaveTextContent('바꾸기');
    // 요약 패널도 같은 대출(기준 시세 4억·대출 8,000만)
    await waitFor(() => expect(screen.getByTestId('summary-items').textContent).toContain('4억'), T);
    expect(screen.getByTestId('summary-items').textContent).toContain('8,000만');
    expect(screen.getByTestId('price-chosen').textContent).toContain('대출 8,000만 원');
    cleanup();
    renderAt('/analyze/required-return');
    expect(await screen.findByTestId('chosen-line', {}, T)).toBeInTheDocument();
    expect(screen.getByTestId('compare-basis').textContent).toContain('대출 8,000만 원');
    fireEvent.click(screen.getByTestId('core-trace'));
    const body = document.body.textContent ?? '';
    expect(body).toContain('검토 가격(S09 자금 구성 도우미)');
    expect(body).toContain('고른 대출(S09 자금 구성 도우미)');
  });

  it('고른 대출이 없으면 지금 방식 문구', async () => {
    setAll(P2);
    renderAt('/analyze/opportunity');
    expect(await screen.findByTestId('chosen-none', {}, T)).toHaveTextContent('S09 기본 계산');
  });

  it('조건이 바뀌어 고른 행이 없으면 지우지 않고 S09·S10·S11에 배너', async () => {
    const chosen = {
      mortgage: 20000,
      credit: 0,
      price: 40000,
      priceBasis: 's06' as const,
      chosenAt: '2026-11-16T00:00:00Z',
    };
    setAll({ ...P2, funding: { ...P2.funding, chosen } });
    renderAt('/analyze/funding/result');
    expect(await screen.findByTestId('mix-stale', {}, T)).toHaveTextContent(CHOSEN_STALE_TEXT);
    cleanup();
    renderAt('/analyze/opportunity');
    expect(await screen.findByTestId('chosen-stale', {}, T)).toHaveTextContent(CHOSEN_STALE_TEXT);
    cleanup();
    renderAt('/analyze/required-return');
    expect(await screen.findByTestId('chosen-stale', {}, T)).toBeInTheDocument();
    expect(useAnalysisStore.getState().funding.chosen).toEqual(chosen);
  });
});

describe('P15 A', () => {
  it('사이드바는 지도 기준일 요약 파일만 읽는다(SNAPSHOT.json 안 받음)', async () => {
    setAll(P2);
    renderAt('/analyze/conditions');
    await screen.findByTestId('data-dates', {}, T);
    await waitFor(() => expect(requested).toContain('/data/map/snapshot-summary.json'), T);
    expect(requested).not.toContain('/data/map/SNAPSHOT.json');
    await waitFor(() => expect(screen.getByTestId('data-dates').textContent).toContain('지도'), T);
  });

  it('S12 조건 줄에 고른 대출은 참고로만', async () => {
    setAll({
      ...P2,
      funding: {
        ...P2.funding,
        chosen: { mortgage: 8000, credit: 0, price: 40000, priceBasis: 's06', chosenAt: 'x' },
      },
    });
    for (const k of ['estimates', 'officetels-complexes', 'officetel-estimates', 'rent-ranges'])
      if (fs.existsSync(path.join(DATA, 'gangnam', `${k}.json`)))
        files[`/data/gangnam/${k}.json`] = fs.readFileSync(
          path.join(DATA, 'gangnam', `${k}.json`),
          'utf8',
        );
    renderAt('/analyze/regions');
    expect(await screen.findByTestId('s12-chosen-ref', {}, { timeout: 8000 })).toHaveTextContent(
      '지역 목록 조건은 최대 매입가 기준 그대로예요',
    );
  });
});
