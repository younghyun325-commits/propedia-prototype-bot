/**
 * P63-1 §1-4 basemap:check: 필지 조회 한 줄, 배경이 정상이어도 WMS·필지가 실패하면 "할 일 없음"으로 끝내지 않는다.
 */
import { describe, expect, it } from 'vitest';
// @ts-expect-error .mjs 스크립트(타입 없음)
import { checkParcel, PARCEL_CHECK_POINT, withServerTodo } from '../scripts/check-basemap.mjs';

const OK = { cause: '정상', text: '정상', todo: '할 일 없음' };
const res = (status: number, body: unknown, headers: Record<string, string> = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: (k: string) => headers[k.toLowerCase()] ?? null },
  json: async () => body,
});

describe('필지 조회 한 줄', () => {
  it('ok·not_found면 통과, unavailable이면 실패(진단 헤더를 붙임)', async () => {
    const seen: string[] = [];
    const pass = await checkParcel('https://s.test', async (u: string) => (seen.push(u), res(200, { status: 'ok' })));
    expect(pass.ok).toBe(true);
    expect(seen[0]).toBe(`https://s.test/api/parcel-at?${new URLSearchParams(PARCEL_CHECK_POINT)}`);
    const fail = await checkParcel('https://s.test', async () => res(200, { status: 'unavailable' }, { 'x-propedia-upstream-hint': 'incorrect_key' }));
    expect(fail.ok).toBe(false);
    expect(fail.detail).toContain('upstream-hint=incorrect_key');
    expect((await checkParcel('https://s.test', async () => res(200, { status: 'not_found' }))).ok).toBe(true);
  });
});

describe('할 일 줄', () => {
  const wmsOk = [{ step: 'WMS 용도지역', ok: true }, { step: 'WMS 거절 큰 크기', ok: true, reject: true }];
  it('모두 통과면 그대로', () => {
    expect(withServerTodo(OK, wmsOk, { ok: true })).toEqual(OK);
  });
  it('배경 정상 + WMS·필지 실패면 할 일이 비지 않는다', () => {
    const v = withServerTodo(OK, [{ step: 'WMS 용도지역', ok: false }, ...wmsOk.slice(1)], { ok: false });
    expect(v.serverFailed).toBe(true);
    expect(v.todo).not.toContain('할 일 없음');
    expect(v.todo).toContain('WMS 용도지역');
    expect(v.todo).toContain('필지 조회');
  });
  it('거절 시험 실패는 서버 요청 실패로 세지 않는다', () => {
    expect(withServerTodo(OK, [{ step: 'WMS 거절 큰 크기', ok: false, reject: true }], { ok: true })).toEqual(OK);
  });
});
