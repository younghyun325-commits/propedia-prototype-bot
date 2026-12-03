/**
 * DS8(D513) 지운 주소 → 새 화면 넘기기 표 한 곳(replace). `/pro`(예전 투자 지도)·옛 분석 흐름(`/analyze/…`)·옛 설정(`/settings…`)·용어 사전(`/glossary`)을 지웠다.
 * - 단지를 고른 지도 주소(`sel=cx:<단지 id>`)는 `/list?c=<url_id>`로 바꿔 넘긴다. 그 밖의 지도 쿼리(동·레이어·줌 등)는 새 화면에 뜻이 없어 버린다.
 * - 조건 링크(`#c=…`, MCP·공유)·목적 해시(`#purpose=…`)는 `/import`(가져오기 — 링크 붙여 넣기를 읽음)로 해시째 보낸다.
 * - `/`에 옛 지도·조건 링크 매개변수가 붙어 오면 같은 규칙. 매개변수가 없으면 새 홈.
 * 순수 함수·상수만(라우터·테스트가 같이 쓴다). 지도 코드를 가져오지 않는다(첫 화면 묶음).
 */
import { toUrlId } from '../../domain/complexId';

export interface LegacyRedirectRow {
  /** 지운 주소(라우터 경로 모양, `*`는 그 아래 모두) */
  from: string;
  /** 넘어갈 새 화면 */
  to: string;
}

export interface Target {
  pathname: string;
  search: string;
  hash: string;
}

/** 지운 주소 → 가장 가까운 새 화면 */
export const LEGACY_REDIRECTS: readonly LegacyRedirectRow[] = [
  // 예전 투자 지도(대시보드·설정·S14~S17) — 지시대로 `/pro` 아래는 모두 지도·목록으로
  { from: '/pro', to: '/list' },
  { from: '/pro/*', to: '/list' },
  // 더 옛 주소(A01 전): 설정·분석 흐름 S01~S17
  { from: '/settings', to: '/profile' },
  { from: '/settings/*', to: '/profile' },
  { from: '/analyze/conditions', to: '/profile' },
  { from: '/analyze/funding', to: '/profile' },
  { from: '/analyze/funding/*', to: '/profile' },
  { from: '/analyze/opportunity', to: '/profile' },
  { from: '/analyze/required-return', to: '/profile' },
  { from: '/analyze/regions', to: '/list' },
  { from: '/analyze/map', to: '/list' },
  { from: '/analyze/favorites', to: '/watch' },
  { from: '/analyze/agents', to: '/list' },
  { from: '/analyze/call-prep', to: '/me' },
  { from: '/analyze/call-log', to: '/me' },
  // 용어 사전(전문 용어는 열린 더보기 안에서만 — D412)
  { from: '/glossary', to: '/' },
];

/** 해시로 오는 조건 링크(`#c=…`, P41)·목적(`#purpose=…`, P53) */
const LINK_HASH_RE = /^#(?:c|purpose)=/;
/** 지도에서 고른 단지(`sel=cx:<단지 id>`) */
const SEL_COMPLEX_RE = /^cx:(.+)$/;

/** 순수: 지운 주소로 들어온 쿼리·해시를 새 화면 주소로 */
export function legacyRedirectTarget(row: LegacyRedirectRow, search: string, hash: string): Target {
  if (LINK_HASH_RE.test(hash)) return { pathname: '/import', search: '', hash };
  const sel = new URLSearchParams(search).get('sel');
  const m = sel ? SEL_COMPLEX_RE.exec(sel) : null;
  const urlId = m && m[1] ? toUrlId(m[1]) : null;
  if (urlId && row.to === '/list') return { pathname: '/list', search: `?c=${encodeURIComponent(urlId)}`, hash: '' };
  return { pathname: row.to, search: '', hash: '' };
}

/** `/`로 들어와도 넘길 옛 지도·조건 링크 쿼리 키(옛 `/pro` 지도 상태 + 목적) */
export const ROOT_LEGACY_QUERY_KEYS: readonly string[] = ['bjd', 'd', 'cp', 'ai', 'layers', 'base', 'sel', 'c', 'z', 'v', 'fv', 'purpose'];

/** 순수: `/`에 붙은 매개변수가 옛 지도·조건 링크 것이면 넘길 곳, 아니면 null(새 홈) */
export function rootRedirectTarget(search: string, hash: string): Target | null {
  const q = new URLSearchParams(search);
  const hasKey = ROOT_LEGACY_QUERY_KEYS.some((k) => q.has(k));
  if (!hasKey && !LINK_HASH_RE.test(hash)) return null;
  return legacyRedirectTarget({ from: '/', to: '/list' }, search, hash);
}
