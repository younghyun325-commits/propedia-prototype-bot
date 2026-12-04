/**
 * DS12-C C2·C3(D599·D600·D601) 멀리·중간 줌 지도 규칙 한 곳(순수 — 지도 묶음 ListMap만 씀).
 *  - 줌 13 미만: 동 상자만(단지 점·경계·가격 글씨 없음, 고른 단지 글씨만)
 *  - 줌 13 이상 15 미만: 초록·파랑·노랑 단지만 경계·채움·가격 글씨(빨강·회색은 그리지 않음), 글씨는 12px부터 커짐
 *  - 줌 15 이상: 모든 색(지금 그대로)
 * 글씨가 겹치면 초록 → 파랑 → 노랑 → 그 밖 순, 같은 색이면 맞는 조건 비율이 높은 쪽이 남는다(순위가 아니라 겹칠 때 그릴 순서).
 */
import { NEAR_ZOOM } from './fitMapModel';

/** 동 상자가 보이는 마지막 줌(이 줌부터 단지 경계·글씨) */
export const MID_ZOOM = 13;
export { NEAR_ZOOM };
/** 중간 줌에 그리는 색 */
export const MID_COLORS = ['green', 'blue', 'yellow'] as const;
/** 중간 줌 가격 글씨 그림 크기(12px — P28 13px 하한의 예외, D601) */
export const MID_LABEL = { px: 12, weight: 700, halo: 1.5 } as const;
/** 동 상자 모양(D599) */
export const DONG_BOX = { padX: 10, padY: 6, dot: 10, font: 15, weight: 700, bg: 0.9 } as const;

const COLOR_ORDER = ['match', ['get', 'color'], 'green', 0, 'blue', 1, 'yellow', 2, 3] as const;

/** 글씨 겹침 순서(작을수록 먼저 그림 = 남음) */
export const labelSortKey = (): unknown => ['+', ['*', COLOR_ORDER, 1000], ['-', 100, ['coalesce', ['get', 'rk'], 0]]];

/** 중간 줌 단지 거르기 */
export const midFilter = (): unknown => ['in', ['get', 'color'], ['literal', [...MID_COLORS]]];

/** 줌 15 미만에서는 빨강·회색을 안 보이게(값 0) — 경계·채움 불투명도 식 감싸기 */
export const hideFarColors = (base: unknown, colors: readonly string[] = ['red', 'gray']): unknown => ['step', ['zoom'], ['match', ['get', 'color'], [...colors], 0, base], NEAR_ZOOM, base];

/** 동 상자 겹침: 단지 수가 많은 상자가 남음 */
export const dongBoxSortKey = (): unknown => ['-', 0, ['coalesce', ['get', 'n'], 0]];

/** 동 안 단지 점들의 상자(그 동으로 들어갈 때) */
export function dongBounds(features: readonly { properties: { bjd: string }; geometry: { coordinates: [number, number] } }[], bjd: string): [[number, number], [number, number]] | null {
  const pts = features.filter((f) => f.properties.bjd === bjd).map((f) => f.geometry.coordinates);
  if (!pts.length) return null;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return [
    [Math.min(...xs), Math.min(...ys)],
    [Math.max(...xs), Math.max(...ys)],
  ];
}

/** 손가락으로 누르는 기기인지(마우스를 올릴 수 없음) — 첫 누름은 설명, 두 번째 누름이 들어가기 */
export const isTouchOnly = (): boolean => typeof window !== 'undefined' && !!window.matchMedia?.('(hover: none)').matches;
