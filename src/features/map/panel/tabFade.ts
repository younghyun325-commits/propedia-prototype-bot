/** P28.2 지도 좌측 탭 줄: 흐린 가장자리는 실제로 가려진 쪽에만(순수 함수, 1px 오차 허용) */

/** 흐린 가장자리 폭(px). 고른 탭이 가장자리에 걸리지 않게 scroll-padding-inline도 같은 값 */
export const TAB_FADE_PX = 20;
/** 이 이하의 차이는 렌더링 오차로 보고 가려지지 않은 것으로 친다 */
export const TAB_FADE_TOLERANCE = 1;

export interface ScrollBox {
  scrollLeft: number;
  clientWidth: number;
  scrollWidth: number;
}

export function fadeEdges({ scrollLeft, clientWidth, scrollWidth }: ScrollBox): { left: boolean; right: boolean } {
  const hiddenLeft = scrollLeft;
  const hiddenRight = scrollWidth - clientWidth - scrollLeft;
  return { left: hiddenLeft > TAB_FADE_TOLERANCE, right: hiddenRight > TAB_FADE_TOLERANCE };
}

/** 마스크(흐린 가장자리) CSS. 둘 다 없으면 undefined(마스크 없음) */
export function fadeMask(edge: { left: boolean; right: boolean }, px = TAB_FADE_PX): string | undefined {
  if (!edge.left && !edge.right) return undefined;
  const l = edge.left ? `transparent 0, #000 ${px}px` : '#000 0';
  const r = edge.right ? `#000 calc(100% - ${px}px), transparent 100%` : '#000 100%';
  return `linear-gradient(to right, ${l}, ${r})`;
}
