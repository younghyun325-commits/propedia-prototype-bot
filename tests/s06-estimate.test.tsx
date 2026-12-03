/**
 * P6 B-5 화면: S06 "단지의 최근 실거래가 불러오기" → 검색 대화상자 → 시세 칸 채움·칩 문구,
 * 실거래 한 건 선택, 직접 수정, 추정 없음 단지, 사이드바 Ctrl K. 실제 public/data 파일을 쓴다.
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
import { resetGangnamCache } from '../src/data/loadGangnam';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { useSearchDialog } from '../src/store/searchDialog';
import type { EstimatesFile } from '../src/data/estimates';
import type { SalesFile } from '../src/data/gangnam';
import { formatInputNumber } from '../src/lib/money';
import { monthLabel } from '../src/engine/estimate';

const DATA = path.resolve(__dirname, '../public/data');
const read = (p: string) => fs.readFileSync(path.join(DATA, p), 'utf8');
const files: Record<string, string> = {
  '/data/rules.json': read('rules.json'),
  '/data/rates.json': read('rates.json'),
};
for (const k of ['mortgage', 'credit', 'deposit', 'savings'])
  files[`/data/products/${k}.json`] = read(`products/${k}.json`);
for (const f of ['complexes', 'trades', 'estimates', 'index'])
  files[`/data/gangnam/${f}.json`] = read(`gangnam/${f}.json`);
const EST = JSON.parse(files['/data/gangnam/estimates.json']!) as EstimatesFile;
const TRADES = JSON.parse(files['/data/gangnam/trades.json']!) as SalesFile;
const LEXLE = 'kapt:A13527203'; // 도곡렉슬
const lexle30 = EST.rows.find((r) => r.complex_id === LEXLE && r.area_band === '30')!;

beforeEach(() => {
  resetRulesCache();
  resetRatesCache();
  resetProductsCache();
  resetGangnamCache();
  localStorage.clear();
  useAnalysisStore.setState({ ...emptySections(), recent: [], updatedAt: null });
  useSearchDialog.setState({ open: false, mode: 'browse' });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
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

function renderS06() {
  const router = createMemoryRouter(routes, { initialEntries: ['/analyze/funding/mortgage'] });
  render(<RouterProvider router={router} />);
}

type User = ReturnType<typeof userEvent.setup>;

async function pickComplex(user: User, query: string, bandLabel: string) {
  await user.click(
    await screen.findByRole('button', { name: '단지의 최근 실거래가 불러오기' }),
  );
  const dialog = await screen.findByRole('dialog', { name: '지역·단지 검색' });
  const box = within(dialog).getByRole('combobox');
  await user.type(box, query);
  await within(dialog).findByRole('option', { name: new RegExp(query) }, { timeout: 4000 });
  await user.keyboard('{Enter}');
  const summary = await screen.findByTestId('complex-summary');
  await user.click(within(summary).getByRole('radio', { name: new RegExp(bandLabel) }));
  await user.click(within(summary).getByRole('button', { name: '이 단지로 시세 입력' }));
}

describe('S06 관심 단지 불러오기', () => {
  it('단지·평형대를 고르면 시세 칸을 추정 중심값으로 채우고 칩·범위·근거를 보인다', async () => {
    const user = userEvent.setup();
    renderS06();
    await pickComplex(user, '도곡렉슬', '30평대');
    const input = screen.getByRole('textbox', { name: /주택 시세/ });
    await waitFor(() =>
      expect((input as HTMLInputElement).value).toBe(formatInputNumber(lexle30.mid_man!)),
    );
    const chip = await screen.findByTestId('price-source-chip');
    expect(chip.textContent).toBe(
      `추정 시세 · 신뢰도 ${lexle30.grade} · ${monthLabel(EST.base_month)} 기준 · 중간층 기준`,
    );
    expect(screen.getByTestId('estimate-range').textContent).toMatch(/^범위 \d+억.*~\d+억.* 원$/);
    await user.click(screen.getByRole('button', { name: '근거 보기' }));
    expect(screen.getByTestId('estimate-basis').textContent).toMatch(
      /같은 단지 직접 비교|같은 단지 기간 확장/,
    );
    expect(useAnalysisStore.getState().mortgage.selectedComplex).toEqual({
      complexId: LEXLE,
      name: '도곡렉슬',
      band: '30',
    });
  });

  it('최근 실거래 한 건을 누르면 그 가격(보정 전)으로 채우고 칩은 "실거래가 · 계약일"', async () => {
    const user = userEvent.setup();
    renderS06();
    await pickComplex(user, '도곡렉슬', '30평대');
    const t = TRADES.groups.find((g) => g.id === LEXLE && g.band === '30')!.trades[0]!;
    const panel = await screen.findByTestId('complex-price-panel');
    const btn = await within(panel).findByRole(
      'button',
      { name: new RegExp(`^${t.contract_date}`) },
      { timeout: 4000 },
    );
    await user.click(btn);
    expect((screen.getByRole('textbox', { name: /주택 시세/ }) as HTMLInputElement).value).toBe(
      formatInputNumber(t.price_man),
    );
    expect(screen.getByTestId('price-source-chip').textContent).toBe(
      `실거래가 · ${t.contract_date}`,
    );
  });

  it('칸을 직접 고치면 칩이 "직접 입력"으로 바뀐다', async () => {
    const user = userEvent.setup();
    renderS06();
    await pickComplex(user, '도곡렉슬', '30평대');
    const input = screen.getByRole('textbox', { name: /주택 시세/ });
    await user.clear(input);
    await user.type(input, '300000');
    expect(screen.getByTestId('price-source-chip').textContent).toBe('직접 입력');
  });

  it('추정 없음 단지는 칸을 채우지 않고 "이 단지는 추정할 거래가 부족해요"', async () => {
    const id = 'kapt:A10020848'; // 개포럭키아파트(모든 평형대 추정 없음)
    expect(EST.rows.filter((r) => r.complex_id === id).every((r) => r.mid_man === null)).toBe(true);
    const user = userEvent.setup();
    renderS06();
    await user.click(
      await screen.findByRole('button', { name: '단지의 최근 실거래가 불러오기' }),
    );
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByRole('combobox'), '개포럭키');
    await user.click(
      await within(dialog).findByRole('option', { name: /개포럭키/ }, { timeout: 4000 }),
    );
    const summary = await screen.findByTestId('complex-summary');
    expect(summary.textContent).toMatch(/추정할 거래가 부족해요/);
    await user.click(within(summary).getByRole('button', { name: '이 단지로 시세 입력' }));
    expect((screen.getByRole('textbox', { name: /주택 시세/ }) as HTMLInputElement).value).toBe('');
    expect(screen.getByTestId('complex-price-panel').textContent).toMatch(
      /이 단지는 추정할 거래가 부족해요/,
    );
  });
});

describe('사이드바 지역·단지 검색', () => {
  it('Ctrl K로 열고 단지 요약을 보이며, S06 밖에서는 "이 단지로 시세 입력" 버튼이 없다', async () => {
    const user = userEvent.setup();
    renderS06();
    await screen.findByRole('button', { name: /지역·단지 검색/ });
    await user.keyboard('{Control>}k{/Control}');
    const dialog = await screen.findByRole('dialog', { name: '지역·단지 검색' });
    await user.type(within(dialog).getByRole('combobox'), '도곡렉슬');
    await within(dialog).findByRole('option', { name: /도곡렉슬/ }, { timeout: 4000 });
    await user.keyboard('{ArrowDown}{ArrowUp}{Enter}');
    const summary = await screen.findByTestId('complex-summary');
    expect(summary.textContent).toMatch(/세대수/);
    expect(summary.textContent).toMatch(/30평대/);
    expect(within(summary).queryByRole('button', { name: '이 단지로 시세 입력' })).toBeNull();
    await user.keyboard('{Escape}'); // 요약 → 검색
    await user.keyboard('{Escape}'); // 닫기
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: '지역·단지 검색' })).toBeNull(),
    );
  });
});
