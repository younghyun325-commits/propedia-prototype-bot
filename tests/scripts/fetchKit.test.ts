// A03b C(D292) 수집 공통 장치 — 가짜 fetch만(네트워크 없음)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { classifyDataGoKr, FetchArgsError, maskSecrets, parseFetchArgs, readProgress, runJob, type FetchArgs, type FetchTask, type MiniFetch } from '../../scripts/lib/fetchKit';

const dirs: string[] = [];
const tmp = () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'fetchkit-'));
  dirs.push(d);
  return d;
};
afterEach(() => {
  for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});

const ok = '{"response":{"header":{"resultCode":"00","resultMsg":"NORMAL SERVICE."},"body":{"items":{"item":[{"a":1}]}}}}';
const empty = '{"response":{"header":{"resultCode":"00"},"body":{"items":""}}}';
const xmlErr = (c: string) => `<OpenAPI_ServiceResponse><cmmMsgHeader><errMsg>SERVICE ERROR</errMsg><returnAuthMsg>X</returnAuthMsg><returnReasonCode>${c}</returnReasonCode></cmmMsgHeader></OpenAPI_ServiceResponse>`;
const isEmpty = (b: string) => b.includes('"items":""');
const args = (o: Partial<FetchArgs> = {}): FetchArgs => ({ maxCalls: 100, dryRun: false, fresh: false, rate: 10, ...o });

function tasks(n: number, saved: string[]): FetchTask[] {
  return Array.from({ length: n }, (_, i) => ({ key: `T${i}`, url: `https://x.test/a?serviceKey=SECRETVALUE&i=${i}`, save: () => void saved.push(`T${i}`) }));
}
/** 응답 순서표대로 돌려주는 가짜 fetch */
function fakeFetch(bodies: Array<string | { status: number; body: string } | Error>): { f: MiniFetch; calls: string[] } {
  const calls: string[] = [];
  let i = 0;
  const f: MiniFetch = async (url) => {
    calls.push(url);
    const b = bodies[Math.min(i++, bodies.length - 1)]!;
    if (b instanceof Error) throw b;
    const r = typeof b === 'string' ? { status: 200, body: b } : b;
    return { status: r.status, text: async () => r.body };
  };
  return { f, calls };
}
const base = (dir: string, t: FetchTask[], f: MiniFetch, a = args()) => ({
  job: 'test-job',
  dir,
  tasks: t,
  args: a,
  classify: (s: number, b: string) => classifyDataGoKr(s, b, isEmpty),
  authHint: '활용 신청 확인',
  secrets: ['SECRETVALUE'],
  fetchImpl: f,
  sleepImpl: async () => {},
  print: () => {},
});

describe('fetchKit', () => {
  it('공공데이터포털 오류 코드 분류', () => {
    expect(classifyDataGoKr(200, ok).cls).toBe('ok');
    expect(classifyDataGoKr(200, empty, isEmpty).cls).toBe('empty');
    expect(classifyDataGoKr(200, xmlErr('05')).cls).toBe('transient');
    expect(classifyDataGoKr(200, xmlErr('04')).cls).toBe('transient');
    expect(classifyDataGoKr(200, xmlErr('22')).cls).toBe('daily_limit');
    expect(classifyDataGoKr(200, xmlErr('23')).cls).toBe('too_fast');
    for (const c of ['20', '30', '31', '32']) expect(classifyDataGoKr(200, xmlErr(c)).cls).toBe('auth');
    expect(classifyDataGoKr(200, xmlErr('29')).cls).toBe('blocked');
    expect(classifyDataGoKr(200, xmlErr('10')).cls).toBe('bad_request');
    expect(classifyDataGoKr(503, '').cls).toBe('transient');
    expect(classifyDataGoKr(429, '').cls).toBe('too_fast');
    expect(classifyDataGoKr(401, '').cls).toBe('auth');
    expect(classifyDataGoKr(403, '').cls).toBe('auth');
  });

  it('maskSecrets가 serviceKey·key·apiKey 값을 모두 가림', () => {
    const u = 'https://a.test/x?serviceKey=AAA%2BBB&key=KKK&foo=1&apiKey=ZZ%2Fz&ApiKey=Q';
    const m = maskSecrets(u);
    expect(m).toBe('https://a.test/x?serviceKey=***&key=***&foo=1&apiKey=***&ApiKey=***');
    expect(maskSecrets('오류: SECRET 들어감 SECRET', ['SECRET'])).not.toContain('SECRET');
    expect(maskSecrets('x A%2BB y', ['A+B'])).toBe('x *** y');
  });

  it('체크포인트 이어 받기: done·empty는 건너뛰고 failed는 다시', async () => {
    const dir = tmp();
    const saved: string[] = [];
    // T0 ok, T1 empty, T2 잠깐 실패 4번(재시도 3번 다 씀) → failed
    const r1 = await runJob(base(dir, tasks(3, saved), fakeFetch([ok, empty, xmlErr('05'), xmlErr('05'), xmlErr('05'), xmlErr('05')]).f));
    expect(r1).toMatchObject({ ok: 1, empty: 1, failed: 1, called: 6 });
    const p = readProgress(dir)!;
    expect(p.done).toEqual(['T0']);
    expect(p.empty).toEqual(['T1']);
    expect(p.failed.T2).toEqual({ code: '05', tries: 4 });
    const second = fakeFetch([ok]);
    const r2 = await runJob(base(dir, tasks(3, saved), second.f));
    expect(r2).toMatchObject({ alreadyDone: 2, remaining: 1, called: 1, ok: 1 });
    expect(second.calls).toHaveLength(1);
    expect(readProgress(dir)!.failed).toEqual({});
    // --fresh면 처음부터
    const third = fakeFetch([ok]);
    await runJob(base(dir, tasks(3, saved), third.f, args({ fresh: true })));
    expect(third.calls).toHaveLength(3);
  });

  it('하루 한도(22)는 즉시 멈추고 stopped_reason을 남김', async () => {
    const dir = tmp();
    const ff = fakeFetch([ok, xmlErr('22'), ok]);
    const r = await runJob(base(dir, tasks(3, []), ff.f));
    expect(r.stoppedReason).toBe('daily_limit');
    expect(ff.calls).toHaveLength(2);
    expect(readProgress(dir)!.stopped_reason).toBe('daily_limit');
  });

  it('권한 오류(30·403)·차단(29)·요청 오류(10)는 즉시 멈춤', async () => {
    for (const [b, reason] of [[xmlErr('30'), 'auth'], [{ status: 403, body: '' }, 'auth'], [xmlErr('29'), 'blocked'], [xmlErr('10'), 'bad_request']] as const) {
      const lines: string[] = [];
      const ff = fakeFetch([b, ok]);
      const r = await runJob({ ...base(tmp(), tasks(2, []), ff.f), print: (l) => void lines.push(l) });
      expect(r.stoppedReason).toBe(reason);
      expect(ff.calls).toHaveLength(1);
      if (reason === 'auth') expect(lines.join('\n')).toContain('활용 신청 확인');
    }
  });

  it('너무 빠름(23)은 쉬고 다시, 3번째면 멈춤', async () => {
    const r = await runJob(base(tmp(), tasks(1, []), fakeFetch([xmlErr('23'), ok]).f));
    expect(r).toMatchObject({ ok: 1, called: 2 });
    const r2 = await runJob(base(tmp(), tasks(1, []), fakeFetch([xmlErr('23'), xmlErr('23'), xmlErr('23')]).f));
    expect(r2.stoppedReason).toBe('too_fast');
  });

  it('연결 끊김은 잠깐 실패로 다시 시도', async () => {
    const r = await runJob(base(tmp(), tasks(1, []), fakeFetch([new Error('ECONNRESET'), ok]).f));
    expect(r).toMatchObject({ ok: 1, called: 2 });
  });

  it('--max-calls에 닿으면 깨끗이 멈추고 이어 받기 가능', async () => {
    const dir = tmp();
    const ff = fakeFetch([ok]);
    const r = await runJob(base(dir, tasks(5, []), ff.f, args({ maxCalls: 2 })));
    expect(r.stoppedReason).toBe('max_calls');
    expect(ff.calls).toHaveLength(2);
    const r2 = await runJob(base(dir, tasks(5, []), fakeFetch([ok]).f));
    expect(r2).toMatchObject({ alreadyDone: 2, called: 3 });
  });

  it('--dry-run은 호출 0, 예정 수만 출력', async () => {
    const lines: string[] = [];
    const ff = fakeFetch([ok]);
    const r = await runJob({ ...base(tmp(), tasks(4, []), ff.f, args({ dryRun: true })), print: (l) => void lines.push(l) });
    expect(ff.calls).toHaveLength(0);
    expect(r.called).toBe(0);
    expect(lines[0]).toMatch(/예정 호출 4 · 이미 받음 0 · 남음 4/);
  });

  it('로그 파일에 키 값이 남지 않음', async () => {
    const dir = tmp();
    await runJob(base(dir, tasks(2, []), fakeFetch([ok]).f));
    const log = fs.readFileSync(path.join(dir, '_log.txt'), 'utf8');
    expect(log).toContain('serviceKey=***');
    expect(log).not.toContain('SECRETVALUE');
  });

  it('옵션: 상한을 넘는 --max-calls·범위 밖 --rate는 거부', () => {
    expect(parseFetchArgs(['--max-calls', '5'], { defaultMaxCalls: 3, capMaxCalls: 10 })).toMatchObject({ maxCalls: 5, rate: 2, dryRun: false });
    expect(parseFetchArgs([], { defaultMaxCalls: 3, capMaxCalls: 10 }).maxCalls).toBe(3);
    expect(() => parseFetchArgs(['--max-calls', '11'], { defaultMaxCalls: 3, capMaxCalls: 10 })).toThrow(FetchArgsError);
    expect(() => parseFetchArgs(['--rate', '11'], { defaultMaxCalls: 3, capMaxCalls: 10 })).toThrow(FetchArgsError);
    expect(parseFetchArgs(['--dry-run', '--fresh', '--rate=3'], { defaultMaxCalls: 3, capMaxCalls: 10 })).toMatchObject({ dryRun: true, fresh: true, rate: 3 });
  });
});
