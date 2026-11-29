/**
 * P63-2b 결정 A — 같은 앱이 옛 Vercel 주소에서도 열린다(같은 저장소 main을 자동 배포, docs/review/VERCEL_PROJECTS.md).
 *  - 모든 페이지: <link rel="canonical">을 기준 주소(운영) + 지금 경로로 둔다.
 *  - 접속한 주소가 기준 주소와 다르고 **알려진 옛 주소 목록**에 있을 때만: <meta name="robots" content="noindex"> + 맨 위 안내 한 줄.
 *  - 자동 이동(리디렉션)은 하지 않는다(옛 주소에 연결된 MCP 사용자가 있을 수 있음 — 영현 결정).
 *  - 미리보기(*-git-*.vercel.app 등)·localhost는 목록에 없으니 안내·noindex가 없다.
 * 기준 주소는 VITE_PUBLIC_ORIGIN(비밀 값 아님) → 없으면 CANONICAL_ORIGIN_DEFAULT(= api/_lib/origin DEFAULT_PUBLIC_ORIGIN, 테스트가 같게 고정).
 * 옛 주소 프로젝트에는 VITE_PUBLIC_ORIGIN이 없어도 기본값이 운영 주소라 맞다.
 */

/** api/_lib/origin.ts DEFAULT_PUBLIC_ORIGIN과 같은 값(src는 api/_lib를 가져오지 않는다 — P14). */
export const CANONICAL_ORIGIN_DEFAULT = 'https://propedia-prototype-mcp.vercel.app';

/** 같은 앱을 내보내는 옛 Vercel 주소(호스트 이름). 늘리려면 여기 한 곳. */
export const LEGACY_HOSTS: readonly string[] = [
  'propedia-prototype-front.vercel.app',
  'younghyun325-commits-propedia-proto.vercel.app',
];

export const LEGACY_NOTICE_TEXT = '이 주소는 예전 주소예요. 새 주소에서 최신 정보를 보세요.';
export const LEGACY_NOTICE_LINK = '새 주소로 가기';

export function canonicalOrigin(env: string | undefined = import.meta.env?.VITE_PUBLIC_ORIGIN as string | undefined): string {
  const s = (env ?? '').trim().replace(/\/+$/, '');
  return /^https?:\/\//i.test(s) ? s : CANONICAL_ORIGIN_DEFAULT;
}

function hostOf(origin: string): string {
  try {
    return new URL(origin).hostname.toLowerCase();
  } catch {
    return '';
  }
}

/** 옛 주소인가: 기준 주소와 다르고 목록에 있음 */
export function isLegacyHost(hostname: string, canonical: string = canonicalOrigin()): boolean {
  const h = hostname.toLowerCase();
  if (!h || h === hostOf(canonical)) return false;
  return LEGACY_HOSTS.includes(h);
}

/** canonical 주소: 기준 주소 + 경로(쿼리·해시 없음) */
export function canonicalHref(pathname: string, canonical: string = canonicalOrigin()): string {
  const p = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${canonical}${p}`;
}

/** 안내 줄의 새 주소 링크: 기준 주소 + 경로·쿼리·해시(해시는 서버로 가지 않음) */
export function newAddressHref(loc: { pathname: string; search: string; hash: string }, canonical: string = canonicalOrigin()): string {
  return `${canonicalHref(loc.pathname, canonical)}${loc.search}${loc.hash}`;
}

/** <head>에 canonical(늘)·robots noindex(옛 주소만)를 넣거나 고친다. 같은 요소를 다시 쓴다. */
export function applyHostMeta(
  doc: Document = document,
  loc: { hostname: string; pathname: string } = window.location,
  canonical: string = canonicalOrigin(),
): void {
  let link = doc.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = doc.createElement('link');
    link.rel = 'canonical';
    doc.head.appendChild(link);
  }
  link.href = canonicalHref(loc.pathname, canonical);
  const legacy = isLegacyHost(loc.hostname, canonical);
  let robots = doc.head.querySelector<HTMLMetaElement>('meta[name="robots"][data-host-meta]');
  if (legacy && !robots) {
    robots = doc.createElement('meta');
    robots.name = 'robots';
    robots.setAttribute('data-host-meta', '');
    robots.content = 'noindex';
    doc.head.appendChild(robots);
  } else if (!legacy && robots) {
    robots.remove();
  }
}
