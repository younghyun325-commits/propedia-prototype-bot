/**
 * A05-2 J 확인 담기 시트(담긴 단지 · 평형 고르기 · 빼기). A07b B-3: `/list` 처음 화면에 필요 없어 띠(CheckCart)에서 늦게 불러온다(시트를 열 때).
 * 동작은 옮기기 전 그대로(포커스 가두기 · Esc · 바깥 누르기 닫기).
 */
import { useEffect, useId, useRef } from 'react';
import { useAnalysisStore } from '../../store/analysis';
import { CHECK_CART_MAX, removeFromCart, setCartArea } from '../../domain/checkCart';
import type { ListupItem } from '../../engine/listup/types';
import { LIST_COPY as C } from './listCopy';
import { bandName } from './listView';

export default function CartSheet({ items, onClose }: { items: readonly ListupItem[]; onClose: () => void }) {
  const cart = useAnalysisStore((s) => s.checkCart);
  const setCart = useAnalysisStore((s) => s.setCheckCart);
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const byId = new Map(items.map((x) => [x.cx_id, x]));
  // A07-0: 닫기 함수는 렌더마다 새로 만들어져 — 효과가 담기·빼기 때마다 다시 돌며 포커스를 첫 버튼으로 옮기지 않게 ref로 읽는다
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    const el = ref.current;
    el?.querySelector<HTMLElement>('button, select, a')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab' || !el) return;
      const f = [...el.querySelectorAll<HTMLElement>('button, select, a')].filter((x) => !x.hasAttribute('disabled'));
      if (!f.length) return;
      const first = f[0]!;
      const last = f[f.length - 1]!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/30 lg:items-center" data-testid="cart-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} className="max-h-[80dvh] w-full max-w-[520px] overflow-y-auto rounded-t-card bg-white p-4 lg:rounded-card" data-testid="cart-sheet">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 id={titleId} className="text-base font-semibold">
            {C.cartTitle(cart.length, CHECK_CART_MAX)}
          </h2>
          <button type="button" onClick={onClose} className="inline-flex min-h-11 items-center px-2 text-sm underline" data-testid="cart-close">
            {C.close}
          </button>
        </div>
        {cart.length === 0 ? (
          <p className="text-sm text-ink-sub">{C.cartEmpty}</p>
        ) : (
          <ul className="space-y-3">
            {cart.map((x) => {
              const live = byId.get(x.cx_id);
              const choices = [...new Set([...(live?.fitAreas ?? []), ...x.areas])];
              return (
                <li key={x.cx_id} className="space-y-1 rounded-card border border-border p-3" data-testid="cart-row" data-cx={x.cx_id}>
                  <p className="font-medium">{x.name}</p>
                  {!live && (
                    <p className="text-xs text-warn-text" data-testid="cart-row-gone">
                      {C.cartGone}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    {choices.length > 0 && (
                      <label className="flex items-center gap-1 text-sm">
                        {C.cartArea}
                        <select
                          className="min-h-11 rounded-control border border-border px-2"
                          value={x.areas[0] ?? ''}
                          onChange={(e) => setCart(setCartArea(cart, x.cx_id, e.target.value))}
                          data-testid="cart-area"
                        >
                          {choices.map((a) => (
                            <option key={a} value={a}>
                              {bandName(a)}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <button type="button" onClick={() => setCart(removeFromCart(cart, x.cx_id))} className="inline-flex min-h-11 items-center px-2 text-sm underline" data-testid="cart-remove">
                      {C.cartRemove}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
