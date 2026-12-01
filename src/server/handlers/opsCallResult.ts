/**
 * A08-4 `POST /api/ops/call-result` — 운영자가 "통화하지 않은 수동 기록"으로 통화 결과를 저장(테스트 사무소만).
 * 순서: 서버 켜짐(503) → 로그인(401) → 운영자(아니면 404 — 화면과 같게 있는지도 알리지 않음) → 본문(item_id·broker_id·script_hash·result만)
 *  → resultSchema(400 BAD_RESULT, 칸 경로만) → 항목(404 NO_ITEM)·사무소(404 NO_BROKER, is_test 아니면 400 NOT_TEST_BROKER)
 *  → canPlaceCall: 막힘이 CALLS_DISABLED(+ 결제 기능이 없는 동안 테스트 요청의 NOT_PAID — D358)뿐이면 저장, 그 밖(허용 목록 밖·공휴일·영업시간·상한·수신 거부·대본 불일치·동의 없음·항목 끝)이 있으면 409 BLOCKED + 막힘 코드
 *  → call_logs → itemProgress로 항목 상태 → verifyItem으로 level·result(사용자 공개용 칸만) → audit_events(id만).
 * 허용 목록 = 환경 변수 CALL_ALLOWLIST(쉼표) ∪ 테스트 사무소 번호(가짜 번호 010-0000-000x — D358). 통화 플래그는 기본값(꺼짐·허용 번호만) 그대로 — 바꾸는 것은 영현 님 지시로만.
 * 응답·로그에 전화번호·대표자명·호가를 넣지 않는다.
 */
import { canPlaceCall, countCalls, DEFAULT_CALL_FLAGS, normalizePhone, type CallBlock } from '../../engine/calls/canPlaceCall';
import { loadHolidaySource } from '../../engine/calls/holidaySet';
import { itemProgress } from '../../engine/calls/itemProgress';
import { parseCallResult, type CallResult } from '../../engine/calls/resultSchema';
import { verifyItem, type VerifyCall } from '../../engine/verification/level';
import { fail, json, readJson } from '../http';
import { authenticate, type ServerDeps } from './common';

/** 수동 기록으로는 넘겨도 되는 막힘 */
export const MANUAL_TOLERATED: readonly CallBlock[] = ['CALLS_DISABLED', 'NOT_PAID'];

export interface OpsEnv {
  allowlist: readonly string[];
}

const HASH = /^[0-9a-f]{64}$/;

/** 사용자에게 보여도 되는 확인 결과 칸만(설명용 notes 제외) */
export function publicVerify(v: ReturnType<typeof verifyItem>) {
  const { level, consistency, freshness, price_position, next_actions, refund, counts, median_asking, latest_answer_at } = v;
  return { level, consistency, freshness, price_position, next_actions, refund, counts, median_asking, latest_answer_at };
}

export async function handleOpsCallResult(req: Request, deps: ServerDeps, env: OpsEnv = { allowlist: [] }): Promise<Response> {
  if (req.method !== 'POST') return fail(405, 'METHOD_NOT_ALLOWED');
  const a = await authenticate(req, deps);
  if (!a.ok) return a.res;
  const { db, user } = a;
  if (!(await db.isOperator(user.id))) return fail(404, 'NOT_FOUND');
  const body = await readJson(req);
  if (!body.ok) return body.res;
  const b = body.value as Record<string, unknown> | null;
  if (!b || typeof b !== 'object' || Array.isArray(b)) return fail(400, 'BAD_BODY');
  const extra = Object.keys(b).filter((k) => !['item_id', 'broker_id', 'script_hash', 'result'].includes(k));
  if (extra.length || typeof b.item_id !== 'string' || typeof b.broker_id !== 'string' || typeof b.script_hash !== 'string' || !HASH.test(b.script_hash)) {
    return fail(400, 'BAD_BODY', { fields: extra.length ? extra.sort() : ['item_id', 'broker_id', 'script_hash'] });
  }
  const parsed = parseCallResult(b.result);
  if (!parsed.ok) return fail(400, 'BAD_RESULT', { fields: [...new Set(parsed.errors.map((e) => e.path))].sort() });
  const result: CallResult = parsed.value;

  const item = await db.getOpsItem(b.item_id);
  if (!item) return fail(404, 'NO_ITEM');
  const broker = await db.getBroker(b.broker_id);
  if (!broker) return fail(404, 'NO_BROKER');
  if (!broker.is_test) return fail(400, 'NOT_TEST_BROKER');

  const now = deps.now();
  const logs = await db.itemCallLogs(item.id);
  const records = logs.map((l) => ({ reg_no: l.broker_id, outcome: l.outcome as CallResult['outcome'], called_at: l.placed_at }));
  const optOut = new Set<string>(broker.opted_out ? [broker.id] : []);
  const before = itemProgress(records, [{ reg_no: broker.id }], optOut);
  const testBrokers = await db.listTestBrokers();
  const allow = new Set([...env.allowlist.map(normalizePhone), ...testBrokers.map((x) => normalizePhone(x.phone))]);
  const check = canPlaceCall({
    now,
    flags: DEFAULT_CALL_FLAGS,
    allowlist: allow,
    broker: { reg_no: broker.id, phone: broker.phone },
    optOut,
    counts: countCalls((await db.brokerCallTimes(broker.id)).map((t) => new Date(t)), now),
    holidays: loadHolidaySource(),
    request: { paid: item.request_status === 'paid' || item.request_status === 'in_progress', consents: item.consents, approvedScriptHash: item.approved_script_hash ?? '' },
    scriptHash: b.script_hash,
    itemState: { answered: before.answered, attempted: before.attempted },
  });
  const blocking = check.ok ? [] : check.blocks.filter((x) => !MANUAL_TOLERATED.includes(x));
  if (blocking.length) {
    deps.log('ops.call-result', { status: 409, blocks: blocking });
    return fail(409, 'BLOCKED', { blocks: blocking });
  }

  await db.insertCallLog({ item_id: item.id, broker_id: broker.id, operator_id: user.id, outcome: result.outcome, result, script_hash: b.script_hash, placed_at: now.toISOString() });
  const all = [...records, { reg_no: broker.id, outcome: result.outcome, called_at: result.called_at }];
  const prog = itemProgress(all, testBrokers.map((x) => ({ reg_no: x.id })), new Set(testBrokers.filter((x) => x.opted_out).map((x) => x.id)));
  const verifyCalls: VerifyCall[] = [...logs.map((l) => ({ ...(l.result as CallResult), reg_no: l.broker_id })), { ...result, reg_no: broker.id }];
  const v = verifyItem({ results: verifyCalls, estimate: null, now });
  const status = !prog.done ? 'calling' : prog.answered > 0 ? 'done' : 'unreachable';
  await db.updateItem(item.id, { status, level: v.level, result: publicVerify(v) });
  await db.audit(user.id, 'ops.call-result', item.id);
  deps.log('ops.call-result', { status: 200 });
  return json(200, { item_status: status, level: v.level });
}
