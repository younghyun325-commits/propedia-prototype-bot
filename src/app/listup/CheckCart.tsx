/**
 * A05-2 J 확인 담기: `/list` 화면 안 아래 고정 띠("확인 담기 3/5 · 확인 요청하기", 0곳이면 숨김) + 담긴 단지 시트(단지명·평형 고르기·빼기).
 * 담긴 단지는 조건이 바뀌어 리스트에서 빠져도 지우지 않고 "지금 조건에서는 빠진 단지예요". 하단 탭·셸 구조는 그대로(띠는 이 화면 안에서만).
 * 저장은 store `checkCart`(기기 안) — 서버·주소·로그로 보내지 않는다.
 * A07b B-3: 시트(CartSheet)는 열 때 늦게 불러온다(받는 동안 같은 자리에 어두운 바탕만 — 화면이 흔들리지 않게).
 */
import { Suspense, lazy, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAnalysisStore } from '../../store/analysis';
import { CHECK_CART_MAX } from '../../domain/checkCart';
import type { ListupItem } from '../../engine/listup/types';
import { APP_PATHS } from '../copy';
import { LIST_COPY as C } from './listCopy';

const CartSheet = lazy(() => import('./CartSheet'));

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
          <Link to={`${APP_PATHS.checkNew}?step=1`} className="inline-flex min-h-11 shrink-0 items-center rounded-control bg-primary px-4 text-sm font-semibold text-white" data-testid="cart-request">
            {C.cartRequest}
          </Link>
        </div>
      )}
      {open && (
        <Suspense fallback={<div className="fixed inset-0 z-30 bg-black/30" aria-busy="true" data-testid="cart-sheet-loading" />}>
          <CartSheet items={items} onClose={close} />
        </Suspense>
      )}
    </>
  );
}
