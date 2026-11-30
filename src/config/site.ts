/**
 * A01 C-1 (D269) 브라우저 쪽 사이트 기준 주소 한 곳: `VITE_PUBLIC_SITE_URL`(비밀 값 아님) → 없으면 지금 창의 origin(미리보기·로컬).
 * 서버·MCP는 같은 규칙의 `PUBLIC_SITE_URL`(api/_lib/origin.ts — src는 api/_lib를 가져오지 않는다, P14).
 * **원본 운영 주소로 대체하지 않는다**(tests/pivot/no-legacy-host.test.ts). 옛 이름 `VITE_PUBLIC_ORIGIN`은 읽지 않는다.
 */

/** 끝 '/' 제거, http(s)로 시작하지 않으면 null */
export function cleanSiteUrl(v: string | null | undefined): string | null {
  const s = (v ?? '').trim().replace(/\/+$/, '');
  return /^https?:\/\//i.test(s) ? s : null;
}

/** 순수: 환경 변수 값 → 창 origin 순. 둘 다 없으면 ''(브라우저 밖) */
export function siteUrlFrom(envUrl: string | null | undefined, windowOrigin: string | null | undefined): string {
  return cleanSiteUrl(envUrl) ?? cleanSiteUrl(windowOrigin) ?? '';
}

/** import.meta.env는 Vite(앱·테스트)에만 있다 — 화면 검사 스크립트(tsx)가 읽어도 깨지지 않게 ?. */
export function getSiteUrl(
  envUrl: string | undefined = import.meta.env?.VITE_PUBLIC_SITE_URL as string | undefined,
  windowOrigin: string | undefined = typeof window === 'undefined' ? undefined : window.location.origin,
): string {
  return siteUrlFrom(envUrl, windowOrigin);
}
