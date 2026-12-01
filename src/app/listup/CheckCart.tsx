/**
 * A05-2 J 확인 담기: `/list` 화면 안 아래 고정 띠("확인 담기 3/5 · 확인 요청하기", 0곳이면 숨김) + 담긴 단지 시트(단지명·평형 고르기·빼기).
 * 담긴 단지는 조건이 바뀌어 리스트에서 빠져도 지우지 않고 "지금 조건에서는 빠진 단지예요". 하단 탭·셸 구조는 그대로(띠는 이 화면 안에서만).
 * 저장은 store v18 `checkCart`(기기 안) — 서버·주소·로그로 보내지 않는다.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAnalysisStore } from '../../store/analysis';
import { CHECK_CART_MAX, removeFromCart, setCartArea } from '../../domain/checkCart';
import type { ListupItem } from '../../engine/listup/types';
import { APP_PATHS } from '../copy';
import { LIST_COPY as C } from './listCopy';
import { bandName } from './listView';

function Sheet({ items, onClose }: { items: readonly ListupItem[]; onClose: () => void }) {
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

export default function CheckCart({ items }: { items: readonly ListupItem[] }) {
  const cart = useAnalysisStore((s) => s.checkCart);
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    opener.current?.focus();
  };
  if (!cart.length && !open) return null;
  return (
    <>
      {cart.length > 0 && (
        <div className="sticky bottom-12 z-10 -mx-4 flex items-center gap-2 border-t border-border bg-white px-4 py-2" data-testid="cart-band">
          <button ref={opener} type="button" onClick={() => setOpen(true)} className="inline-flex min-h-11 flex-1 items-center text-left text-sm font-medium underline" data-testid="cart-open">
            {C.cartBand(cart.length, CHECK_CART_MAX)}
          </button>
          <Link to={APP_PATHS.checkNew} className="inline-flex min-h-11 shrink-0 items-center rounded-control bg-primary px-4 text-sm font-semibold text-white" data-testid="cart-request">
            {C.cartRequest}
          </Link>
        </div>
      )}
      {open && <Sheet items={items} onClose={close} />}
    </>
  );
}
