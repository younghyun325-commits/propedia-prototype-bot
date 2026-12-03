/**
 * P43 C-3 지도 관심 단지 표시(순수, MapView가 씀 — tests/p43-interest-map).
 * - "관심 단지만 보기"(기본 끔): 켜면 핀을 관심 단지 + 지금 고른 단지만. 핀 색·크기는 그대로(신호등).
 * - 관심 별(★)은 핀이 실제로 그려진 단지에만(대시보드 구 전체·줌 14 미만은 핀 없이 동 배지라 별도 없음).
 */
export function interestPinFilter<P extends { complexId: string }>(
  points: readonly P[],
  opts: { on: boolean; favoriteIds: readonly string[]; selectedId: string | null },
): P[] {
  if (!opts.on) return [...points];
  const fav = new Set(opts.favoriteIds);
  return points.filter((p) => fav.has(p.complexId) || p.complexId === opts.selectedId);
}

/** 별을 그릴 관심 단지: 핀이 그려진 것(shownKeys = 'kind:id' 핀 키)만. 옛 흐름(dash 아님)은 P14 그대로 */
export function starsOnShownPins<P>(favPoints: readonly P[], keyOf: (p: P) => string, shownKeys: ReadonlySet<string>, dash: boolean): P[] {
  return dash ? favPoints.filter((p) => shownKeys.has(keyOf(p))) : [...favPoints];
}
