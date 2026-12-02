/**
 * 새 디자인 화면 스위치 값(FEATURES.uiV2 — src/config/features.ts가 다시 내보냄). 스위치 판정(src/ui/uiV2)이 첫 화면 묶음에 들어가
 * features.ts 전체 대신 이 표만 싣도록 따로 둔다(D399). DS3: 홈·로그인·조건 넣기 3가지를 켬(옛 화면은 개발 모드 ?ui=v1 — D398). DS4: 리스트(지도 + 목록).
 */
export const UI_V2_FLAGS = {
  '/': true,
  '/start': true,
  '/import': true,
  '/profile': true,
  '/list': true,
  '/complex': false,
  '/check/new': false,
  '/report': false,
  '/me': false,
  '/login': true,
} as const;
