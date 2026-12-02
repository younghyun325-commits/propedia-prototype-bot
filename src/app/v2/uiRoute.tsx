/**
 * DS3 새 디자인 화면 갈림(첫 화면 묶음 — 가볍게). 주소마다 옛 화면 묶음(그대로)과 새 화면 묶음 입구 하나(V2Pages — 새 셸 + 화면)를 두고
 * ui.v2 스위치로 고른다. 새 화면이면 HomeShell은 셸을 그리지 않고 본문만(새 셸은 V2Pages가 그림 — 엔트리에 묶음 이름이 하나만 늘게, D399).
 */
import { useLocation } from 'react-router-dom';
import { APP_V2_SCREENS, type PreloadableComponent } from '../../lazyScreens';
import { UI_V2_FLAGS } from '../../config/uiV2Flags';
import { isUiV2 } from '../../ui/uiV2';

/**
 * 새 디자인이 있는 주소 = 스위치 표의 키(첫 화면 묶음에 주소 글자를 한 번만 — DS7 D434). 끝이 '/'인 키는 그 아래 주소 모두.
 * 셸 모양 표는 V2Pages 묶음 V2_CHROME(DS4 D415). full = 위 메뉴·아래 탭 · flow = 흐름(아래 탭 없이 ‹ 뒤로) · bare = 메뉴 없이 · map = 지도 화면
 */
export type V2Route = keyof typeof UI_V2_FLAGS;
export const V2_ROUTE_LIST = Object.keys(UI_V2_FLAGS) as V2Route[];
export type V2Chrome = 'full' | 'flow' | 'bare' | 'map';

export function v2RouteOf(pathname: string): V2Route | null {
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return V2_ROUTE_LIST.find((r) => (r.length > 1 && r.endsWith('/') ? p.startsWith(r) : p === r)) ?? null;
}

/** 지금 주소가 새 디자인으로 그려지는지(셸·화면 공용) */
export function useV2Route(): V2Route | null {
  const loc = useLocation();
  const r = v2RouteOf(loc.pathname);
  return r && isUiV2(r, loc.search) ? r : null;
}

export function UiRoute({ route, v1 }: { route: V2Route; v1: PreloadableComponent }) {
  const loc = useLocation();
  if (isUiV2(route, loc.search)) {
    const V2 = APP_V2_SCREENS.pages.Component;
    return <V2 route={route} />;
  }
  const C = v1.Component;
  return <C />;
}
