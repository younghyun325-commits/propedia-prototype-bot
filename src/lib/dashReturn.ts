/**
 * P38 D-1 [← 지도로 돌아가기]: 설정으로 가기 직전 대시보드 주소(쿼리 = 지도 상태 sel·c·z·v·layers·base·bjd, 해시)를 기억해 둔다.
 * 지도 화면은 들어올 때 주소로 선택·줌·2D/3D를 되살린다(MapScreen resetFromUrl). 화면 메모리 + sessionStorage(새로 고침 대비), 서버로 보내지 않는다.
 */
import { DASHBOARD_PATH } from '../config/home';

const KEY = 'propedia-dash-return';
let memo: string | null = null;

function session(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
}

/** 지금 대시보드 주소의 쿼리·해시를 기억한다(대시보드가 아니면 아무것도 안 함) */
export function rememberDashboard(loc: { pathname: string; search: string; hash: string }): void {
  if (loc.pathname !== DASHBOARD_PATH) return;
  memo = `${loc.search}${loc.hash}`;
  try {
    session()?.setItem(KEY, memo);
  } catch {
    /* 저장 못 해도 화면 메모리 값은 그대로 */
  }
}

/** 돌아갈 대시보드 주소(DASHBOARD_PATH — A01부터 '/pro' — + 기억한 쿼리·해시) */
export function dashboardReturnTo(): string {
  let s = memo;
  if (s === null) {
    try {
      s = session()?.getItem(KEY) ?? null;
    } catch {
      s = null;
    }
  }
  return `${DASHBOARD_PATH}${s ?? ''}`;
}
