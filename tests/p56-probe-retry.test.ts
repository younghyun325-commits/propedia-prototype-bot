// @vitest-environment jsdom
/**
 * P56 D193 브라우저 WMS 시험(wmsProbe): 실패하면 60초 뒤 한 번 더 저절로(가짜 타이머), 세션에 저절로 하는 시험은 최대 2번,
 * 페이지를 떠나면(pagehide) 타이머 정리, [다시 시도]는 그대로(자동 횟수와 따로).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WMS_PROBE_AUTO_MAX, WMS_PROBE_RETRY_MS, ensureWmsProbe, resetWmsProbe, retryWmsProbe, setWmsProbeFetch, useWmsProbe, wmsProbeRetryPending } from '../src/features/map/map/wmsProbe';

let calls = 0;
const reply = (ok: boolean) => async () => {
  calls++;
  return { status: ok ? 200 : 502, headers: new Headers({ 'content-type': ok ? 'image/png' : 'application/json' }), json: async () => ({ reason: 'domain_not_registered' }) };
};

beforeEach(() => {
  vi.useFakeTimers();
  calls = 0;
  resetWmsProbe();
});
afterEach(() => {
  resetWmsProbe();
  setWmsProbeFetch(null);
  vi.useRealTimers();
});

describe('P56 WMS 시험 재시험', () => {
  it('실패하면 60초 뒤 한 번 더, 저절로는 최대 2번', async () => {
    expect(WMS_PROBE_RETRY_MS).toBe(60_000);
    expect(WMS_PROBE_AUTO_MAX).toBe(2);
    setWmsProbeFetch(reply(false));
    await ensureWmsProbe(true);
    expect(useWmsProbe.getState().state).toBe('pending');
    expect(calls).toBe(1);
    expect(wmsProbeRetryPending()).toBe(true);
    await vi.advanceTimersByTimeAsync(59_999);
    expect(calls).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls).toBe(2);
    expect(useWmsProbe.getState().state).toBe('pending');
    // 세 번째는 저절로 하지 않음
    expect(wmsProbeRetryPending()).toBe(false);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(calls).toBe(2);
  });
  it('재시험에서 성공하면 ready', async () => {
    setWmsProbeFetch(reply(false));
    await ensureWmsProbe(true);
    setWmsProbeFetch(reply(true));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(useWmsProbe.getState().state).toBe('ready');
  });
  it('페이지를 떠나면 타이머 정리', async () => {
    setWmsProbeFetch(reply(false));
    await ensureWmsProbe(true);
    expect(wmsProbeRetryPending()).toBe(true);
    window.dispatchEvent(new Event('pagehide'));
    expect(wmsProbeRetryPending()).toBe(false);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(calls).toBe(1);
  });
  it('[다시 시도]는 그대로 동작(자동 타이머는 정리)', async () => {
    setWmsProbeFetch(reply(false));
    await ensureWmsProbe(true);
    setWmsProbeFetch(reply(true));
    await retryWmsProbe();
    expect(useWmsProbe.getState().state).toBe('ready');
    expect(calls).toBe(2);
  });
});
