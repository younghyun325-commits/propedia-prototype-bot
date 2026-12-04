/**
 * DS10 S12(D560) 지금 지도 줌을 레이어 패널과 나누는 작은 저장소 — 패널 "더 확대하면 보여요 · 여기까지 확대"(옛 P29 G 줌 안내).
 * 지도(ListMap)가 줌이 바뀔 때 값을 넣고, 확대 요청 함수도 한 번 등록한다. 이 기기 화면 안에서만(저장 안 함).
 */
import { useSyncExternalStore } from 'react';

const subs = new Set<() => void>();
let zoom = 0;
let zoomTo: ((z: number) => void) | null = null;

export function setMapZoom(z: number, to?: (z: number) => void): void {
  zoom = z;
  if (to) zoomTo = to;
  for (const f of subs) f();
}
export function requestZoom(z: number): void {
  zoomTo?.(z);
}
export function useMapZoom(): number {
  return useSyncExternalStore(
    (f) => (subs.add(f), () => void subs.delete(f)),
    () => zoom,
    () => zoom,
  );
}
