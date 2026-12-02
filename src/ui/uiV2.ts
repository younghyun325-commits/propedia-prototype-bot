/**
 * DS1-3 `ui.v2` 스위치: 화면마다 새 디자인을 켠다(src/config/features.ts FEATURES.uiV2 — D388).
 * 개발 모드에서만 주소 쿼리로 바꿔 볼 수 있다: `?ui=v2`(켬) · `?ui=v1`(끔, 옛 화면 — DS3 D398). 운영 빌드는 쿼리를 보지 않는다.
 * 개발 모드에서 쿼리로 고른 값은 이 탭에서 다음 화면까지 이어진다(옛 화면끼리 이동해도 옛 화면 — 새로 고침하면 풀림).
 * 시험은 setUiForce로 고정한다(tests/setup.ts가 기존 시험을 옛 화면으로 — 새 화면 시험은 'v2' 또는 null).
 * 켜진 화면은 최상위 요소에 data-ui="v2"(uiV2Attr)를 붙인다 — 토큰·부품 스타일은 그 범위 안에서만 붙는다.
 */
import { UI_V2_FLAGS } from '../config/uiV2Flags';

export const UI_V2_QUERY = 'ui';

export type UiForce = 'v1' | 'v2' | null;
let forced: UiForce = null;

/** 개발·시험 전용 고정(운영 빌드에서는 무시) */
export function setUiForce(f: UiForce): void {
  forced = f;
}
export const uiForce = (): UiForce => forced;

export function isUiV2(route: string, search = '', dev: boolean = import.meta.env.DEV): boolean {
  if (dev) {
    const q = new URLSearchParams(search).get(UI_V2_QUERY);
    if (q === 'v1' || q === 'v2') forced = q;
    if (forced) return forced === 'v2';
  }
  return (UI_V2_FLAGS as Readonly<Record<string, boolean>>)[route] === true;
}

/** 최상위 요소에 펼쳐 넣는 속성 */
export const uiV2Attr = (on: boolean): { 'data-ui'?: 'v2' } => (on ? { 'data-ui': 'v2' } : {});
