/**
 * A13p-2 `GET /api/health` — 배포 뒤 점검용. 돌려주는 것은 { ok, serverEnabled, provider, bundleVersion, build(DS7 — 커밋 앞 7자리) }뿐.
 * 비밀·환경 변수 값·주소·키 존재 여부 밖의 정보는 넣지 않는다(provider는 이름 fake | toss | blocked만).
 */
import { json } from './http';
import { providerName } from './pay/provider';
import { serverEnabled, supabaseAdminFrom, type ServerEnv } from './supabaseAdmin';

declare const __SERVER_BUNDLE_VERSION__: string | undefined;
/** 서버 묶음 원본 해시 앞 12자리(build:server define). 묶지 않고 돌리면(시험·개발 서버) 'dev' */
export const SERVER_BUNDLE_VERSION: string = typeof __SERVER_BUNDLE_VERSION__ === 'string' ? __SERVER_BUNDLE_VERSION__ : 'dev';

/**
 * DS7 P0(D429) 배포된 커밋 앞 7자리 — Vercel이 주는 `VERCEL_GIT_COMMIT_SHA`에서만, 16진수 7자 이상이 아니면 'local'.
 * 다른 환경 변수 값·이름은 응답에 넣지 않는다.
 */
export function buildOf(env: ServerEnv): string {
  const v = env.VERCEL_GIT_COMMIT_SHA ?? '';
  return /^[0-9a-f]{7,40}$/i.test(v) ? v.slice(0, 7).toLowerCase() : 'local';
}

export function healthBody(env: ServerEnv) {
  return {
    ok: true as const,
    serverEnabled: serverEnabled(env) && supabaseAdminFrom(env) !== null,
    provider: providerName(env),
    bundleVersion: SERVER_BUNDLE_VERSION,
    build: buildOf(env),
  };
}

export function handleHealth(req: Request, env: ServerEnv): Response {
  if (req.method !== 'GET' && req.method !== 'HEAD') return json(405, { error: 'METHOD_NOT_ALLOWED' });
  return json(200, healthBody(env));
}
