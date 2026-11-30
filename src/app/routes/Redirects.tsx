/** A01 D 옛 주소 → `/pro`(replace, 쿼리·해시 유지). 표는 legacyRedirects.ts 한 곳 */
import type { ReactNode } from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { legacyRedirectTarget, rootRedirectTarget, type LegacyRedirectRow } from './legacyRedirects';

export function LegacyRedirect({ row }: { row: LegacyRedirectRow }) {
  const loc = useLocation();
  const params = useParams();
  return <Navigate to={legacyRedirectTarget(row, params, loc.search, loc.hash)} replace />;
}

/** `/`: 기존 지도·조건 링크 매개변수가 있으면 `/pro`로, 없으면 새 시작 화면(children) */
export function RootGate({ children }: { children: ReactNode }) {
  const loc = useLocation();
  const t = rootRedirectTarget(loc.search, loc.hash);
  return t ? <Navigate to={t} replace /> : <>{children}</>;
}
