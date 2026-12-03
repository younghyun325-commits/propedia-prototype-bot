/**
 * 새 디자인 화면 주소 표(첫 화면 묶음 — 가볍게). DS8(D511): 옛 화면과 `ui.v2` 스위치(`?ui=v1`·`?ui=v2`)를 지웠다 — 모든 사용자 화면이 새 셸(V2Pages)로 그려진다.
 * 끝이 '/'인 키는 그 아래 주소 모두(DS7 D434). 셸 모양 표는 V2Pages 묶음 V2_CHROME(DS4 D415).
 * full = 위 메뉴·아래 탭 · flow = 흐름(아래 탭 없이 ‹ 뒤로) · bare = 메뉴 없이 · map = 지도 화면
 */
import { APP_V2_SCREENS } from '../../lazyScreens';

/** 사용자 화면 주소(문구 검사 src/copy/v2Screens가 주소마다 항목이 있는지 본다) */
export const V2_ROUTE_LIST = ['/', '/start', '/import', '/profile', '/list', '/login', '/watch', '/check/new', '/me', '/me/requests/', '/report/', '/pay/'] as const;
/**
 * 새 셸 안에서 그리는 그 밖의 주소(DS8 D512 — 옛 껍데기 HomeShellV1을 지우며 새 셸로 옮김):
 * 확인 결과 목록 자리 `/report` · 로그인 돌아오는 곳 `/auth/callback` · 운영 콘솔 `/ops` · 없는 주소(`*`)
 */
export const V2_EXTRA_ROUTES = ['/report', '/auth/callback', '/ops', '*'] as const;
export type V2Route = (typeof V2_ROUTE_LIST)[number] | (typeof V2_EXTRA_ROUTES)[number];
export type V2Chrome = 'full' | 'flow' | 'bare' | 'map';

/** 순수: 주소 → 사용자 화면 키(없으면 null) */
export function v2RouteOf(pathname: string): (typeof V2_ROUTE_LIST)[number] | null {
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return V2_ROUTE_LIST.find((r) => (r.length > 1 && r.endsWith('/') ? p.startsWith(r) : p === r)) ?? null;
}

export function UiRoute({ route }: { route: V2Route }) {
  const V2 = APP_V2_SCREENS.pages.Component;
  return <V2 route={route} />;
}
