/**
 * DS11 T2(D580) 6자리 연결 코드 — 켜기만 하면 되도록 준비.
 * 꺼짐(Upstash 환경 변수 없음): MCP send_conditions가 실패를 숨기지 않고 "가져오기 탭에 붙여 넣기"로 안내, 저장소 null.
 * 켜짐(가짜 Upstash fetch): 저장 → 코드 발급 → 1번 읽기 → 두 번째 읽기 실패 → 만료 뒤 읽기 실패, 저장 값에 돈 값 없음.
 */
import { describe, expect, it } from 'vitest';
import { CONNECT_TTL_SEC, UpstashConnectStore, connectStoreFromEnv } from '../../api/_lib/connectStore';
import { SEND_TEXT, issueCode, sendToCode, takeCode } from '../../src/mcp/connect';
import { fieldsToEntries } from '../../src/mcp/tools';
import { plainTools as T } from '../../src/copy/plainTools';
import { fakeUpstash } from '../helpers/fakeRedis';

const FIELDS = {
  'listing.use': { value: 'live', said: true },
  'conditions.dongs': { value: ['대치'], said: true },
  'funding.totalAssetsMan': { value: 120000, said: true },
  'funding.annualIncomeMan': { value: 9000, said: true },
} as never;
const MONEY = /120000|9000|totalAssets|annualIncome|funding\./;

function upstash() {
  let t = 1_800_000_000_000;
  const f = fakeUpstash(() => t);
  return { store: new UpstashConnectStore('https://x.upstash.io/', 'tok', f.fetchFn), tick: (sec: number) => (t += sec * 1000), now: () => t, calls: f.calls };
}

describe('DS11 T2 꺼짐', () => {
  it('환경 변수가 없으면 저장소 없음 → send_conditions는 disabled + 붙여 넣기 안내', async () => {
    expect(connectStoreFromEnv({})).toBeNull();
    const { entries, dropped } = fieldsToEntries(FIELDS);
    const r = await sendToCode(null, '123456', entries, dropped, '1.2.3.4', Date.now());
    expect(r.status).toBe('disabled');
    expect(r.message).toBe(SEND_TEXT.disabled);
    expect(r.message).toContain('가져오기 탭');
  });
  it('/import 연결 탭 꺼짐 한 줄도 같은 뜻(붙여 넣기 안내)', () => {
    expect(T.connect.off).toContain('쓸 수 없어요');
    expect(T.connect.off).toContain('붙여 넣');
  });
});

describe('DS11 T2 켜짐(가짜 Upstash)', () => {
  it('저장 → 발급 → 1번 읽기 → 두 번째 실패 → 만료 뒤 실패 · 돈 값 저장 안 함', async () => {
    const u = upstash();
    // 두 환경 변수가 있으면 Upstash 저장소(이 시험은 가짜 fetch로 같은 클래스를 씀)
    expect(connectStoreFromEnv({ UPSTASH_REDIS_REST_URL: 'https://x.upstash.io', UPSTASH_REDIS_REST_TOKEN: 'tok' })).toBeInstanceOf(UpstashConnectStore);
    const issued = await issueCode(u.store, '1.2.3.4', u.now());
    expect(issued.ok).toBe(true);
    if (!issued.ok) return;
    const { code, secret } = issued.out;
    expect(code).toMatch(/^\d{6}$/);
    expect((await takeCode(u.store, code, secret)).status).toBe('waiting');

    const { entries, dropped } = fieldsToEntries(FIELDS);
    const sent = await sendToCode(u.store, code, entries, dropped, '5.6.7.8', u.now());
    expect(sent.status).toBe('ok');
    // 저장소로 간 모든 명령 값에 돈 값·돈 칸 이름이 없다
    for (const c of u.calls) expect(c.cmd.join(' '), c.cmd[0]).not.toMatch(MONEY);

    const first = await takeCode(u.store, code, secret);
    expect(first.status).toBe('ready');
    expect(Object.keys(first.fields ?? {}).some((k) => k.startsWith('funding.'))).toBe(false);
    expect((await takeCode(u.store, code, secret)).status).toBe('gone');

    // 새 코드는 만료(10분) 뒤 읽기 실패
    const again = await issueCode(u.store, '1.2.3.4', u.now());
    expect(again.ok).toBe(true);
    if (!again.ok) return;
    await sendToCode(u.store, again.out.code, entries, dropped, '5.6.7.8', u.now());
    u.tick(CONNECT_TTL_SEC + 1);
    expect((await takeCode(u.store, again.out.code, again.out.secret)).status).toBe('gone');
  });
});
