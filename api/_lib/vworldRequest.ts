/**
 * P63-1 결정 B: 서버가 브이월드에 보내는 "등록 주소 알림" 방식 한 곳. WMS 중계(wmsRelay.ts)와 필지 조회(vworld.ts·parcelAt.ts)가 같이 쓴다.
 *
 * 브라우저가 직접 받는 배경 타일(WMTS)은 브라우저가 Referer를 붙여 통과하지만, 서버(Vercel 함수)에서 보내는 요청은 Referer가 없다.
 * 방식(mode)마다 칸 이름·머리글·domain 값 모양이 다르다(§1-3 시험표):
 *   a 지금 그대로(WMS `DOMAIN=`·`KEY=`, 데이터 API `domain=`, 머리글 없음)
 *   b WMS 칸 이름을 소문자 `domain=`
 *   c b + `Referer: {등록 주소}/`
 *   d c + `Origin: {등록 주소}`
 *   e d + domain 값에서 `https://`를 뺌
 *   f d + WMS 칸 이름을 모두 소문자(2D 데이터 API 사양처럼 `key`·`domain`)
 * 머리글·칸 값은 VWORLD_DOMAIN(없으면 운영 주소 — vworldDomain.ts resolveVworldDomain)에서 만든다. 키 값은 다루지 않는다.
 */

export type VworldMode = 'a' | 'b' | 'c' | 'd' | 'e' | 'f';
export const VWORLD_MODES: readonly VworldMode[] = ['a', 'b', 'c', 'd', 'e', 'f'];

/** 운영이 쓰는 방식(§1-3 시험 결과로 정함 — REPORT_P63-1.md) */
export const ACTIVE_VWORLD_MODE: VworldMode = 'a';

export interface VworldAuth {
  /** WMS·데이터 API의 domain 칸에 넣을 값 */
  domain: string;
  /** WMS 칸 이름을 모두 소문자로 쓸지(f) */
  wmsLowerAll: boolean;
  /** WMS의 domain 칸 이름 */
  wmsDomainParam: 'DOMAIN' | 'domain';
  /** 요청 머리글(Referer·Origin) */
  headers: Record<string, string>;
}

/** 'https://a.b/c/' · 'a.b' → 'https://a.b'(경로·끝 '/' 제거). 모양이 틀리면 null */
export function originOf(domain: string): string | null {
  const s = domain.trim();
  if (!s) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    return `${u.protocol}//${u.host}`;
  } catch {
    return null;
  }
}

export function vworldAuth(domain: string, mode: VworldMode = ACTIVE_VWORLD_MODE): VworldAuth {
  const origin = originOf(domain);
  const withHeaders = mode === 'c' || mode === 'd' || mode === 'e' || mode === 'f';
  const withOrigin = mode === 'd' || mode === 'e' || mode === 'f';
  const headers: Record<string, string> = {};
  if (withHeaders && origin) headers.Referer = `${origin}/`;
  if (withOrigin && origin) headers.Origin = origin;
  const value = mode === 'e' && origin ? origin.replace(/^https?:\/\//i, '') : domain.trim();
  return {
    domain: value,
    wmsLowerAll: mode === 'f',
    wmsDomainParam: mode === 'a' ? 'DOMAIN' : 'domain',
    headers,
  };
}
