/** DS8(D513) 지운 주소 → 새 화면(replace). 표는 legacyRedirects.ts 한 곳 */
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { legacyRedirectTarget, rootRedirectTarget, type LegacyRedirectRow } from './legacyRedirects';

export function LegacyRedirect({ row }: { row: LegacyRedirectRow }) {
  const loc = useLocation();
  return <Navigate to={legacyRedirectTarget(row, loc.search, loc.hash)} replace />;
}

/** `/`: 옛 지도·조건 링크 매개변수가 있으면 넘기고, 없으면 새 홈(children) */
export function RootGate({ children }: { children: ReactNode }) {
  const loc = useLocation();
  const t = rootRedirectTarget(loc.search, loc.hash);
  return t ? <Navigate to={t} replace /> : <>{children}</>;
}
