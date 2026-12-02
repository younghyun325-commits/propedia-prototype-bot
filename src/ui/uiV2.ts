/**
 * DS1-3 `ui.v2` 스위치: 화면마다 새 디자인을 켠다(src/config/features.ts FEATURES.uiV2, 기본 모두 false — D388).
 * 개발 모드에서만 주소 쿼리 `?ui=v2`로 그 화면을 켜 볼 수 있다(운영 빌드에서는 쿼리를 보지 않는다).
 * 켜진 화면은 최상위 요소에 data-ui="v2"(uiV2Attr)를 붙인다 — 토큰·부품 스타일은 그 범위 안에서만 붙는다.
 */
import { FEATURES } from '../config/features';

export const UI_V2_QUERY = 'ui';

export function isUiV2(route: string, search = '', dev: boolean = import.meta.env.DEV): boolean {
  if ((FEATURES.uiV2 as Readonly<Record<string, boolean>>)[route] === true) return true;
  if (!dev) return false;
  return new URLSearchParams(search).get(UI_V2_QUERY) === 'v2';
}

/** 최상위 요소에 펼쳐 넣는 속성 */
export const uiV2Attr = (on: boolean): { 'data-ui'?: 'v2' } => (on ? { 'data-ui': 'v2' } : {});
