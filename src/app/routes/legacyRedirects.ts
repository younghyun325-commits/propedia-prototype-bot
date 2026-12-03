/**
 * A01 D (D268) 옛 주소 → `/pro` 이동 표 한 곳. 화면 파일은 옮기지 않고 주소만 바꿨다.
 * - 옛 설정·S14~S17 주소는 **한 번에** 최종 주소로 보낸다(두 번 넘어가지 않게, 쿼리 `?`·해시 `#` 유지).
 * - 숨긴 S01~S13 주소(`/analyze/…`)는 config/home.ts `hiddenRouteTarget`이 바로 `/pro`·`/pro/settings/…`로 보낸다(HiddenRedirect).
 * - `/`에 조건·공유·목적·지도 매개변수가 붙어 오면 `/pro`로 같은 값을 붙여 보낸다. 매개변수가 없으면 새 시작 화면.
 * 순수 함수·상수만(라우터·테스트가 같이 쓴다). 지도 코드를 가져오지 않는다(첫 화면 묶음).
 */
import { PRO_PREFIX, SETTINGS_BASE, type Target } from '../../config/home';

export interface LegacyRedirectRow {
  /** 옛 주소(라우터 경로 모양, `:menu`는 그대로 옮김) */
  from: string;
  /** 새 주소 */
  to: string;
}

/** 옛 주소 → 새 주소(라우터가 이 표로 경로를 만든다). S14~S17 새 주소는 src/screens.ts와 같다(테스트) */
export const LEGACY_REDIRECTS: readonly LegacyRedirectRow[] = [
  { from: '/settings', to: `${SETTINGS_BASE}/funding` },
  { from: '/settings/:menu', to: `${SETTINGS_BASE}/:menu` },
  { from: '/analyze/favorites', to: `${PRO_PREFIX}/analyze/favorites` },
  { from: '/analyze/agents', to: `${PRO_PREFIX}/analyze/agents` },
  { from: '/analyze/call-prep', to: `${PRO_PREFIX}/analyze/call-prep` },
  { from: '/analyze/call-log', to: `${PRO_PREFIX}/analyze/call-log` },
  // `/pro/settings`(메뉴 없음)도 바로 기본 메뉴로
  { from: `${SETTINGS_BASE}`, to: `${SETTINGS_BASE}/funding` },
];

/** 순수: 표의 `to`에 경로 매개변수(:menu)를 채우고 쿼리·해시를 붙인다 */
export function legacyRedirectTarget(row: LegacyRedirectRow, params: Readonly<Record<string, string | undefined>>, search: string, hash: string): Target {
  const pathname = row.to.replace(/:([A-Za-z]+)/g, (_, k: string) => encodeURIComponent(params[k] ?? ''));
  return { pathname, search, hash };
}

/**
 * `/`로 들어와도 `/pro`(기존 투자 지도)로 보낼 쿼리 키 — 지도 상태(features/map/state/url.ts S13_URL_KEYS와 같은 목록, 테스트가 확인)
 * + 목적(`purpose`, P53) + 검사 표시(`debug`·`rt`). 지도 코드를 첫 화면 묶음에 넣지 않으려고 목록을 여기 둔다.
 */
export const PRO_HOME_QUERY_KEYS: readonly string[] = ['bjd', 'd', 'cp', 'ai', 'layers', 'base', 'sel', 'c', 'z', 'v', 'fv', 'purpose', 'debug', 'rt'];
/** 해시로 오는 조건 링크(`#c=…`, P41)·목적(`#purpose=…`, P53) */
const PRO_HOME_HASH_RE = /^#(?:c|purpose)=/;

/** 순수: `/`에 붙은 매개변수가 기존 지도·조건 링크 것이면 `/pro`로(같은 값 그대로), 아니면 null(새 시작 화면) */
export function rootRedirectTarget(search: string, hash: string): Target | null {
  const q = new URLSearchParams(search);
  const hasKey = PRO_HOME_QUERY_KEYS.some((k) => q.has(k));
  if (!hasKey && !PRO_HOME_HASH_RE.test(hash)) return null;
  return { pathname: PRO_PREFIX, search, hash };
}
