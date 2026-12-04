/**
 * DS11 T0(D578) 확인된 조건 없이 단지 주소(`/complex/:id` → `/list?c=&d=1`)로 들어온 사람에게 그 단지 상세를 보인다.
 * 조건과 상관없는 사실(이름·동·최근 실거래가·역·학교 직선거리·개발 계획·규제)은 같은 상세 부품(master 줄 — 색 점 없음)이 그리고,
 * 조건이 있어야 하는 자리(n/m·예산 줄)는 안내 한 줄 + [조건 넣기](ListDetail `noCond`). 지도·목록 없이 상세만 — `/list` 묶음을 늘리지 않게 따로 받는다.
 * 닫으면 `/list`(조건 넣기 빈 화면). 담기·찜은 리스트와 같은 store 함수(이 기기에만).
 */
import { Suspense, lazy, useEffect, useState } from 'react';
import { closePlan, usePlanId } from './planOpen';
import { useNavigate } from 'react-router-dom';
import type { IntakeFields } from '../../../domain/intakeStored';
import { CHECK_CART_MAX, addToCart, removeFromCart } from '../../../domain/checkCart';
import { favoriteKey, favoriteKindOf } from '../../../store/favorites';
import { useAnalysisStore } from '../../../store/analysis';
import { plainList as L } from '../../../copy/plainList';
import { useIsDesktop } from '../useIsDesktop';
import { targetIds, type DetailTarget } from './detailModel';

const ListDetail = lazy(() => import('./ListDetail'));
const PlanPanel = lazy(() => import('./PlanPanel'));

export default function NoCondDetail({ target, today, fields }: { target: DetailTarget; today: string; fields: IntakeFields }) {
  const nav = useNavigate();
  const desktop = useIsDesktop();
  const ids = targetIds(target);
  const cart = useAnalysisStore((s) => s.checkCart);
  const favorites = useAnalysisStore((s) => s.favorites);
  const [notice, setNotice] = useState<string | null>(null);
  const planId = usePlanId();
  useEffect(() => () => closePlan(), []);
  const checked = cart.some((c) => c.cx_id === ids.cx_id);
  const onCart = () => {
    const st = useAnalysisStore.getState();
    if (st.checkCart.some((c) => c.cx_id === ids.cx_id)) return st.setCheckCart(removeFromCart(st.checkCart, ids.cx_id));
    const r = addToCart(st.checkCart, { cx_id: ids.cx_id, url_id: ids.url_id, name: ids.name, areas: [] }, new Date().toISOString());
    if (r.ok) st.setCheckCart(r.cart);
    else if (r.reason === 'full') setNotice(L.cartFull);
  };
  const onFav = () => {
    const r = useAnalysisStore.getState().toggleFavorite({ kind: favoriteKindOf(ids.cx_id), id: ids.cx_id, bjd_code: target.row?.bjd_code ?? '' });
    if (r === 'full') setNotice(L.heartFull);
  };
  return (
    <div className="v2l-ready v2l-nocond" data-testid="list-ready">
      <Suspense fallback={<div className="v2l-state" aria-busy="true" />}>
        <ListDetail
          target={target}
          fields={fields}
          today={today}
          desktop={desktop}
          checked={checked}
          cartFull={cart.length >= CHECK_CART_MAX}
          onCart={onCart}
          faved={favorites.some((f) => f.key === favoriteKey(favoriteKindOf(ids.cx_id), ids.cx_id))}
          onFav={onFav}
          onClose={() => nav('/list')}
          noCond
        />
      </Suspense>
      {/* DS12-C C1(D598) 지도가 없는 화면이라 개발 계획 패널은 늘 아래 시트 */}
      {planId && (
        <Suspense fallback={null}>
          <PlanPanel id={planId} desktop={false} onClose={closePlan} onFocus={() => undefined} />
        </Suspense>
      )}
      {notice && (
        <p className="v2l-toast" role="status" data-testid="v2l-nocond-notice">
          {notice}
        </p>
      )}
    </div>
  );
}
