/**
 * 새 디자인 화면 스위치 값(FEATURES.uiV2 — src/config/features.ts가 다시 내보냄). 스위치 판정(src/ui/uiV2)이 첫 화면 묶음에 들어가
 * features.ts 전체 대신 이 표만 싣도록 따로 둔다(D399). DS3: 홈·로그인·조건 넣기 3가지를 켬(옛 화면은 개발 모드 ?ui=v1 — D398). DS4: 리스트(지도 + 목록).
 * DS6: 찜(`/watch`). DS7: 확인 요청·결제·내 결과·요청 상세·보고서 — 끝이 '/'인 키는 그 아래 주소 모두(`/me/requests/<id>`·`/report/<id>`·`/pay/<id>`).
 * 켜지 않은 주소는 적지 않는다(없음 = 꺼짐 — isUiV2는 true만 봄, D425). 새 디자인 주소 목록(src/app/v2/uiRoute V2_ROUTE_LIST)도 이 키에서 만든다(D434).
 */
export const UI_V2_FLAGS = {
  '/': true,
  '/start': true,
  '/import': true,
  '/profile': true,
  '/list': true,
  '/login': true,
  '/watch': true,
  '/check/new': true,
  '/me': true,
  '/me/requests/': true,
  '/report/': true,
  '/pay/': true,
} as const;
