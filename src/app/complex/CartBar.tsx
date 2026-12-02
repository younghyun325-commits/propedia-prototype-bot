/**
 * A07-2 G 상세 아래 고정 띠(하단 탭 위): [확인 담기] ↔ [담김 ✓] + [확인 요청하기 n/5](`/check/new`, 준비 중).
 * 담기는 리스트와 같은 저장(store v18 `checkCart` — domain/checkCart addToCart·removeFromCart, 5곳 상한·같은 안내 문구). 담을 때 평형대 = 지금 고른 평형대(`?area`).
 * 리스트와 같은 store라 리스트로 돌아가면 바로 같은 상태. 이 기기에만 저장 — 서버·주소·로그로 보내지 않는다.
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAnalysisStore } from '../../store/analysis';
import { addToCart, CHECK_CART_MAX, removeFromCart } from '../../domain/checkCart';
import type { TestEventName } from '../../shared/testEvents';
/** A13d-3a 기록 조각은 늦게 받는다(정적 import면 첫 화면 묶음의 미리 받기 목록에 이름이 늘어남 — `/` 변화 0) */
const testEvent = (n: TestEventName) => void import('../../lib/testEvents').then((m) => m.testEvent(n)).catch(() => {});
import type { MasterRow } from '../../data/complexMaster';
import { LIST_COPY } from '../listup/listCopy';
import { APP_PATHS } from '../copy';
import { COMPLEX_COPY as C } from './complexCopy';

export default function CartBar({ row, area }: { row: MasterRow; area: string | null }) {
  const cart = useAnalysisStore((s) => s.checkCart);
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3000);
    return () => clearTimeout(t);
  }, [notice]);
  const inCart = cart.some((x) => x.cx_id === row.cx_id);
  const toggle = () => {
    const st = useAnalysisStore.getState();
    if (st.checkCart.some((x) => x.cx_id === row.cx_id)) {
      st.setCheckCart(removeFromCart(st.checkCart, row.cx_id));
      testEvent('cart_remove');
      return;
    }
    const r = addToCart(st.checkCart, { cx_id: row.cx_id, url_id: row.url_id, name: row.name, areas: area ? [area] : [] }, new Date().toISOString());
    if (r.ok) {
      st.setCheckCart(r.cart);
      testEvent('cart_add');
    }
    else if (r.reason === 'full') setNotice(LIST_COPY.cartFull);
  };
  return (
    <div className="sticky bottom-12 z-10 -mx-4 space-y-1 border-t border-border bg-white px-4 py-2" data-testid="complex-cart-bar">
      {notice && (
        <p role="status" className="text-sm text-warn-text" data-testid="complex-cart-toast">
          {notice}
        </p>
      )}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={toggle}
          aria-pressed={inCart}
          className={`inline-flex min-h-11 flex-1 items-center justify-center rounded-control px-4 text-sm font-medium ${inCart ? 'border border-primary-ink text-primary-ink' : 'bg-primary text-white'}`}
          data-testid="complex-cart-toggle"
        >
          {inCart ? C.barAdded : C.barAdd}
        </button>
        <Link to={`${APP_PATHS.checkNew}?step=1`} className="inline-flex min-h-11 shrink-0 items-center rounded-control border border-border px-4 text-sm font-semibold" data-testid="complex-cart-request">
          {C.barRequest(cart.length, CHECK_CART_MAX)}
        </Link>
      </div>
    </div>
  );
}
