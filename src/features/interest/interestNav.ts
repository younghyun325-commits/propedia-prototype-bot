/**
 * P43 C-2 관심 단지 줄을 누르면: 범위(지금 다른 동 범위면 그 단지의 동으로 — P39 동 들어가기) → 선택(인스펙터 흐름 카드) → 지도 이동(줌 15 미만이면 15).
 * 강남구 전체 범위면 범위는 그대로(줌 15에서 핀이 보인다). 지도에 위치가 없는 단지는 false.
 */
import { useAppLayer, selectionFor } from '../map/state/appLayer';
import { enterDong } from '../map/state/mapScope';
import { useMapStore } from '../map/state/useMapStore';

export function openInterest(complexId: string): boolean {
  const app = useAppLayer.getState();
  const p = app.points.find((x) => x.complexId === complexId);
  if (!p) return false;
  if (app.bjd && app.bjd !== p.bjd) enterDong(p.bjd);
  const st = useMapStore.getState();
  st.select(selectionFor(p));
  st.requestView({ type: 'point', lon: p.lon, lat: p.lat, minZoom: 15 });
  return true;
}
