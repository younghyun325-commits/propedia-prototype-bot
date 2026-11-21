/**
 * P42d(D84) send_conditions 횟수 제한: AI 앱 서버 IP를 여러 사용자가 함께 쓰므로 IP당 1분 60회·하루 2,000회.
 * 코드 발급(POST /api/connect, 사용자 브라우저)은 그대로 1분 5회. 핸들러·처리 함수를 직접 부른다(네트워크 없음).
 */
import { describe, expect, it } from 'vitest';
import { MemoryConnectStore } from '../api/_lib/connectStore';
import { RATE, handleConnectRequest, sendToCode } from '../src/mcp/connect';

const ENTRIES = { 'listing.use': { value: 'live', s: 'llm' as const, why: '아이 학교 이야기를 해서요' } };

describe('P42d 보내기 횟수', () => {
  it('값: 보내기 1분 60회·하루 2,000회, 발급 1분 5회(그대로)', () => {
    expect(RATE).toEqual({ issuePerMin: 5, sendPerMin: 60, sendPerDay: 2000 });
  });
  it('같은 IP 1분에 60번까지는 막지 않고 61번째부터 rate_limited', async () => {
    const store = new MemoryConnectStore(() => 0);
    const now = 1_000_000;
    const st: string[] = [];
    for (let i = 0; i < 61; i++) st.push((await sendToCode(store, '000000', ENTRIES, [], 'ai-app', now)).status);
    expect(st.slice(0, 60).every((s) => s === 'not_found')).toBe(true);
    expect(st[60]).toBe('rate_limited');
    // 다른 IP는 따로 센다
    expect((await sendToCode(store, '000000', ENTRIES, [], 'other', now)).status).toBe('not_found');
  });
  it('하루 2,000번 넘으면 다음 분이어도 rate_limited', async () => {
    const store = new MemoryConnectStore(() => 0);
    const day0 = 86_400_000 * 100;
    let last = '';
    // 분마다 40번씩(1분 한도 안) 50분 = 2,000번
    for (let m = 0; m < 50; m++) for (let i = 0; i < 40; i++) last = (await sendToCode(store, '000000', ENTRIES, [], 'ai-app', day0 + m * 60_000)).status;
    expect(last).toBe('not_found');
    expect((await sendToCode(store, '000000', ENTRIES, [], 'ai-app', day0 + 51 * 60_000)).status).toBe('rate_limited');
    // 다음 날은 다시 된다
    expect((await sendToCode(store, '000000', ENTRIES, [], 'ai-app', day0 + 86_400_000 + 60_000)).status).toBe('not_found');
  });
  it('코드 발급은 IP당 1분 5회 그대로', async () => {
    const deps = { store: new MemoryConnectStore(() => 0), now: () => 5_000_000 };
    const st: number[] = [];
    for (let i = 0; i < 6; i++)
      st.push((await handleConnectRequest(new Request('http://localhost/api/connect', { method: 'POST', headers: { 'x-forwarded-for': '9.9.9.9' } }), 'issue', deps)).status);
    expect(st.slice(0, 5)).toEqual([200, 200, 200, 200, 200]);
    expect(st[5]).toBe(429);
  });
});
