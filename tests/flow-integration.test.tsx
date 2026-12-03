/**
 * P4 통합 테스트: 실제 public/data(rules·rates·products)로 입력 화면 S01~S09를 사람처럼 지나간다.
 * fetch는 가로채서 같은 출처의 /data/ 파일만 돌려주고, 모든 요청 URL을 기록한다(프라이버시 확인).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import { legacyRoutes as routes } from '../src/router';
import { resetRulesCache } from '../src/data/loadRules';
import { resetRatesCache } from '../src/data/loadRates';
import { resetProductsCache } from '../src/data/loadProducts';
import { ANALYSIS_STORAGE_KEY, emptySections, useAnalysisStore } from '../src/store/analysis';
import { EXAMPLE_SECTIONS } from '../src/store/example';

const DATA = path.resolve(__dirname, '../public/data');
const files: Record<string, string> = {
  '/data/rules.json': fs.readFileSync(path.join(DATA, 'rules.json'), 'utf8'),
  '/data/rates.json': fs.readFileSync(path.join(DATA, 'rates.json'), 'utf8'),
};
for (const k of ['mortgage', 'credit', 'deposit', 'savings']) {
  files[`/data/products/${k}.json`] = fs.readFileSync(
    path.join(DATA, 'products', `${k}.json`),
    'utf8',
  );
}

let requested: string[] = [];

beforeEach(() => {
  resetRulesCache();
  resetRatesCache();
  resetProductsCache();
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

type User = ReturnType<typeof userEvent.setup>;

async function heading(name: string | RegExp) {
  return screen.findByRole('heading', { level: 1, name }, { timeout: 4000 });
}

async function next(user: User) {
  const link = await screen.findByTestId('next-link');
  await waitFor(() => expect(link.tagName).toBe('A'));
  await user.click(link);
}

async function typeMoney(user: User, label: RegExp, value: string) {
  const input = screen.getByRole('textbox', { name: label });
  await user.clear(input);
  await user.type(input, value);
}

async function fillS01(user: User) {
  await heading('어떤 매물을 찾고 계세요?');
  // P12: 거래 방식은 '매매' 고정 문구, 매물 유형은 아파트가 기본으로 골라져 있다
  expect(screen.getByTestId('deal-fixed')).toHaveTextContent('매매(집을 사는 경우)');
  expect(screen.getByRole('checkbox', { name: /아파트/ })).toHaveAttribute('aria-checked', 'true');
  await user.click(screen.getByRole('radio', { name: '30평대' }));
  await user.click(screen.getByRole('checkbox', { name: '강남구' }));
}

async function fillS02(user: User, loan: 'use' | 'none') {
  await heading('지금 투자에 쓸 수 있는 돈은 얼마인가요?');
  await typeMoney(user, /보유 현금·예금/, '9000');
  await typeMoney(user, /처분할 자산/, '3,000');
  expect(screen.getByTestId('equity-total')).toHaveTextContent('1억 2,000만 원');
  if (loan === 'use') {
    await user.click(screen.getByRole('radio', { name: /대출도 함께 볼래요/ }));
    await user.click(screen.getByRole('checkbox', { name: '주택담보대출' }));
    await user.click(screen.getByRole('checkbox', { name: '신용대출' }));
  } else {
    await user.click(screen.getByRole('radio', { name: /대출 없이 할래요/ }));
  }
}

/** 목업 예시 값으로 대출 함께·주담대+신용 경로를 S09까지 지나가고, 기본 금리를 4.5%로 바꾼다 */
async function fullLoanPath() {
  const user = userEvent.setup();
  const router = renderAt('/analyze/conditions');
  const visited: string[] = [];
  const at = () => visited.push(router.state.location.pathname);

  await fillS01(user);
  at();
  await next(user);
  await fillS02(user, 'use');
  at();
  await next(user);

  await heading('소득과 지금 있는 대출을 알려 주세요');
  at();
  await typeMoney(user, /세전 연 소득/, '5500');
  await user.click(screen.getByRole('radio', { name: '800~899점' }));
  await typeMoney(user, /신용대출 \+ 마이너스통장 총 한도/, '3000');
  await typeMoney(user, /기타 대출 잔액/, '500');
  expect(await screen.findByTestId('dsr-headroom')).toHaveTextContent('연 1,316만 원');
  await next(user);

  await heading('직업과 재직 기간을 알려 주세요');
  at();
  await user.click(screen.getByRole('radio', { name: /중소·일반기업/ }));
  await user.click(screen.getByRole('radio', { name: '1년 이상' }));
  await next(user);

  await heading('살 집과 지금 가진 집을 알려 주세요');
  at();
  await typeMoney(user, /주택 시세/, '40000');
  await user.click(screen.getByRole('radio', { name: /^규제지역/ }));
  await user.click(screen.getByRole('radio', { name: '무주택·처분조건부' }));
  expect(await screen.findByTestId('ltv-formula')).toHaveTextContent('1억 6,000만 원');
  await next(user);

  await heading('신용대출 상품을 비교해 보세요');
  at();
  const credit = await screen.findByTestId('credit-products', {}, { timeout: 8000 });
  await user.click(within(credit).getAllByRole('radio')[0]!);
  await next(user);

  await heading('주택담보대출 상품을 비교해 보세요');
  at();
  const mortgage = await screen.findByTestId('mortgage-products', {}, { timeout: 8000 });
  await user.click(within(mortgage).getAllByRole('radio')[0]!);
  await next(user);

  await heading(/집에는 .*모자라요|마련할 수 있어요/);
  at();
  const rate = screen.getByLabelText('주택담보대출 기본 금리(연 %)');
  await user.clear(rate);
  await user.type(rate, '4.5');
  return { router, visited, user };
}

describe('P4 입력 흐름 통합', () => {
  it('1. 대출 함께·주담대+신용: S01→S02→S03→S05→S06→S07→S08→S09, 금리 4.5%면 목업 숫자', async () => {
    const { visited } = await fullLoanPath();
    expect(visited).toEqual([
      '/analyze/conditions',
      '/analyze/funding',
      '/analyze/funding/common',
      '/analyze/funding/credit',
      '/analyze/funding/mortgage',
      '/analyze/funding/credit-products',
      '/analyze/funding/mortgage-products',
      '/analyze/funding/result',
    ]);
    await waitFor(() =>
      expect(screen.getByTestId('result-total')).toHaveTextContent('2억 7,600만 원 마련 가능'),
    );
    expect(
      screen.getByRole('heading', { level: 1, name: '4억 원 집에는 1억 2,400만 원이 모자라요' }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('row-shortfall')).toHaveTextContent('1억 2,400만 원');
    expect(screen.getByTestId('row-mortgage')).toHaveTextContent('1억 5,600만 원');
    expect(screen.getByTestId('row-credit')).toHaveTextContent('0원');
    expect(screen.getByTestId('max-selected')).toHaveTextContent('2억 3,700만 원');
    expect(screen.getByTestId('max-mortgage-only')).toHaveTextContent('주담대만 이용하면 2억 원');
    expect(screen.getByTestId('rate-source')).toHaveTextContent('직접 입력');
    expect(screen.getByTestId('tier2-note')).toHaveTextContent('신용대출이 1금융권일 때');
    expect(screen.getByTestId('limit-table').querySelector('[data-applied]')).toHaveAttribute(
      'data-row',
      'dsr',
    );
  }, 60_000);

  it('2. 대출 없음: S01→S02→S04→S09, 자기자본 1억 2,000만 원만 보인다', async () => {
    const user = userEvent.setup();
    const router = renderAt('/analyze/conditions');
    await fillS01(user);
    await next(user);
    await fillS02(user, 'none');
    await next(user);
    await heading('대출 없이 자기자본으로 계산할게요');
    expect(router.state.location.pathname).toBe('/analyze/funding/no-loan');
    expect(screen.getByTestId('equity-big')).toHaveTextContent('1억 2,000만 원');
    await next(user);
    await heading('자기자본 1억 2,000만 원으로 계산할게요');
    expect(router.state.location.pathname).toBe('/analyze/funding/result');
    expect(screen.getByTestId('result-total')).toHaveTextContent('1억 2,000만 원 마련 가능');
    expect(screen.queryByTestId('row-mortgage')).toBeNull();
    expect(screen.queryByTestId('row-credit')).toBeNull();
    expect(screen.queryByTestId('limit-card')).toBeNull();
    expect(screen.getByTestId('max-selected')).toHaveTextContent('1억 2,000만 원');
  }, 30_000);

  it('3. 주담대만: S03→S06→S08→S09, S05·S07은 진행 상황에 건너뜀', async () => {
    const s = useAnalysisStore.getState();
    s.setSection('conditions', EXAMPLE_SECTIONS.conditions);
    s.setSection('funding', { ...EXAMPLE_SECTIONS.funding, loanTypes: ['mortgage'] });
    s.setSection('loanCommon', EXAMPLE_SECTIONS.loanCommon);
    s.setSection('mortgage', EXAMPLE_SECTIONS.mortgage);
    const user = userEvent.setup();
    const router = renderAt('/analyze/funding/common');
    await heading('소득과 지금 있는 대출을 알려 주세요');
    const list = screen.getByTestId('progress-checklist');
    expect(list.querySelector('[data-step="S05"]')).toHaveAttribute('data-state', 'skipped');
    expect(list.querySelector('[data-step="S07"]')).toHaveAttribute('data-state', 'skipped');
    expect(within(list).getAllByText('건너뜀')).toHaveLength(2);
    const visited: string[] = [];
    for (let i = 0; i < 3; i++) {
      await next(user);
      await waitFor(() =>
        expect(router.state.location.pathname).not.toBe(
          visited.at(-1) ?? '/analyze/funding/common',
        ),
      );
      visited.push(router.state.location.pathname);
    }
    expect(visited).toEqual([
      '/analyze/funding/mortgage',
      '/analyze/funding/mortgage-products',
      '/analyze/funding/result',
    ]);
    // 신용대출을 고르지 않았으니 신용 행이 없다
    await waitFor(() => expect(screen.getByTestId('row-mortgage')).toBeInTheDocument());
    expect(screen.queryByTestId('row-credit')).toBeNull();
  }, 30_000);

  it('4. 비규제지역을 고르면 S06 LTV 카드는 Pending 문구만, 숫자 없음', async () => {
    const s = useAnalysisStore.getState();
    s.setSection('funding', { loanChoice: 'use', loanTypes: ['mortgage'] });
    s.setSection('mortgage', { priceMan: 40000, homes: 'none_or_disposal' });
    const user = userEvent.setup();
    renderAt('/analyze/funding/mortgage');
    await heading('살 집과 지금 가진 집을 알려 주세요');
    await user.click(screen.getByRole('radio', { name: /수도권 비규제지역/ }));
    const card = screen.getByTestId('ltv-card');
    expect(within(card).getByTestId('ltv-pending')).toHaveTextContent(
      '이 지역의 LTV 규칙은 아직 확인 전이라 계산하지 않았어요',
    );
    expect(within(card).queryByTestId('ltv-formula')).toBeNull();
    expect(within(card).queryByTestId('ltv-table')).toBeNull();
    // 금액·비율 숫자가 없다(출처 칩의 확인 날짜만 숫자)
    const text = (card.textContent ?? '').replace(/확인 \d{4}\.\d{2}\.\d{2}/g, '');
    expect(text).not.toMatch(/\d/);
  });

  it('5. 필수값이 비면 다음 버튼이 비활성이고 툴팁에 빠진 항목', async () => {
    const user = userEvent.setup();
    renderAt('/analyze/conditions');
    await heading('어떤 매물을 찾고 계세요?');
    const btn = screen.getByTestId('next-link');
    expect(btn.tagName).toBe('BUTTON');
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('title', '빠진 항목: 평형 또는 방 수, 관심 지역');
    // P12 A-2 매물 유형을 모두 끄면 막힌다
    await user.click(screen.getByRole('checkbox', { name: /아파트/ }));
    expect(screen.getByTestId('next-link')).toHaveAttribute(
      'title',
      '빠진 항목: 매물 유형, 평형 또는 방 수, 관심 지역',
    );
    expect(screen.getByTestId('asset-types-required')).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: /오피스텔/ }));
    expect(screen.getByTestId('next-link')).toHaveAttribute(
      'title',
      '빠진 항목: 평형 또는 방 수, 관심 지역',
    );
    await user.click(screen.getByRole('radio', { name: '30평대' }));
    await user.click(screen.getByRole('checkbox', { name: '강남구' }));
    expect(screen.getByTestId('next-link').tagName).toBe('A');
  });

  it('6. 새로고침 후에도 값 유지, 새 분석 시작은 값을 비우고 최근 분석은 남긴다', async () => {
    const user = userEvent.setup();
    renderAt('/analyze/funding');
    await heading('지금 투자에 쓸 수 있는 돈은 얼마인가요?');
    await typeMoney(user, /보유 현금·예금/, '9000');
    cleanup();

    // 새로고침 흉내: 메모리 상태를 버리고 localStorage에서 다시 읽는다
    const saved = localStorage.getItem(ANALYSIS_STORAGE_KEY);
    expect(saved).toContain('"cashMan":9000');
    useAnalysisStore.setState({ ...emptySections() });
    localStorage.setItem(ANALYSIS_STORAGE_KEY, saved!);
    await useAnalysisStore.persist.rehydrate();
    expect(useAnalysisStore.getState().funding.cashMan).toBe(9000);

    // 예시 상태로 S09에 도달 → 최근 분석 저장
    const s = useAnalysisStore.getState();
    for (const k of ['conditions', 'funding', 'loanCommon', 'credit', 'mortgage'] as const) {
      s.setSection(k, EXAMPLE_SECTIONS[k]);
    }
    const router = renderAt('/analyze/funding/result');
    await heading(/모자라요|마련할 수 있어요/);
    const recent = await screen.findByTestId('recent-list');
    expect(recent).toHaveTextContent('강남구 · 30평대 매매');

    await user.click(screen.getByRole('button', { name: /새 분석 시작/ }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('입력한 값을 모두 지우고 새로 시작할까요? 최근 분석은 남아요');
    await user.click(within(dialog).getByRole('button', { name: '새로 시작' }));
    await heading('어떤 매물을 찾고 계세요?');
    expect(router.state.location.pathname).toBe('/analyze/conditions');
    expect(useAnalysisStore.getState().funding).toEqual({});
    expect(useAnalysisStore.getState().recent).toHaveLength(1);
    expect(screen.getByTestId('recent-list')).toHaveTextContent('강남구 · 30평대 매매');

    // 최근 분석을 누르면 그 상태로 복원
    await user.click(within(screen.getByTestId('recent-list')).getByRole('button'));
    await heading(/모자라요|마련할 수 있어요/);
    expect(useAnalysisStore.getState().funding.cashMan).toBe(9000);
  }, 30_000);

  it('7. 프라이버시: 전체 경로 동안 /data/ 이외의 fetch가 0건', async () => {
    await fullLoanPath();
    await waitFor(() => expect(screen.getByTestId('result-total')).toBeInTheDocument());
    expect(requested.length).toBeGreaterThan(0);
    expect(requested.filter((u) => !u.startsWith('/data/'))).toEqual([]);
    // 입력값이 요청 URL에 실리지 않는다
    expect(requested.some((u) => /5500|9000|40000/.test(u))).toBe(false);
  }, 60_000);
});
