/**
 * A13-2a `POST /api/feedback` — 테스터 의견 저장(테스터만, 아니면 403 — H-62b와 상관없이). 본문 {route, kind, body}만.
 * 순서: 서버 켜짐(503) → 로그인(401) → 테스터(403 TESTER_ONLY) → 본문(400 BAD_BODY, 칸 이름만) → 시간당 20회(429 RATE_LIMITED) → 가려 저장(201 {ok}).
 * 본문의 전화번호·이메일 모양은 `[가림]`으로 바꿔 저장한다. 본문·경로는 로그에 넣지 않는다.
 * `GET /api/ops/feedback` — 운영자만(아니면 404), 최근 200건(사용자 id 없이).
 */
import { cleanRoute, FEEDBACK_KINDS, FEEDBACK_MAX, FEEDBACK_PER_HOUR, maskFeedbackBody } from '../../shared/feedback';
import { fail, json, readJson } from '../http';
import { authenticate, type ServerDeps } from './common';
import { hitLimit } from '../rateLimit';

export const FEEDBACK_LIST_LIMIT = 200;

export async function handleFeedback(req: Request, deps: ServerDeps): Promise<Response> {
  if (req.method !== 'POST') return fail(405, 'METHOD_NOT_ALLOWED');
  const a = await authenticate(req, deps);
  if (!a.ok) return a.res;
  const { db, user } = a;
  if (!(await db.isTester(user))) {
    deps.log('feedback', { status: 403 });
    return fail(403, 'TESTER_ONLY');
  }
  const body = await readJson(req);
  if (!body.ok) return body.res;
  const b = body.value as Record<string, unknown> | null;
  if (!b || typeof b !== 'object' || Array.isArray(b)) return fail(400, 'BAD_BODY', { fields: ['(본문)'] });
  const bad: string[] = Object.keys(b).filter((k) => !['route', 'kind', 'body'].includes(k));
  const route = cleanRoute(b.route);
  if (!route) bad.push('route');
  if (typeof b.kind !== 'string' || !(FEEDBACK_KINDS as readonly string[]).includes(b.kind)) bad.push('kind');
  const text = typeof b.body === 'string' ? b.body.trim() : '';
  if (!text || text.length > FEEDBACK_MAX) bad.push('body');
  if (bad.length) return fail(400, 'BAD_BODY', { fields: [...new Set(bad)].sort() });

  const rl = await hitLimit(deps, { feature: 'feedback', userId: user.id, limit: FEEDBACK_PER_HOUR, windowSec: 3600, dbCount: (since) => db.countFeedbackSince(user.id, since), audit: (a) => db.audit(null, a, null) });
  if (!rl.ok) {
    deps.log('feedback', { status: 429 });
    return fail(429, 'RATE_LIMITED');
  }
  await db.insertFeedback({ user_id: user.id, route: route!, kind: b.kind as string, body: maskFeedbackBody(text) });
  deps.log('feedback', { status: 201 });
  return json(201, { ok: true });
}

export async function handleOpsFeedback(req: Request, deps: ServerDeps): Promise<Response> {
  if (req.method !== 'GET') return fail(405, 'METHOD_NOT_ALLOWED');
  const a = await authenticate(req, deps);
  if (!a.ok) return a.res;
  if (!(await a.db.isOperator(a.user.id))) return fail(404, 'NOT_FOUND');
  const rows = await a.db.listFeedback(FEEDBACK_LIST_LIMIT);
  deps.log('ops.feedback', { status: 200, n: rows.length });
  return json(200, { feedback: rows });
}
