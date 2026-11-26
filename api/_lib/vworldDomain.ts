/**
 * P52 D175 브이월드 `domain` 값 한 곳: WMS 중계(/api/wms)와 필지 조회(/api/parcel-at)가 같은 규칙을 쓴다.
 * `VWORLD_DOMAIN`(키에 등록한 서비스 URL)이 비어 있지 않으면 그 값, 없으면 운영 주소(getPublicOrigin('link')). 새 환경 변수는 없다.
 * 응답에는 도메인 값이 아니라 출처만 `x-propedia-domain-source: env | origin`으로 붙인다(P51S 진단 헤더 규칙 — 값은 응답·로그에 넣지 않음).
 */
import { getPublicOrigin } from './origin.js';

export type VworldDomainSource = 'env' | 'origin';
export const DOMAIN_SOURCE_HEADER = 'x-propedia-domain-source';

/** 환경변수 값 정리(원본 env_key: 따옴표·공백·'이름=' 접두어 떼기). 값은 어디에도 출력하지 않는다 */
export function cleanEnv(v: string | undefined | null): string {
  let x = (v ?? '').trim();
  const m = /^[A-Z_]+=/.exec(x);
  if (m) x = x.slice(m[0].length);
  return x.trim().replace(/^['"]|['"]$/g, '').trim();
}

/** VWORLD_DOMAIN 원래 값(없으면 undefined) → 보낼 domain과 출처 */
export function resolveVworldDomain(raw: string | null | undefined): { domain: string; source: VworldDomainSource } {
  const v = cleanEnv(raw);
  return v ? { domain: v, source: 'env' } : { domain: getPublicOrigin('link'), source: 'origin' };
}

export const domainSourceHeaders = (source: VworldDomainSource): Record<string, string> => ({ [DOMAIN_SOURCE_HEADER]: source });
