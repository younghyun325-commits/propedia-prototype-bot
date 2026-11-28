// @vitest-environment jsdom
/**
 * P56 D193 → P63-1 결정 D 브라우저 WMS 시험(wmsProbe): 결과를 5분 동안 기억한다(패널을 다시 열어도 그 안에는 다시 부르지 않음),
 * 5분이 지나면 다음 확인에서 한 번 더. 저절로 다시 시험하는 타이머는 없다(옛 60초 재시험을 바꿈). [다시 시도]는 바로 한 번.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { WMS_CHECKING_TEXT, WMS_PENDING_TEXT, WMS_PROBE_TTL_MS, ensureWmsProbe, resetWmsProbe, retryWmsProbe, setWmsProbeClock, setWmsProbeFetch, useWmsProbe } from '../src/features/map/map/wmsProbe';

let calls = 0;
let t = 1_000_000;
const reply = (ok: boolean) => async () => {
  calls++;
  return { status: ok ? 200 : 502, headers: new Headers({ 'content-type': ok ? 'image/png' : 'application/json' }), json: async () => ({ reason: 'domain_not_registered' }) };
};

beforeEach(() => {
  calls = 0;
  t = 1_000_000;
  setWmsProbeClock(() => t);
  resetWmsProbe();
});
afterEach(() => {
  resetWmsProbe();
  setWmsProbeFetch(null);
  setWmsProbeClock(null);
});

describe('P63-1 WMS 시험 5분 기억', () => {
  it('문구', () => {
    expect(WMS_CHECKING_TEXT).toBe('확인하고 있어요');
    expect(WMS_PENDING_TEXT).toBe('지금은 브이월드에서 이 지도를 받지 못하고 있어요');
    expect(WMS_PROBE_TTL_MS).toBe(300_000);
  });
  it('5분 안에는 다시 부르지 않고, 5분이 지나면 한 번 더(실패 → 성공이면 켜짐)', async () => {
    setWmsProbeFetch(reply(false));
    expect(await ensureWmsProbe(true)).toBe('pending');
    t += WMS_PROBE_TTL_MS - 1;
    await ensureWmsProbe(true);
    expect(calls).toBe(1);
    setWmsProbeFetch(reply(true));
    t += 1;
    expect(await ensureWmsProbe(true)).toBe('ready');
    expect(calls).toBe(2);
  });
  it('성공도 5분 기억', async () => {
    setWmsProbeFetch(reply(true));
    await ensureWmsProbe(true);
    t += 60_000;
    await ensureWmsProbe(true);
    expect(calls).toBe(1);
  });
  it('[다시 시도]는 기억과 상관없이 바로 한 번', async () => {
    setWmsProbeFetch(reply(false));
    await ensureWmsProbe(true);
    setWmsProbeFetch(reply(true));
    expect(await retryWmsProbe(true)).toBe('ready');
    expect(calls).toBe(2);
    expect(useWmsProbe.getState().state).toBe('ready');
  });
  it('스위치가 꺼져 있으면 부르지 않는다', async () => {
    setWmsProbeFetch(reply(true));
    await ensureWmsProbe(false);
    await retryWmsProbe(false);
    expect(calls).toBe(0);
  });
});
