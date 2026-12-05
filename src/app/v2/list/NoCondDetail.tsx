/**
 * DS11 T0(D578) 확인된 조건 없이 단지 주소(`/complex/:id` → `/list?c=&d=1`)로 들어온 사람에게 그 단지를 보인다.
 * DS14-A(D623): 지도 화면 + 그 단지 사이드바(리스트와 같은 ComplexSidebar — 요약 · 실거래가 · 공시가격)가 열린 상태.
 * 지도에는 그 단지 점 하나(조건이 없어 목록·색 점은 없음). 조건이 있어야 하는 자리(n/m·예산 줄)는 안내 한 줄 + [조건 넣기](ListDetail `noCond`).
 * `/list` 묶음을 늘리지 않게 따로 받는다. 닫으면 `/list`(조건 넣기 빈 화면). 담기·찜은 리스트와 같은 store 함수(이 기기에만).
 */
import { Component, Suspense, lazy, useEffect, useMemo, useState, type ReactNode } from 'react';
import { closePlan, usePlanId } from './planOpen';
import { useNavigate } from 'react-router-dom';
import type { IntakeFields } from '../../../domain/intakeStored';
import { CHECK_CART_MAX, addToCart, removeFromCart } from '../../../domain/checkCart';
import { favoriteKey, favoriteKindOf } from '../../../store/favorites';
import { useAnalysisStore } from '../../../store/analysis';
import { plainList as L } from '../../../copy/plainList';
import { useIsDesktop } from '../useIsDesktop';
import { targetIds, type DetailTarget } from './detailModel';
import { LAYERS_KEY, type LayerState } from './listV2Model';
import { layerDefaults, parseLayers } from './layerPanel';
import { useMapPrefs } from './mapPrefs';
import { pinPriceOf } from './priceView';
import './listV2.css';

const ComplexSidebar = lazy(() => import('./ComplexSidebar'));
const PlanPanel = lazy(() => import('./PlanPanel'));
const ListMap = lazy(() => import('./ListMap'));

const canMap = () => typeof window !== 'undefined' && (typeof window.WebGL2RenderingContext !== 'undefined' || typeof window.WebGLRenderingContext !== 'undefined');
const EMPTY = { type: 'FeatureCollection' as const, features: [] };
const FAR = { farRed: false, farGray: false };
const noop = () => undefined;

class MapBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <div className="v2l-map v2l-map--none" data-testid="list-map-none" /> : this.props.children;
  }
}

export default function NoCondDetail({ target, today, fields, dataAsOf }: { target: DetailTarget; today: string; fields: IntakeFields; dataAsOf?: Record<string, string | null> }) {
  const nav = useNavigate();
  const desktop = useIsDesktop();
  const ids = targetIds(target);
  const cart = useAnalysisStore((s) => s.checkCart);
  const favorites = useAnalysisStore((s) => s.favorites);
  const [notice, setNotice] = useState<string | null>(null);
  const [prefs, setPrefs] = useMapPrefs();
  const [layers] = useState<LayerState>(() => {
    const defs = layerDefaults(fields);
    try {
      return parseLayers(typeof localStorage === 'undefined' ? null : localStorage.getItem(LAYERS_KEY), defs);
    } catch {
      return parseLayers(null, defs);
    }
  });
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
  const center = target.row?.center ?? null;
  const bounds = useMemo<[[number, number], [number, number]]>(() => (center ? [[center.lng - 0.004, center.lat - 0.003], [center.lng + 0.004, center.lat + 0.003]] : [[127.01, 37.46], [127.13, 37.53]]), [center]);
  // 개발 계획 패널과 단지 사이드바는 같은 자리 — 사업을 열면 사이드바를 숨기고, 패널을 닫으면 다시 보임(지도만 남는 화면을 만들지 않음)
  const pad = desktop ? { top: 120, bottom: 60, left: 60, right: 460 } : { top: 110, bottom: Math.round((typeof window !== 'undefined' ? window.innerHeight : 800) * 0.5) + 20, left: 20, right: 20 };
  return (
    <div className={`v2l ${desktop ? 'v2l--desk' : 'v2l--mob'} v2l-ready v2l-nocond`} data-testid="list-ready">
      {canMap() ? (
        <MapBoundary>
          <Suspense fallback={<div className="v2l-map" aria-busy="true" />}>
            <ListMap
              fit={EMPTY}
              far={FAR}
              blueOn={false}
              bounds={bounds}
              padding={pad}
              focusPadding={pad}
              zoomButtons={desktop}
              selected={center ? { cx: ids.cx_id, lng: center.lng, lat: center.lat, label: `${ids.name} · ${pinPriceOf(target.row, []) ?? L.pinNoPrice}` } : null}
              layers={layers}
              onSelect={() => undefined}
              onClear={() => undefined}
              popover={null}
              label={L.mapLabel}
              prefs={prefs}
              onPrefs={setPrefs}
              today={today}
            />
          </Suspense>
        </MapBoundary>
      ) : (
        <div className="v2l-map v2l-map--none" data-testid="list-map-none" />
      )}
      {!planId && (
        <Suspense fallback={<div className="v2l-state" aria-busy="true" />}>
          <ComplexSidebar
            target={target}
            fields={fields}
            today={today}
            dataAsOf={dataAsOf}
            desktop={desktop}
            checked={checked}
            cartFull={cart.length >= CHECK_CART_MAX}
            onCart={onCart}
            faved={favorites.some((f) => f.key === favoriteKey(favoriteKindOf(ids.cx_id), ids.cx_id))}
            onFav={onFav}
            onClose={() => nav('/list')}
            onPlanOpen={noop}
            noCond
          />
        </Suspense>
      )}
      {planId && (
        <Suspense fallback={null}>
          <PlanPanel id={planId} desktop={desktop} onClose={closePlan} onFocus={() => undefined} />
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
