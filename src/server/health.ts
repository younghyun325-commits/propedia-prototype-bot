/**
 * A13p-2 `GET /api/health` — 배포 뒤 점검용. 돌려주는 것은 { ok, serverEnabled, provider, bundleVersion }뿐.
 * 비밀·환경 변수 값·주소·키 존재 여부 밖의 정보는 넣지 않는다(provider는 이름 fake | toss | blocked만).
 */
import { json } from './http';
import { providerName } from './pay/provider';
import { serverEnabled, supabaseAdminFrom, type ServerEnv } from './supabaseAdmin';

declare const __SERVER_BUNDLE_VERSION__: string | undefined;
/** 서버 묶음 원본 해시 앞 12자리(build:server define). 묶지 않고 돌리면(시험·개발 서버) 'dev' */
export const SERVER_BUNDLE_VERSION: string = typeof __SERVER_BUNDLE_VERSION__ === 'string' ? __SERVER_BUNDLE_VERSION__ : 'dev';

export function healthBody(env: ServerEnv) {
  return {
    ok: true as const,
    serverEnabled: serverEnabled(env) && supabaseAdminFrom(env) !== null,
    provider: providerName(env),
    bundleVersion: SERVER_BUNDLE_VERSION,
  };
}

export function handleHealth(req: Request, env: ServerEnv): Response {
  if (req.method !== 'GET' && req.method !== 'HEAD') return json(405, { error: 'METHOD_NOT_ALLOWED' });
  return json(200, healthBody(env));
}
