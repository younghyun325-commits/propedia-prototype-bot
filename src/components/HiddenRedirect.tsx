/** P38 C-1 숨긴·옮긴 화면 주소 → 대시보드·설정(replace, 쿼리·해시 유지). 대시보드로 보낼 때만 안내를 한 번(state.moved) */
import { Navigate, useLocation } from 'react-router-dom';
import type { ScreenId } from '../screens';
import { SCREEN_HANDLING, hiddenRouteTarget } from '../config/home';

export default function HiddenRedirect({ id }: { id: ScreenId }) {
  const loc = useLocation();
  const t = hiddenRouteTarget(id, loc.search, loc.hash);
  if (!t) return null;
  return <Navigate to={t} replace state={{ moved: SCREEN_HANDLING[id] === 'dashboard' }} />;
}
