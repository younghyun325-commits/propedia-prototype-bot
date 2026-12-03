/** A05-2 J 확인 담기: 담기·빼기, 5곳 상한, 평형 바꾸기, 빠진 단지 표시, 띠 숨김, 시트 포커스 가두기·Esc, 순수 함수 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { openList, ready, seed } from './listHarness';
import { useAnalysisStore } from '../../../src/store/analysis';
import { CHECK_CART_MAX, addToCart, removeFromCart, sanitizeCheckCart, setCartArea } from '../../../src/domain/checkCart';
import { LIST_COPY as C } from '../../../src/app/listup/listCopy';

vi.setConfig({ testTimeout: 30_000 });
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const AT = '2026-12-01T00:00:00.000Z';
const it0 = (id: string) => ({ cx_id: id, url_id: id, name: id, areas: ['30'] });

describe('A05-2 checkCart 순수 함수', () => {
  it('담기 5곳 상한·같은 단지 한 번·빼기·평형 바꾸기·정리', () => {
    let cart = [] as ReturnType<typeof sanitizeCheckCart>;
    for (let i = 0; i < CHECK_CART_MAX; i++) {
      const r = addToCart(cart, it0(`c${i}`), AT);
      expect(r.ok).toBe(true);
      if (r.ok) cart = r.cart;
    }
    expect(addToCart(cart, it0('c9'), AT)).toEqual({ ok: false, reason: 'full' });
    expect(addToCart(cart, it0('c0'), AT)).toEqual({ ok: false, reason: 'already' });
    expect(removeFromCart(cart, 'c0')).toHaveLength(4);
    expect(setCartArea(cart, 'c1', '20').find((x) => x.cx_id === 'c1')!.areas).toEqual(['20']);
    expect(sanitizeCheckCart([...cart, { cx_id: 'x' }, 'bad', { ...cart[0], cashMan: 9 }])).toEqual(cart);
    expect(sanitizeCheckCart('nope')).toEqual([]);
  });
});

describe('A05-2 /list 확인 담기', () => {
  it('담기 ↔ 담김(다시 누르면 빼기), 띠 "확인 담기 n/5" · 0곳이면 띠 없음 · 6번째는 안내만', async () => {
    seed('N2c');
    openList('/list?more1=1');
    await ready();
    expect(screen.queryByTestId('cart-band')).toBeNull();
    const cards = screen.getAllByTestId('complex-card');
    // A07-0 A-3: 부하가 있으면 클릭 뒤 다시 그리기가 한 작업 뒤에 반영된다(store는 이미 바뀜) — 화면은 반영될 때까지 기다려 본다(재시도 아님)
    const check = (i: number) => within(cards[i]!).getByTestId('card-check');
    fireEvent.click(check(0));
    await waitFor(() => expect(check(0).getAttribute('aria-pressed')).toBe('true'));
    expect(check(0).textContent).toBe(`${C.checkedLabel} ✓`);
    expect(screen.getByTestId('cart-open').textContent).toBe('확인 담기 1/5');
    expect(screen.getByTestId('cart-request').getAttribute('href')).toBe('/check/new?step=1');
    fireEvent.click(check(0));
    await waitFor(() => expect(screen.queryByTestId('cart-band')).toBeNull());
    for (let i = 0; i < 5; i++) {
      fireEvent.click(check(i));
      await waitFor(() => expect(check(i).getAttribute('aria-pressed')).toBe('true'));
    }
    expect(screen.getByTestId('cart-open').textContent).toBe('확인 담기 5/5');
    fireEvent.click(check(5));
    expect((await screen.findByTestId('list-toast')).textContent).toBe(C.cartFull);
    expect(useAnalysisStore.getState().checkCart).toHaveLength(5);
    // 담을 때 평형은 맞는 평형대 첫 번째
    expect(useAnalysisStore.getState().checkCart[0]!.areas).toHaveLength(1);
  });
  it('시트: dialog·평형 바꾸기·빼기·Esc로 닫으면 띠 버튼으로 포커스, 지금 조건에서 빠진 단지 표시', async () => {
    seed('N2c');
    useAnalysisStore.setState({ checkCart: [{ cx_id: 'kapt:A13583507', url_id: 'kapt-A13583507', name: '은마', areas: ['30'], added_at: AT }] });
    openList();
    await ready();
    const card = screen.getAllByTestId('complex-card')[0]!;
    fireEvent.click(within(card).getByTestId('card-check'));
    await waitFor(() => expect(screen.getByTestId('cart-open').textContent).toBe('확인 담기 2/5'));
    const opener = screen.getByTestId('cart-open');
    fireEvent.click(opener);
    const dlg = await screen.findByRole('dialog');
    expect(dlg.getAttribute('aria-modal')).toBe('true');
    await waitFor(() => expect(dlg.contains(document.activeElement)).toBe(true));
    const rows = within(dlg).getAllByTestId('cart-row');
    expect(rows).toHaveLength(2);
    expect(within(rows[0]!).getByTestId('cart-row-gone').textContent).toBe(C.cartGone);
    const sel = within(rows[1]!).queryByTestId('cart-area') as HTMLSelectElement | null;
    if (sel && sel.options.length > 1) {
      fireEvent.change(sel, { target: { value: sel.options[1]!.value } });
      expect(useAnalysisStore.getState().checkCart[1]!.areas).toEqual([sel.options[1]!.value]);
    }
    fireEvent.click(within(rows[0]!).getByTestId('cart-remove'));
    expect(useAnalysisStore.getState().checkCart.map((x) => x.cx_id)).not.toContain('kapt:A13583507');
    await act(async () => {
      fireEvent.keyDown(document, { key: 'Escape' });
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.activeElement).toBe(screen.getByTestId('cart-open'));
  });
});
