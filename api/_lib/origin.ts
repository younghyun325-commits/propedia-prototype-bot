/**
 * P42f 기준 주소(origin) 한 곳. 조건 링크 앞부분·연결 코드 앱 주소·서버의 자료 받기·브이월드 domain 기본값이 모두 이 함수를 쓴다.
 * 이 파일은 src/를 import하지 않는다(Vercel이 api/ 파일을 따로 바꿔 실행해도 혼자 읽히게, P27). 비밀 값은 다루지 않는다.
 *
 * 순서(purpose 'link' — 사용자가 누를 링크):
 *   1. PUBLIC_ORIGIN(사람이 넣은 운영 주소)
 *   2. VERCEL_PROJECT_PRODUCTION_URL(Vercel이 주는 운영 도메인, https:// 붙임) — 미리보기 배포에서 만든 링크도 운영 사이트로 가게(미리보기는 로그인 보호에 막힐 수 있음)
 *   3. VERCEL_URL(지금 배포 주소, https:// 붙임)
 *   4. DEFAULT_PUBLIC_ORIGIN
 * purpose 'data'(서버가 배포 자료를 HTTP로 받을 때)는 2와 3을 바꾼다: 같은 배포 안의 파일이 가장 정확하다.
 */

/** 운영 주소 기본값(2026-11-22 접속으로 이 앱인지 확인 — 제목·/api/mcp 405·/api/connect/status) */
export const DEFAULT_PUBLIC_ORIGIN = 'https://propedia-prototype-mcp.vercel.app';

export type OriginPurpose = 'link' | 'data';

export interface OriginEnv {
  PUBLIC_ORIGIN?: string | null;
  VERCEL_PROJECT_PRODUCTION_URL?: string | null;
  VERCEL_URL?: string | null;
}

/** 끝 '/' 제거, 앞에 https:// 없으면 붙임. 빈 값이면 null */
export function normalizeOrigin(v: string | null | undefined): string | null {
  const s = (v ?? '').trim().replace(/\/+$/, '');
  if (!s) return null;
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

const procEnv = (): OriginEnv => {
  const p = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return p?.env ?? {};
};

/** P42g 어느 값에서 왔는지(진단용, 비밀 아님) */
export type OriginSource = 'PUBLIC_ORIGIN' | 'VERCEL_PROJECT_PRODUCTION_URL' | 'VERCEL_URL' | 'default';

export function getPublicOriginInfo(purpose: OriginPurpose, env: OriginEnv = procEnv()): { origin: string; source: OriginSource } {
  const pub: [OriginSource, string | null] = ['PUBLIC_ORIGIN', normalizeOrigin(env.PUBLIC_ORIGIN)];
  const prod: [OriginSource, string | null] = ['VERCEL_PROJECT_PRODUCTION_URL', normalizeOrigin(env.VERCEL_PROJECT_PRODUCTION_URL)];
  const here: [OriginSource, string | null] = ['VERCEL_URL', normalizeOrigin(env.VERCEL_URL)];
  const order = purpose === 'link' ? [pub, prod, here] : [pub, here, prod];
  const hit = order.find(([, o]) => !!o);
  return hit ? { origin: hit[1]!, source: hit[0] } : { origin: DEFAULT_PUBLIC_ORIGIN, source: 'default' };
}

export function getPublicOrigin(purpose: OriginPurpose, env: OriginEnv = procEnv()): string {
  return getPublicOriginInfo(purpose, env).origin;
}
