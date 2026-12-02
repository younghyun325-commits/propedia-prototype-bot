/**
 * A08-3 `POST /api/check/create` — 확인 요청 만들기(테스트 데이터만, H-62b 전).
 * 순서: 서버 켜짐(503) → 로그인(401) → 테스터(403 BETA_ONLY, H62B_APPROVED가 false인 동안) → 본문 8KB·JSON(413·400)
 *  → payloadSchema 그대로(400 BAD_PAYLOAD, 칸 이름만) → 동의 문구 버전·해시(409 CONSENT_OUTDATED) · 동의 항목(400 BAD_CONSENT)
 *  → 대본 버전(409 SCRIPT_OUTDATED)·단지마다 대본 해시(400) → 같은 요청 10분 안(기존 id) → 시간당 5회(429 RATE_LIMITED)
 *  → consents → check_requests(is_test true 고정) → check_items, 한 단계라도 실패하면 앞 단계 지움(500) → audit_events(id만).
 * 응답은 `{ id, status }`만. 받은 값을 되돌려주지 않는다. 로그는 src/server/log.ts(값 가림).
 * P1-1(A13, D368 — D355를 바꿈): 단지 대본 해시는 서버가 payload 칸(단지 id·평형대·스위치·질문·대본 버전)으로 다시 계산해 비교한다(src/shared/scriptHashInput, 화면과 같은 함수).
 * 다르면 409 SCRIPT_MISMATCH. 같은 값을 승인 해시로 저장해 발신 때 canPlaceCall이 비교한다.
 */
import { cxScriptHash } from '../../shared/scriptHashInput';
import { CheckPayloadSchema } from '../../engine/check/payloadSchema';
import { CHECK_TEXTS } from '../../engine/check/questions';
import { canonicalJson, CONSENT_ENABLED_IDS, CONSENT_REQUIRED_IDS, CONSENT_TEXTS, consentTextHash, sha256Hex } from '../../engine/check/consentHash';
import { fail, json, readJson } from '../http';
import { APPROVED_SCRIPTS, requestScriptApproved } from '../approvedScripts';
import { authenticate, type ServerDeps } from './common';
import { hitLimit } from '../rateLimit';

export const CREATE_LIMITS = { perHour: 5, dedupeMinutes: 10, maxItems: 5 } as const;

const zodFields = (issues: readonly { path: readonly PropertyKey[] }[]) => [...new Set(issues.map((i) => String(i.path[0] ?? '(본문)')))].sort();

export async function handleCheckCreate(req: Request, deps: ServerDeps): Promise<Response> {
  if (req.method !== 'POST') return fail(405, 'METHOD_NOT_ALLOWED');
  const a = await authenticate(req, deps);
  if (!a.ok) return a.res;
  const { db, user } = a;
  if (!deps.h62bApproved && !(await db.isTester(user))) {
    deps.log('check.create', { status: 403 });
    return fail(403, 'BETA_ONLY');
  }
  const body = await readJson(req);
  if (!body.ok) return body.res;
  const b = body.value as { payload?: unknown; consent?: { text_version?: unknown; text_hash?: unknown; items?: unknown } } | null;
  if (!b || typeof b !== 'object' || Array.isArray(b)) return fail(400, 'BAD_PAYLOAD', { fields: ['(본문)'] });
  const extra = Object.keys(b).filter((k) => k !== 'payload' && k !== 'consent');
  if (extra.length) return fail(400, 'BAD_PAYLOAD', { fields: extra.sort() });

  const parsed = CheckPayloadSchema.safeParse(b.payload);
  if (!parsed.success) return fail(400, 'BAD_PAYLOAD', { fields: zodFields(parsed.error.issues) });
  const payload = parsed.data;

  const c = b.consent;
  if (!c || typeof c !== 'object') return fail(400, 'BAD_CONSENT');
  if (c.text_version !== CONSENT_TEXTS.text_version || c.text_hash !== (await consentTextHash())) return fail(409, 'CONSENT_OUTDATED');
  const items = Array.isArray(c.items) ? [...new Set(c.items.filter((x): x is string => typeof x === 'string'))].sort() : null;
  if (!items || items.some((x) => !CONSENT_ENABLED_IDS.includes(x)) || CONSENT_REQUIRED_IDS.some((x) => !items.includes(x))) return fail(400, 'BAD_CONSENT');

  if (payload.script_version !== CHECK_TEXTS.script.version) return fail(409, 'SCRIPT_OUTDATED');
  // A11b-2(D364): 버전 + 지금 대본 틀 해시가 승인 목록에 정확히 있어야(목록이 비면 거부)
  if (!(await requestScriptApproved(payload.script_version, deps.approvedScripts ?? APPROVED_SCRIPTS))) return fail(409, 'SCRIPT_MISMATCH');
  if (payload.cx_ids.length < 1 || payload.cx_ids.length > CREATE_LIMITS.maxItems || new Set(payload.cx_ids).size !== payload.cx_ids.length) return fail(400, 'BAD_PAYLOAD', { fields: ['cx_ids'] });
  if (payload.cx_ids.some((id) => !payload.script_hash[id]) || Object.keys(payload.script_hash).some((id) => !payload.cx_ids.includes(id))) return fail(400, 'BAD_PAYLOAD', { fields: ['script_hash'] });
  if (Object.keys(payload.area_band).some((id) => !payload.cx_ids.includes(id))) return fail(400, 'BAD_PAYLOAD', { fields: ['area_band'] });
  // P1-1(D368): 단지 대본 해시를 payload 칸으로 다시 계산해 비교 — 사용자가 보낸 해시를 그대로 믿지 않음
  for (const id of payload.cx_ids) if ((await cxScriptHash(payload, id)) !== payload.script_hash[id]) return fail(409, 'SCRIPT_MISMATCH');

  const now = deps.now();
  const payloadHash = await sha256Hex(canonicalJson(payload));
  const dup = await db.findRequestByHash(user.id, payloadHash, new Date(now.getTime() - CREATE_LIMITS.dedupeMinutes * 60_000).toISOString());
  if (dup) {
    deps.log('check.create', { status: 200, dedupe: true });
    return json(200, { id: dup.id, status: dup.status });
  }
  const rl = await hitLimit(deps, { feature: 'check', userId: user.id, limit: CREATE_LIMITS.perHour, windowSec: 3600, dbCount: (since) => db.countRequestsSince(user.id, since), audit: (a) => db.audit(null, a, null) });
  if (!rl.ok) {
    deps.log('check.create', { status: 429 });
    return fail(429, 'RATE_LIMITED');
  }

  let consentId: string | null = null;
  let requestId: string | null = null;
  try {
    consentId = await db.insertConsent({ user_id: user.id, text_version: CONSENT_TEXTS.text_version, text_hash: c.text_hash as string, items });
    const r = await db.insertRequest({
      user_id: user.id,
      payload,
      payload_hash: payloadHash,
      consent_id: consentId,
      script_hash: await sha256Hex(canonicalJson(payload.script_hash)),
      is_test: true,
    });
    requestId = r.id;
    await db.insertItems(payload.cx_ids.map((cx) => ({ request_id: r.id, complex_id: cx, area_band: payload.area_band[cx] ?? null })));
    await db.audit(user.id, 'check.create', r.id);
    deps.log('check.create', { status: 201, items: payload.cx_ids.length });
    return json(201, { id: r.id, status: r.status });
  } catch {
    // 보상: 만든 순서의 반대로 지움(요청을 지우면 항목은 on delete cascade)
    if (requestId) await db.deleteRequest(requestId).catch(() => {});
    if (consentId) await db.deleteConsent(consentId).catch(() => {});
    deps.log('check.create', { status: 500 });
    return fail(500, 'SERVER_ERROR');
  }
}
