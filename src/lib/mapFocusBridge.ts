/**
 * P48 B-1 검색 결과 → 대시보드 지도(D130). components/MapLink("지도에서 보기")가 부른다 — 대시보드 지도가 떠 있고 그 단지를 고를 수 있으면
 * 주소 이동 대신 지도에서 바로 고른다(features/map/state/focusComplex, from 'search'). 처리기는 대시보드 지도가 붙였다 떼어 낸다.
 * 지도 코드를 가져오지 않는 작은 다리(MapLink가 들어가는 묶음에 지도 store를 싣지 않으려고).
 */
let handler: ((complexId: string) => boolean) | null = null
export function setSearchFocusHandler(h: ((complexId: string) => boolean) | null): void {
  handler = h
}
export function focusFromSearch(complexId: string): boolean {
  return handler ? handler(complexId) : false
}
