/**
 * P42f 기준 주소(origin) 한 곳. 조건 링크 앞부분·연결 코드 앱 주소·서버의 자료 받기·브이월드 domain 기본값이 모두 이 함수를 쓴다.
 * 이 파일은 src/를 import하지 않는다(Vercel이 api/ 파일을 따로 바꿔 실행해도 혼자 읽히게, P27). 비밀 값은 다루지 않는다.
 *
 * A01 C-1 (D269): 환경 변수 이름은 `PUBLIC_SITE_URL` 하나(옛 `PUBLIC_ORIGIN`은 읽지 않음). **원본 운영 주소로 대체하지 않는다.**
 * 순서(purpose 'link' — 사용자가 누를 링크):
 *   1. PUBLIC_SITE_URL(사람이 넣은 사이트 주소)
 *   2. VERCEL_PROJECT_PRODUCTION_URL(Vercel이 주는 운영 도메인, https:// 붙임)
 *   3. VERCEL_URL(지금 배포 주소 — 미리보기, https:// 붙임)
 *   4. DEFAULT_PUBLIC_ORIGIN = 로컬 개발 주소(api/_lib/ports.ts, D270)
 * purpose 'data'(서버가 배포 자료를 HTTP로 받을 때)는 2와 3을 바꾼다: 같은 배포 안의 파일이 가장 정확하다.
 */
import { LOCAL_SITE_URL } from './ports.js';

/** 주소 기본값 — 설정이 하나도 없을 때(로컬 개발). 운영 주소를 코드에 두지 않는다(D269) */
export const DEFAULT_PUBLIC_ORIGIN = LOCAL_SITE_URL;

export type OriginPurpose = 'link' | 'data';

export interface OriginEnv {
  PUBLIC_SITE_URL?: string | null;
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
export type OriginSource = 'PUBLIC_SITE_URL' | 'VERCEL_PROJECT_PRODUCTION_URL' | 'VERCEL_URL' | 'default';

export function getPublicOriginInfo(purpose: OriginPurpose, env: OriginEnv = procEnv()): { origin: string; source: OriginSource } {
  const pub: [OriginSource, string | null] = ['PUBLIC_SITE_URL', normalizeOrigin(env.PUBLIC_SITE_URL)];
  const prod: [OriginSource, string | null] = ['VERCEL_PROJECT_PRODUCTION_URL', normalizeOrigin(env.VERCEL_PROJECT_PRODUCTION_URL)];
  const here: [OriginSource, string | null] = ['VERCEL_URL', normalizeOrigin(env.VERCEL_URL)];
  const order = purpose === 'link' ? [pub, prod, here] : [pub, here, prod];
  const hit = order.find(([, o]) => !!o);
  return hit ? { origin: hit[1]!, source: hit[0] } : { origin: DEFAULT_PUBLIC_ORIGIN, source: 'default' };
}

export function getPublicOrigin(purpose: OriginPurpose, env: OriginEnv = procEnv()): string {
  return getPublicOriginInfo(purpose, env).origin;
}
