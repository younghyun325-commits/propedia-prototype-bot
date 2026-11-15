/**
 * 화면 폭 단계 (원본 P20 반응형 → P14 A-1에서 이 앱 기준으로 다시 정함).
 * P14: 이 앱 사이드바 안 본문이라 **지도 영역 폭(본문 폭)** 으로 정한다.
 * - wide ≥ 1100px: 좌측 패널 320 + 인스펙터 400이 지도 위에 떠도 지도가 380px(1100 − 320 − 400) 이상 남는다
 * - mid 760~1099px: 좌측 패널은 접을 수 있고(아이콘 줄), 인스펙터는 고른 것이 있을 때만 겹쳐 뜬다
 * - narrow < 760px: 하단 시트
 * P13: html에 쓰지 않는다. 지도 화면 루트(.map-scope[data-viewport])에 MapScreen이 적는다(앱 전역 스타일을 건드리지 않음).
 */
export type Viewport = 'wide' | 'mid' | 'narrow'
/** 지도 영역 폭 경계(P14 A-1). 경계값은 위 단계에 넣는다 */
export const MAP_WIDE_MIN = 1100
export const MAP_MID_MIN = 760
/** 이 앱 사이드바 폭(tailwind.config.js sidebar 272px, 테두리 포함 — 헤드리스 Chrome 실측 1440 → 지도 1168px), 접으면 w-16(64px) */
export const APP_SIDEBAR_W = 272
export const APP_SIDEBAR_COLLAPSED_W = 64

/** 지도 영역 폭 → 단계 */
export function mapAreaViewport(width: number): Viewport {
  return width >= MAP_WIDE_MIN ? 'wide' : width >= MAP_MID_MIN ? 'mid' : 'narrow'
}

/** 창 폭에서 지도 영역 폭(S13은 요약 패널 없이 본문 전체가 지도). 보고·테스트용 */
export function mapAreaWidth(windowWidth: number, sidebarCollapsed = false): number {
  return windowWidth - (sidebarCollapsed ? APP_SIDEBAR_COLLAPSED_W : APP_SIDEBAR_W)
}
