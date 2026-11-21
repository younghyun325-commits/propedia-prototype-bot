import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { legacyRoutes as routes } from '../src/router';
import { SCREENS } from '../src/screens';
import { buildPath } from '../src/engine/flow';
import { resetRulesCache } from '../src/data/loadRules';
import { DISCLAIMER_TEXT } from '../src/components/Disclaimer';
import { useAnalysisStore } from '../src/store/analysis';
import { EXAMPLE_SECTIONS } from '../src/store/example';
import { resetRatesCache } from '../src/data/loadRates';
import { resetProductsCache } from '../src/data/loadProducts';
import { resetGangnamCache } from '../src/data/loadGangnam';
import type { RatesFile } from '../src/data/types';

const rulesJson = fs.readFileSync(path.resolve(__dirname, '../public/data/rules.json'), 'utf8');

/** URL별 응답. 없는 파일은 404(금리·상품 수집 전 상태) */
let served: Record<string, string> = {};
function stubFetch() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const body = served[String(url)];
      return body === undefined
        ? new Response('not found', { status: 404 })
        : new Response(body, { status: 200, headers: { 'Content-Type': 'application/json' } });
    }),
  );
}

const RATES_SAMPLE: RatesFile = {
  generated_at: '2026-11-14T00:00:00.000Z',
  source: {
    title: '한국은행 경제통계시스템(ECOS) 금융기관 가중평균금리',
    url: 'https://ecos.bok.or.kr',
  },
  series: [
    {
      key: 'loan.mortgage',
      label: '주택담보대출',
      stat_code: 'TEST02',
      item_code: 'L1',
      unit: '%',
      latest: { month: '2026-09', value: 4.88 },
      history: [
        { month: '2026-08', value: 4.66 },
        { month: '2026-09', value: 4.88 },
      ],
    },
  ],
};

/** 빈 화면(placeholder)인 화면. P8에서 S12를 만들어 지금은 없다 */
const PLACEHOLDER = new Set<string>([]);
/** 빈 상태에서의 제목(S09는 계산 결과로 바뀐다) */
const titleOf = (s: (typeof SCREENS)[number]) =>
  s.id === 'S09' ? '자기자본 0원으로 계산할게요' : s.title;
const sidebar = () => within(screen.getByRole('complementary', { name: '사이드바' }));

function renderAt(url: string) {
  const router = createMemoryRouter(routes, { initialEntries: [url] });
  render(<RouterProvider router={router} />);
  return router;
}

beforeEach(() => {
  resetRulesCache();
  resetRatesCache();
  resetProductsCache();
  useAnalysisStore.getState().reset();
  served = { '/data/rules.json': rulesJson };
  stubFetch();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('레이아웃 스모크', () => {
  it.each(SCREENS.map((s) => [s.id, s.path, titleOf(s)] as const))(
    '%s %s 가 제목을 렌더한다',
    async (id, p, title) => {
      renderAt(p);
      expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
      if (PLACEHOLDER.has(id)) {
        expect(screen.getByText('이 화면은 P4에서 만듭니다')).toBeInTheDocument();
      } else {
        expect(screen.queryByText('이 화면은 P4에서 만듭니다')).toBeNull();
      }
      expect(screen.getByText(DISCLAIMER_TEXT)).toBeInTheDocument();
    },
  );

  it.each([
    ['대출 함께 보기(둘 다)', { loanChoice: 'use' as const, loanTypes: [] }],
    ['대출 없음', { loanChoice: 'none' as const }],
  ])('모든 화면의 다음 버튼 문구 = "다음 · {다음 화면 navLabel}" (%s)', async (_n, funding) => {
    useAnalysisStore.getState().setSection('funding', funding);
    const path = buildPath(funding).screens;
    for (const [i, id] of path.entries()) {
      const next = path[i + 1];
      if (!next || !['S01', 'S02', 'S03', 'S04', 'S05', 'S06', 'S07', 'S08', 'S09'].includes(id))
        continue;
      const s = SCREENS.find((x) => x.id === id)!;
      renderAt(s.path);
      const link = await screen.findByTestId('next-link');
      const label = SCREENS.find((x) => x.id === next)!.navLabel;
      expect(link.textContent).toBe(`다음 · ${label}`);
      cleanup();
    }
  });

  it('S01 다음 버튼은 "다음 · 투자 가능 재산 입력"', async () => {
    renderAt('/analyze/conditions');
    expect((await screen.findByTestId('next-link')).textContent).toBe('다음 · 투자 가능 재산 입력');
  });

  it('S07: 기본은 일반신용대출만, "마이너스통장 상품 포함"을 켜면 마이너스한도대출이 나온다', async () => {
    const { buildProductFiles, mapProducts, parseFinlifePage, FIN_GROUPS } =
      await import('../scripts/finlife-map');
    const dir = path.resolve(__dirname, 'fixtures/finlife');
    const all = FIN_GROUPS.flatMap((g) =>
      mapProducts(
        'credit',
        g.tier,
        fs
          .readdirSync(dir)
          .filter((f) => f.startsWith(`sample-credit-${g.code}-`))
          .sort()
          .map((f) => parseFinlifePage(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), f)),
      ),
    );
    const credit = buildProductFiles(all, '2026-11-14T00:00:00.000Z').credit;
    served['/data/products/credit.json'] = JSON.stringify(credit);
    const typeOf = new Map(credit.products.map((p) => [p.product_id, p.credit_type]));
    useAnalysisStore.getState().setSection('funding', { loanChoice: 'use', loanTypes: ['credit'] });
    renderAt('/analyze/funding/credit-products');
    const list = await screen.findByTestId('credit-products');
    const shown = () =>
      [
        ...list.ownerDocument.querySelectorAll('[data-testid="credit-products"] [data-product]'),
      ].map((el) => typeOf.get(el.getAttribute('data-product')!));
    expect(shown().length).toBeGreaterThan(0);
    expect(new Set(shown())).toEqual(new Set(['general']));
    // 수집 단계에서 카드론이 빠졌다
    expect([...typeOf.values()]).not.toContain('card_loan');

    const user = userEvent.setup();
    await user.click(screen.getByLabelText('마이너스통장 상품 포함'));
    expect(shown()).toContain('overdraft');
    expect(shown()).toContain('general');
    expect(screen.getByTestId('sort-label')).toHaveTextContent('금리 낮은 순');
  });

  it('S04 건너뛰는 단계는 목업처럼 3개 묶음, 출처 칩은 카드 부제 아래 줄', async () => {
    useAnalysisStore.getState().setSection('funding', { loanChoice: 'none' });
    renderAt('/analyze/funding/no-loan');
    const groups = await screen.findAllByTestId('skip-group');
    expect(groups.map((g) => g.textContent?.replace('건너뜀', '').trim())).toEqual([
      '대출 공통 정보 (연 소득·기존 대출·신용점수)',
      '대출 종류별 정보 (주택담보대출·신용대출)',
      '대출 상품 옵션 비교',
    ]);
    cleanup();
    useAnalysisStore
      .getState()
      .setSection('funding', { loanChoice: 'use', loanTypes: ['mortgage'] });
    useAnalysisStore.getState().setSection('mortgage', EXAMPLE_SECTIONS.mortgage);
    renderAt('/analyze/funding/mortgage');
    const ltv = await screen.findByTestId('ltv-card');
    const src = await within(ltv).findByTestId('card-source');
    // 칩은 제목·부제 칸 안(부제 다음 줄)에 있다
    expect(src.previousElementSibling?.tagName).toBe('P');
  });

  it('S04의 다음은 S09로 간다 (flow 기준, 대출 없음)', async () => {
    useAnalysisStore.getState().setSection('funding', { loanChoice: 'none', cashMan: 12000 });
    const router = renderAt('/analyze/funding/no-loan');
    const next = await screen.findByTestId('next-link');
    await userEvent.click(next);
    expect(router.state.location.pathname).toBe('/analyze/funding/result');
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: '자기자본 1억 2,000만 원으로 계산할게요',
      }),
    ).toBeInTheDocument();
  });

  it('주담대만 고르면 S03 다음은 S06, 이전은 S02', async () => {
    useAnalysisStore
      .getState()
      .setSection('funding', { loanChoice: 'use', loanTypes: ['mortgage'] });
    useAnalysisStore
      .getState()
      .setSection('loanCommon', { annualIncomeMan: 5500, creditScoreBand: '800-899' });
    const router = renderAt('/analyze/funding/common');
    const next = await screen.findByTestId('next-link');
    expect(next).toHaveTextContent('주택담보대출 정보');
    expect(screen.getByRole('link', { name: '이전' })).toHaveAttribute('href', '/analyze/funding');
    await userEvent.click(next);
    expect(router.state.location.pathname).toBe('/analyze/funding/mortgage');
  });

  it('대출 없음이면 사이드바 하위 항목에 건너뜀을 표시한다', async () => {
    useAnalysisStore.getState().setSection('funding', { loanChoice: 'none' });
    renderAt('/analyze/funding/no-loan');
    await screen.findByRole('heading', { level: 1, name: '대출 없이 자기자본으로 계산할게요' });
    expect(sidebar().getAllByText('건너뜀')).toHaveLength(3);
    expect(document.querySelector('[data-substep="result"]')).toHaveAttribute(
      'data-state',
      'active',
    );
    expect(document.querySelector('[data-substep="common"]')).toHaveAttribute(
      'data-state',
      'skipped',
    );
  });

  it('대출 여부 선택 전: S02의 다음은 비활성이고 툴팁으로 안내한다', async () => {
    renderAt('/analyze/funding');
    await screen.findByRole('heading', {
      level: 1,
      name: '지금 투자에 쓸 수 있는 돈은 얼마인가요?',
    });
    const next = screen.getByTestId('next-link');
    expect(next.tagName).toBe('BUTTON');
    expect(next).toBeDisabled();
    expect(next).toHaveAttribute('title', '대출을 함께 볼지 먼저 골라 주세요');
    expect(screen.getByRole('link', { name: '이전' })).toHaveAttribute(
      'href',
      '/analyze/conditions',
    );
  });

  it('대출 여부 선택 전: 사이드바 2단계 하위 항목은 건너뜀이 아니라 선택 전', async () => {
    renderAt('/analyze/funding');
    await screen.findByRole('heading', {
      level: 1,
      name: '지금 투자에 쓸 수 있는 돈은 얼마인가요?',
    });
    expect(sidebar().queryByText('건너뜀')).toBeNull();
    expect(sidebar().getAllByText('선택 전')).toHaveLength(4);
    expect(document.querySelector('[data-substep="assets"]')).toHaveAttribute(
      'data-state',
      'active',
    );
    for (const k of ['common', 'detail', 'products', 'result']) {
      expect(document.querySelector(`[data-substep="${k}"]`)).toHaveAttribute(
        'data-state',
        'undecided',
      );
    }
    // 진행 바: 기존 계산(대출 없음 경로 중 2번째) 유지. P14에서 S14~S17이 붙어 12칸
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuemax', '12');
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2');
  });

  it('대출 여부를 고르면 S02의 다음이 링크가 된다', async () => {
    useAnalysisStore.getState().setSection('funding', { loanChoice: 'none', cashMan: 0 });
    renderAt('/analyze/funding');
    const next = await screen.findByTestId('next-link');
    expect(next.tagName).toBe('A');
    expect(next).toHaveAttribute('href', '/analyze/funding/no-loan');
  });

  it('/dev/calc가 기본값에서 목업 숫자를 보여 준다', async () => {
    renderAt('/dev/calc');
    expect(await screen.findByTestId('total')).toHaveTextContent('2억 7,600만 (27,600)');
    expect(screen.getByTestId('existing')).toHaveTextContent('884만 (884)');
    expect(screen.getByTestId('headroom')).toHaveTextContent('1,316만 (1,316)');
    expect(screen.getByTestId('mortgage')).toHaveTextContent('1억 5,600만 (15,600)');
    expect(screen.getByTestId('mortgage')).toHaveTextContent('binding DSR');
    expect(screen.getByTestId('cand-dsr')).toHaveTextContent('15684.28');
    expect(screen.getByTestId('credit')).toHaveTextContent('0원');
    expect(screen.getByTestId('shortfall')).toHaveTextContent('1억 2,400만 (12,400)');
    expect(screen.getByTestId('monthly')).toHaveTextContent('월 79만');
    expect(screen.getByTestId('max-selected')).toHaveTextContent('2억 3,700만 (23,700)');
    expect(screen.getByTestId('max-selected')).toHaveTextContent('신용 2300');
    expect(screen.getByTestId('max-mortgage-only')).toHaveTextContent('2억 (20,000)');
    expect(screen.getByTestId('tier2')).toHaveTextContent(
      '주담대 16,000 (binding LTV) · 합계 28,000',
    );
    expect(screen.getByTestId('flow-path')).toHaveTextContent(
      'S01 → S02 → S03 → S05 → S06 → S07 → S08 → S09 → S10 → S11 → S12',
    );
    expect(screen.getAllByText('확인 전').length).toBeGreaterThan(0);
  });

  it('/dev/calc: 금리 수집 전이면 예시 금리(4.5%)와 "금리 수집 전" 칩', async () => {
    renderAt('/dev/calc');
    expect(await screen.findByTestId('rate-chip')).toHaveTextContent('예시 값 · 금리 수집 전');
    expect(await screen.findByTestId('mortgage')).toHaveTextContent('1억 5,600만 (15,600)');
  });

  it('/dev/calc: 기본 금리 기본값은 한국은행 최신 평균, 바꾸면 "직접 입력"', async () => {
    served['/data/rates.json'] = JSON.stringify(RATES_SAMPLE);
    renderAt('/dev/calc');
    expect(await screen.findByText('한국은행 · 2026년 9월 신규취급 평균')).toBeInTheDocument();
    const input = screen.getByLabelText('기본 금리(%)');
    expect(input).toHaveValue(4.88);
    expect(screen.getByTestId('mortgage-at-example')).toHaveTextContent('주담대 15,600');
    await userEvent.clear(input);
    await userEvent.type(input, '4.5');
    expect(screen.getByTestId('rate-chip')).toHaveTextContent('직접 입력');
    expect(screen.getByTestId('mortgage')).toHaveTextContent('1억 5,600만 (15,600)');
  });

  it('/dev/data: 수집 전이면 실행할 명령을 안내한다', async () => {
    renderAt('/dev/data');
    expect(await screen.findByText('npm run fetch:rates')).toBeInTheDocument();
    expect(await screen.findByText('npm run fetch:products')).toBeInTheDocument();
  });

  it('/dev/data: 금리 최신값·출처, 상품 수(종류×권역)와 금리 낮은 순 표', async () => {
    const { buildProductFiles, mapProducts, parseFinlifePage, FIN_GROUPS } =
      await import('../scripts/finlife-map');
    const { PRODUCT_KINDS } = await import('../src/data/types');
    const dir = path.resolve(__dirname, 'fixtures/finlife');
    const all = PRODUCT_KINDS.flatMap((k) =>
      FIN_GROUPS.flatMap((g) =>
        mapProducts(
          k,
          g.tier,
          fs
            .readdirSync(dir)
            .filter((f) => f.startsWith(`sample-${k}-${g.code}-`))
            .sort()
            .map((f) =>
              parseFinlifePage(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), f),
            ),
        ),
      ),
    );
    served['/data/rates.json'] = JSON.stringify(RATES_SAMPLE);
    const files = buildProductFiles(all, '2026-11-14T00:00:00.000Z');
    for (const k of PRODUCT_KINDS) served[`/data/products/${k}.json`] = JSON.stringify(files[k]);
    renderAt('/dev/data');
    expect(await screen.findByTestId('rates-latest')).toHaveTextContent('4.88%');
    expect(screen.getAllByText(/한국은행 경제통계시스템\(ECOS\)/).length).toBeGreaterThan(0);
    expect(screen.getByTestId('product-counts')).toHaveTextContent('주택담보대출83');
    expect(screen.getByTestId('products-table')).toHaveTextContent('우리은행');
    expect(screen.getByText(/금리 낮은 순/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/추천|유망|사세요/);
    expect(document.querySelectorAll('img')).toHaveLength(0);
  });

  it('/dev/complexes: 만들기 전이면 실행할 명령을 안내하고, 사이드바·추천 문구·이미지가 없다', async () => {
    resetGangnamCache();
    renderAt('/dev/complexes');
    expect(
      await screen.findByRole('heading', { name: '강남구 단지·실거래 확인' }),
    ).toBeInTheDocument();
    expect((await screen.findAllByText('npm run fetch:gangnam')).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual([
      '아파트',
      '오피스텔',
      '분양권',
    ]);
    expect(screen.queryByRole('complementary', { name: '사이드바' })).toBeNull();
    expect(document.body.textContent).not.toMatch(/추천|유망|사세요/);
    expect(document.querySelectorAll('img')).toHaveLength(0);
  });

  it('/는 /analyze/conditions로 보낸다', async () => {
    const router = renderAt('/');
    expect(
      await screen.findByRole('heading', { level: 1, name: '어떤 매물을 찾고 계세요?' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/analyze/conditions');
  });

  it('없는 경로는 한국어 404', async () => {
    renderAt('/nope');
    expect(await screen.findByText('페이지를 찾을 수 없어요')).toBeInTheDocument();
  });

  it('/dev/rules가 룰 표를 그리고 확인 전 배지를 단다', async () => {
    renderAt('/dev/rules');
    expect(await screen.findByText('규제지역 무주택·처분조건부 LTV')).toBeInTheDocument();
    expect(screen.getAllByText('확인 전').length).toBeGreaterThan(0);
    expect(screen.getAllByText('값 없음').length).toBeGreaterThan(0);
    expect(screen.getByText('15억 이하 6억 · 25억 이하 4억 · 25억 초과 2억')).toBeInTheDocument();
  });

  it('규칙 파일을 못 불러오면 한국어 안내를 띄운다', async () => {
    served = {};
    stubFetch();
    renderAt('/analyze/conditions');
    expect(await screen.findByRole('alert')).toHaveTextContent('불러오지 못했어요');
  });

  it('UI에 추천·유망 문구가 없다', async () => {
    for (const s of SCREENS) {
      renderAt(s.path);
      await screen.findByRole('heading', { level: 1, name: titleOf(s) });
      expect(document.body.textContent).not.toMatch(/추천|유망|사세요/);
      cleanup();
    }
  });
});
