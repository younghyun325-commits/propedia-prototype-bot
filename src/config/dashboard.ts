/**
 * P11 B-2 지도 대시보드 설정(한 곳). 주소는 코드에 박지 않고 VITE_DASHBOARD_URL에서 읽는다(비밀 값이 아니다).
 * 조회 경로·파라미터 이름은 대시보드 저장소 public/assets/lookup.js의 qs('q')와 운영 사이트를 대조해 정했다
 * (P11 B-1, 2026-11-15, npm run diag:dashboard).
 */
import {
  buildDashboardLink,
  type DashboardConfig,
  type DashboardLinkInput,
} from '../engine/placeAddress';

export const DEFAULT_DASHBOARD_URL = 'https://propedia-prototype.vercel.app';
/** 대시보드 주소 조회 화면 */
export const LOOKUP_PATH = '/lookup.html';
/** 조회 화면이 읽는 주소 파라미터(lookup.js `qs('q')`) */
export const ADDRESS_PARAM = 'q';

/** 환경변수 값 → 끝 슬래시를 뗀 http(s) 주소. 비었거나 http(s)가 아니면 기본 주소 */
export function resolveDashboardBase(env: string | undefined | null): string {
  const v = (env ?? '').trim();
  if (!/^https?:\/\/[^\s/]+/i.test(v)) return DEFAULT_DASHBOARD_URL;
  return v.replace(/\/+$/, '');
}

export function dashboardConfig(env?: string | null): DashboardConfig {
  return {
    base: resolveDashboardBase(env === undefined ? import.meta.env.VITE_DASHBOARD_URL : env),
    lookupPath: LOOKUP_PATH,
    addressParam: ADDRESS_PARAM,
  };
}

/** 화면에서 쓰는 링크(설정 주소 + 지번 주소 1개). URL은 buildDashboardLink 한 곳에서만 만든다 */
export function dashboardUrl<T extends DashboardLinkInput>(
  place: T & Record<Exclude<keyof T, 'address'>, never>,
): string {
  return buildDashboardLink<T>(place, dashboardConfig());
}
