/**
 * A13p-3 `npm run smoke:server` — 가짜 저장소·가짜 결제로 **한 프로세스 안에서** 서버 흐름을 한 바퀴(네트워크 없음, verify 밖).
 * 요청 생성 → 주문 생성 → 가짜 결제 확인 → 운영자 수동 결과(두 사무소) → 요청 완료 → 리포트용 읽기(허용 칸만) → 환불. 통과/실패만 출력.
 * 저장소는 tests/a08/fakeDb.ts(메모리). Supabase·결제사에 접속하지 않는다.
 */
import { handleServerRoute } from '../src/server/entry';
import { handleGateway } from '../api/gateway';
import { GATEWAY_ROUTES } from '../api/_routes/index';
import { healthBody } from '../src/server/health';
import { CONSENT_TEXTS, consentTextHash } from '../src/engine/check/consentHash';
import { CHECK_TEXTS } from '../src/engine/check/questions';
import { TOGGLE_IDS } from '../src/engine/check/toggles';
import { cxScriptHash } from '../src/shared/scriptHashInput';
import { emptyResult, seoulIso } from '../src/engine/calls/resultSchema';
import { PUBLIC_RESULT_FIELDS, pickPublicResult, toReportModel } from '../src/features/report/serverModel';
import { addUser, fakeDeps, fakeState, req } from '../tests/a08/fakeDb';

const NOW = new Date('2026-12-02T05:00:00Z'); // 서울 수요일 14:00

export async function smokeServer(): Promise<{ step: string; ok: boolean }[]> {
  const out: { step: string; ok: boolean }[] = [];
  const rec = (step: string, ok: boolean) => out.push({ step, ok });
  const s = fakeState();
  addUser(s, 'user', 'u1', { tester: true });
  addUser(s, 'op', 'op1', { operator: true });
  s.brokers.push(
    { id: 'b1', office_name: '[테스트] 사무소 1', phone: '010-0000-0001', opted_out: false, is_test: true },
    { id: 'b2', office_name: '[테스트] 사무소 2', phone: '010-0000-0002', opted_out: false, is_test: true },
  );
  const deps = fakeDeps(s, { now: () => NOW });
  const call = (path: string, route: Parameters<typeof handleServerRoute>[1], token: string, body: unknown) => handleServerRoute(req(path, { token, body }), route, deps);

  // 1 요청 생성
  const payload = {
    cx_ids: ['kapt:A1'],
    area_band: { 'kapt:A1': '30' },
    budget_band: '12',
    move_in_by: '2027-06',
    use: 'live',
    homes_band: '1',
    toggles: Object.fromEntries(TOGGLE_IDS.map((k) => [k, false])),
    questions: ['listing_exists'],
    script_version: CHECK_TEXTS.script.version,
    script_hash: { 'kapt:A1': '' },
    contact: null,
  };
  // P1-1(D368): 단지 대본 해시는 서버가 다시 계산하는 값과 같아야 한다
  const approvedHash = await cxScriptHash(payload as unknown as Parameters<typeof cxScriptHash>[0], 'kapt:A1');
  payload.script_hash['kapt:A1'] = approvedHash;
  const consent = { text_version: CONSENT_TEXTS.text_version, text_hash: await consentTextHash(), items: ['server_store', 'call_proxy'] };
  const c = await call('/api/check/create', 'check-create', 'user', { payload, consent });
  const created = (await c.json()) as { id: string };
  rec('1 요청 생성(201, is_test)', c.status === 201 && s.requests[0]?.is_test === true);

  // 2 주문 생성
  const o = await call('/api/pay/create-order', 'pay-create-order', 'user', { request_id: created.id });
  const order = (await o.json()) as { orderId: string; amount: number; provider: string };
  rec('2 주문 생성(서버 금액 4,900원·fake)', o.status === 201 && order.amount === 4900 && order.provider === 'fake');

  // 3 가짜 결제 확인
  const p = await call('/api/pay/confirm', 'pay-confirm', 'user', { orderId: order.orderId, paymentKey: 'fake_smoke0001', amount: order.amount });
  const pText = await p.text();
  rec('3 가짜 결제 확인(paid, 응답에 결제 키 없음)', p.status === 200 && s.requests[0]?.status === 'paid' && !pText.includes('fake_smoke0001'));

  // 4 운영자 수동 결과 — 두 사무소 모두 응답 없음(통화 3회 미만이지만 사무소 둘 다 끝)
  const itemId = s.items[0]!.id;
  const miss = (broker: string) =>
    call('/api/ops/call-result', 'ops-call-result', 'op', { item_id: itemId, broker_id: broker, script_hash: approvedHash, result: { ...emptyResult({ area_band: '30', called_at: seoulIso(NOW) }), outcome: 'no_answer' } });
  const r1 = await miss('b1');
  const r2 = await miss('b2');
  const last = (await r2.json()) as { item_status: string; request_status: string };
  rec('4 운영자 결과 입력(수동, CALLS_DISABLED만 넘김)', r1.status === 200 && r2.status === 200);

  // 5 요청 완료
  rec('5 요청 완료(done)', last.request_status === 'done' && s.requests[0]?.status === 'done');

  // 6 리포트용 읽기 — 허용 칸만
  const model = toReportModel({ id: created.id, status: s.requests[0]!.status, created_at: s.requests[0]!.created_at }, s.items, (cx) => cx, NOW);
  const keys = Object.keys(pickPublicResult(s.items[0]!.result));
  rec('6 리포트용 읽기(허용 칸만, 통화 기록·전화번호 없음)', keys.every((k) => (PUBLIC_RESULT_FIELDS as readonly string[]).includes(k)) && !JSON.stringify(model).includes('010-0000') && model.items[0]!.calls.length === 0);

  // 7 환불 — 응답 0곳 항목
  const refundable = (s.items[0]!.result as { refund?: boolean } | null)?.refund === true;
  const f = await call('/api/ops/refund', 'ops-refund', 'op', { item_id: itemId, reason: '답을 받지 못해 환불' });
  rec('7 환불(전부 → refunded)', refundable && f.status === 200 && s.orders[0]?.status === 'refunded' && s.requests[0]?.status === 'refunded');

  // 로그·health
  rec('8 로그에 결제 키·전화번호 없음', !deps.logs.join('\n').match(/fake_smoke0001|010-0000/));
  const h = healthBody({});
  rec('9 health 모양({ok, serverEnabled, provider, bundleVersion, build})', Object.keys(h).sort().join(',') === 'build,bundleVersion,ok,provider,serverEnabled' && h.provider === 'fake' && h.build === 'local');

  // 10 HF1 게이트웨이 경유 — 12개 경로 모두 처리 함수까지(서버 꺼 둠: 네트워크 없음 → 503 SERVER_DISABLED, health 200), 원래 주소·`__r` 두 모양
  const saved = process.env.SERVER_ENABLED;
  process.env.SERVER_ENABLED = '';
  let gwOk = GATEWAY_ROUTES.length === 12;
  try {
    for (const r of GATEWAY_ROUTES)
      for (const url of [`http://localhost${r.path}`, `http://localhost/api/gateway?__r=${r.path.slice('/api/'.length)}`]) {
        const m = r.methods[0]!;
        const res = await handleGateway(new Request(url, { method: m, ...(m === 'POST' ? { body: '{}' } : {}) }));
        const body = (await res.json()) as { error?: string };
        gwOk &&= r.path === '/api/health' ? res.status === 200 : res.status === 503 && body.error === 'SERVER_DISABLED';
      }
  } finally {
    if (saved === undefined) delete process.env.SERVER_ENABLED;
    else process.env.SERVER_ENABLED = saved;
  }
  rec('10 게이트웨이 경유 12개 경로(원래 주소·__r)', gwOk);
  return out;
}

const isMain = process.argv[1] !== undefined && /smoke-server\.ts$/.test(process.argv[1]);
if (isMain) {
  smokeServer()
    .then((rows) => {
      for (const r of rows) console.log(`${r.ok ? '통과' : '실패'} ${r.step}`);
      const fail = rows.filter((r) => !r.ok).length;
      console.log(fail ? `smoke:server 실패 ${fail}개` : 'smoke:server 통과');
      process.exit(fail ? 1 : 0);
    })
    .catch(() => {
      console.error('smoke:server 오류');
      process.exit(1);
    });
}
