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

/**
 * P63-1 §1-2 환경 변수 상태(참·거짓만). 값·해시·길이는 넣지 않는다 — /api/map-config 응답 `vworld_status`.
 * 공개 응답에 두는 판단: 네 값은 "설정이 맞는지"만 말하고 키·주소를 추측할 실마리가 없다(키가 같은지 여부는 키 공간을 줄이지 않음).
 * P63 본작업에서 공개 응답에 계속 둘지 다시 본다(PLAN_v5.3).
 */
export interface VworldEnvStatus {
  vworld_domain_set: boolean;
  vworld_domain_matches_origin: boolean;
  vworld_domain_has_scheme: boolean;
  vworld_keys_same: boolean;
  public_origin_set: boolean;
}
const trimOrigin = (v: string) => v.trim().replace(/\/+$/, '');
export function vworldEnvStatus(env: Record<string, string | undefined>): VworldEnvStatus {
  const dom = cleanEnv(env.VWORLD_DOMAIN);
  const pub = cleanEnv(env.PUBLIC_SITE_URL);
  const wmts = cleanEnv(env.VWORLD_WMTS_KEY);
  const api = cleanEnv(env.VWORLD_API_KEY);
  return {
    vworld_domain_set: dom !== '',
    vworld_domain_matches_origin: dom !== '' && pub !== '' && trimOrigin(dom) === trimOrigin(pub),
    vworld_domain_has_scheme: /^https:\/\//i.test(dom),
    vworld_keys_same: wmts !== '' && wmts === api,
    public_origin_set: pub !== '',
  };
}

export const domainSourceHeaders =(source: VworldDomainSource): Record<string, string> => ({ [DOMAIN_SOURCE_HEADER]: source });
