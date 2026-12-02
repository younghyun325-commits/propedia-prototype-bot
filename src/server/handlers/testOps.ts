/**
 * A13d-3 팀원 테스트 운영 API.
 *
 * `POST /api/test-event` {session_id, event, route} — 테스터만.
 *  순서: 기간(서울 날짜 > TEST_EVENTS_UNTIL → 410 TEST_PERIOD_OVER, 기본 2027-01-10, 환경 변수로 앞당기기만) → 로그인(401) → 테스터(403 TESTER_ONLY)
 *  → 본문(400 BAD_BODY — 허용 목록 밖 이벤트·세션 id 모양·경로) → 1분 30개(429) → 저장(201). 값·금액·입력 내용은 받지 않는다(칸 세 개만).
 *
 * `POST /api/invite/redeem` {code} — 로그인만(테스터 아님도 됨 — 초대 코드로 테스터가 되는 길).
 *  순서: 로그인(401) → 본문(400 BAD_BODY) → 시간당 5회(429, 시도마다 audit `invite.attempt`) → 이미 테스터(409 ALREADY_TESTER, 코드 안 씀)
 *  → 코드 해시로 한 번에 표시(쓰지 않았고 만료 전, 아니면 400 INVALID_CODE — 틀림·만료·사용됨을 구분하지 않음) → testers에 카카오 id(없으면 이메일) → 201.
 *  **초대 코드 없이 testers에 넣는 서버 경로는 이것뿐**(H62B_APPROVED=false 유지 — S3, tests/a13d/test-ops가 고정). 코드 원문은 로그·저장에 없음.
 */
import { INVITE_PER_HOUR, inviteHash, normalizeInvite } from '../../shared/invite';
import { isSessionId, isTestEvent, TEST_EVENTS_PER_MIN, testEventsOpen } from '../../shared/testEvents';
import { cleanRoute } from '../../shared/feedback';
import { fail, json, readJson } from '../http';
import { kakaoSubsOf } from '../identity';
import { hitLimit } from '../rateLimit';
import { authenticate, type ServerDeps } from './common';

export async function handleTestEvent(req: Request, deps: ServerDeps): Promise<Response> {
  if (req.method !== 'POST') return fail(405, 'METHOD_NOT_ALLOWED');
  if (!testEventsOpen(deps.now(), deps.testEventsUntil ?? '2027-01-10')) return fail(410, 'TEST_PERIOD_OVER');
  const a = await authenticate(req, deps);
  if (!a.ok) return a.res;
  const { db, user } = a;
  if (!(await db.isTester(user))) {
    deps.log('test-event', { status: 403 });
    return fail(403, 'TESTER_ONLY');
  }
  const body = await readJson(req);
  if (!body.ok) return body.res;
  const b = body.value as Record<string, unknown> | null;
  if (!b || typeof b !== 'object' || Array.isArray(b)) return fail(400, 'BAD_BODY', { fields: ['(본문)'] });
  const bad = Object.keys(b).filter((k) => !['session_id', 'event', 'route'].includes(k));
  if (!isSessionId(b.session_id)) bad.push('session_id');
  if (!isTestEvent(b.event)) bad.push('event');
  const route = cleanRoute(b.route);
  if (!route) bad.push('route');
  if (bad.length) return fail(400, 'BAD_BODY', { fields: [...new Set(bad)].sort() });
  const rl = await hitLimit(deps, { feature: 'event', userId: user.id, limit: TEST_EVENTS_PER_MIN, windowSec: 60, dbCount: (since) => db.countTestEventsSince(user.id, since), audit: (x) => db.audit(null, x, null) });
  if (!rl.ok) return fail(429, 'RATE_LIMITED');
  await db.insertTestEvent({ user_id: user.id, session_id: b.session_id as string, event: b.event as string, route: route! });
  return json(201, { ok: true });
}

export async function handleInviteRedeem(req: Request, deps: ServerDeps): Promise<Response> {
  if (req.method !== 'POST') return fail(405, 'METHOD_NOT_ALLOWED');
  const a = await authenticate(req, deps);
  if (!a.ok) return a.res;
  const { db, user } = a;
  const body = await readJson(req);
  if (!body.ok) return body.res;
  const b = body.value as Record<string, unknown> | null;
  const code = b && typeof b === 'object' && !Array.isArray(b) && Object.keys(b).every((k) => k === 'code') ? normalizeInvite(b.code) : null;
  if (!code) return fail(400, 'BAD_BODY', { fields: ['code'] });
  const now = deps.now();
  const rl = await hitLimit(deps, {
    feature: 'invite',
    userId: user.id,
    limit: INVITE_PER_HOUR,
    windowSec: 3600,
    dbCount: (since) => db.countAuditSince(user.id, 'invite.attempt', since),
    audit: (x) => db.audit(null, x, null),
  });
  await db.audit(user.id, 'invite.attempt', null);
  if (!rl.ok) {
    deps.log('invite.redeem', { status: 429 });
    return fail(429, 'RATE_LIMITED');
  }
  if (await db.isTester(user)) return fail(409, 'ALREADY_TESTER');
  const hash = await inviteHash(code);
  if (!(await db.claimInvite(hash, user.id, now.toISOString()))) {
    deps.log('invite.redeem', { status: 400 });
    return fail(400, 'INVALID_CODE');
  }
  const sub = kakaoSubsOf(user.identities)[0] ?? null;
  try {
    await db.addTesterFromInvite({ kakao_sub: sub, email: sub ? null : user.email, note: 'invite' });
  } catch {
    await db.releaseInvite(hash, user.id).catch(() => {});
    deps.log('invite.redeem', { status: 500 });
    return fail(500, 'SERVER_ERROR');
  }
  await db.audit(user.id, 'invite.redeem', null);
  deps.log('invite.redeem', { status: 201 });
  return json(201, { ok: true });
}
