/**
 * 지도 클릭 우선순위 (docs/map/PLAN.md P15-3-3). 순수 함수 — Vitest.
 *
 * (P50) 단지 영역 → 사업 구역 → 규제 구역 → 사업 필지 → 아파트 단지 → 학교·역·버스정류장·편의시설 → 빈 곳 = 필지 조회.
 * 단지 영역을 누르면 겹친 도형이 있어도 선택 목록 없이 그 단지.
 * 생활 인프라 아이콘은 아이콘을 정확히 누른 경우(히트 반경 안, infra/pick.ts)에만 대상에 들어온다.
 * 공식 참고 레이어(서울플랜+·의제처리구역·WMS)는 클릭 대상이 아니다.
 * Propedia 도형이 하나면 바로 선택, 둘 이상 겹치면 우선순위 순서의 선택 목록(P14 방식 유지, 영현 결정 2026-11-10).
 */
export const PICK_ORDER: Record<string, number> = {
  // P50 D-4 단지 영역(줌 15 이상 2D): 사업·규제 구역보다 먼저, 겹쳐도 목록 없이 바로 그 단지(focusComplex)
  area: -1,
  project: 0,
  regulation: 1,
  parcel: 2,
  apartment: 3, // P17 자리
  cx: 3, // P13 이 앱 단지 점(원본 단지와 같은 순서)
  // P18 생활 인프라 (도형 속성 kind)
  school: 4,
  station: 4,
  bus_stop: 4,
  poi: 4,
}

export type PickTarget = { id: string; kind: string }
export type ClickDecision =
  | { type: 'select'; id: string }
  | { type: 'choose'; items: PickTarget[] }
  | { type: 'parcel-lookup' }

/** 클릭 지점의 대상(중복 제거 전이어도 됨) → 할 일 */
export function decideClick(targets: PickTarget[]): ClickDecision {
  const seen = new Set<string>()
  const ts = targets
    .filter((t) => t.kind in PICK_ORDER)
    .filter((t) => (seen.has(t.id) ? false : (seen.add(t.id), true)))
    .sort((a, b) => (PICK_ORDER[a.kind] ?? 99) - (PICK_ORDER[b.kind] ?? 99))
  if (ts.length === 0) return { type: 'parcel-lookup' }
  if (ts.length === 1 || ts[0]!.kind === 'area') return { type: 'select', id: ts[0]!.id }
  return { type: 'choose', items: ts }
}
