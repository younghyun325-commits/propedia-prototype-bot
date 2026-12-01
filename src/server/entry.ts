/**
 * A08 서버 묶음 입구(`npm run build:server` → api/_lib/serverBundle.js). Vercel은 api/*.ts에서 src/를 import하지 못해 MCP처럼 한 파일로 묶는다(D341).
 * 경로: me(GET /api/me) · check-create(POST /api/check/create) · ops-call-result(POST /api/ops/call-result).
 * SERVER_ENABLED가 'true'가 아니거나 Supabase 키가 없으면 모든 경로 503 SERVER_DISABLED. H-62b 전에는 테스터만 쓰기(H62B_APPROVED — 코드 상수).
 */
import { H62B_APPROVED } from './config/gates';
import { supabaseDb } from './db';
import { handleMe } from './handlers/me';
import { handleCheckCreate } from './handlers/checkCreate';
import type { ServerDeps } from './handlers/common';
import { fail } from './http';
import { serverLog } from './log';
import { serverEnabled, supabaseAdminFrom, type ServerEnv } from './supabaseAdmin';

export type ServerRoute = 'me' | 'check-create' | 'ops-call-result';

export function depsFromEnv(env: ServerEnv): ServerDeps {
  const admin = serverEnabled(env) ? supabaseAdminFrom(env) : null;
  return { db: admin ? supabaseDb(admin) : null, now: () => new Date(), log: serverLog, h62bApproved: H62B_APPROVED };
}

export async function handleServerRoute(req: Request, route: ServerRoute, deps: ServerDeps): Promise<Response> {
  try {
    if (route === 'me') return await handleMe(req, deps);
    if (route === 'check-create') return await handleCheckCreate(req, deps);
    return fail(404, 'NOT_FOUND');
  } catch {
    deps.log(`route ${route}`, { status: 500 });
    return fail(500, 'SERVER_ERROR');
  }
}

export function handleServerFromEnv(req: Request, env: ServerEnv, route: ServerRoute): Promise<Response> {
  return handleServerRoute(req, route, depsFromEnv(env));
}
