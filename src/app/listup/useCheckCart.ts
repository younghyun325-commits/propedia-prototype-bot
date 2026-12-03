/** A05-2 J 확인 담기 store 연결(담기·빼기·5곳 상한 알림). 기기 안에만 저장 */
import { useCallback, useEffect, useState } from 'react';
import { useAnalysisStore } from '../../store/analysis';
import { addToCart, removeFromCart } from '../../domain/checkCart';
import type { TestEventName } from '../../shared/testEvents';
/** A13d-3a 기록 조각은 늦게 받는다(정적 import면 첫 화면 묶음의 미리 받기 목록에 이름이 늘어남 — `/` 변화 0) */
const testEvent = (n: TestEventName) => void import('../../lib/testEvents').then((m) => m.testEvent(n)).catch(() => {});
import type { ListupItem } from '../../engine/listup/types';
import { LIST_COPY as C } from './listCopy';

export function useCheckToggle() {
  const cart = useAnalysisStore((s) => s.checkCart);
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3000);
    return () => clearTimeout(t);
  }, [notice]);
  const isChecked = useCallback((id: string) => cart.some((x) => x.cx_id === id), [cart]);
  const toggle = useCallback((item: ListupItem) => {
    const st = useAnalysisStore.getState();
    if (st.checkCart.some((x) => x.cx_id === item.cx_id)) {
      st.setCheckCart(removeFromCart(st.checkCart, item.cx_id));
      testEvent('cart_remove');
      return;
    }
    const r = addToCart(st.checkCart, { cx_id: item.cx_id, url_id: item.url_id, name: item.name, areas: item.fitAreas.slice(0, 1) }, new Date().toISOString());
    if (r.ok) {
      st.setCheckCart(r.cart);
      testEvent('cart_add');
    }
    else if (r.reason === 'full') setNotice(C.cartFull);
  }, []);
  return { isChecked, toggle, notice };
}
