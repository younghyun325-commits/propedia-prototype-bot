/**
 * P56 D193 INCORRECT_KEY 재시도(가짜 시계 — 실제로 기다리지 않음): 최대 3번(간격 300·700ms), 전체 8초 상한, 기다린 뒤 남은 시간 1초 미만이면 다시 안 함,
 * x-propedia-upstream-attempts 헤더, 다른 오류(시간 초과·형식 이상·INVALID_KEY)는 다시 안 함, 같은 주소(키·도메인 그대로)로만 다시.
 * WMS 중계(api/_lib/wmsRelay)·필지 조회(api/_lib/parcelAt) 둘 다.
 */
import { describe, expect, it } from 'vitest';
import { createWmsHandler, type WmsFetch } from '../api/_lib/wmsRelay';
import { ATTEMPTS_HEADER, UPSTREAM_RETRY_DELAYS_MS, retryIncorrectKey, type RetryClock } from '../api/_lib/upstreamRetry';
import { createParcelAtHandler } from '../api/_lib/parcelAt';
import { WMS_PROBE_BBOX } from '../src/features/map/map/wmsLayers';

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const xml = (code: string) => new TextEncoder().encode(`<?xml version="1.0"?><ServiceExceptionReport><ServiceException code="${code}">x</ServiceException></ServiceExceptionReport>`);
const good = new URLSearchParams({ layer: 'lt_c_uq111', bbox: WMS_PROBE_BBOX, width: '256', height: '256' });

/** 가짜 시계: sleep은 즉시 시간만 앞으로. 요청마다 cost ms가 걸린 것처럼 */
function fakeClock() {
  let t = 0;
  const sleeps: number[] = [];
  const clock: RetryClock = { now: () => t, sleep: async (ms) => void (sleeps.push(ms), (t += ms)) };
  return { clock, sleeps, advance: (ms: number) => (t += ms) };
}

function wms(replies: ('png' | 'incorrect' | 'invalid' | 'timeout')[], cost = 100) {
  const c = fakeClock();
  const urls: string[] = [];
  let i = 0;
  const fetch: WmsFetch = async (url) => {
    urls.push(url);
    c.advance(cost);
    const r = replies[Math.min(i++, replies.length - 1)]!;
    if (r === 'timeout') throw Object.assign(new Error('t'), { name: 'TimeoutError' });
    const body = r === 'png' ? PNG : xml(r === 'incorrect' ? 'INCORRECT_KEY' : 'INVALID_KEY');
    return { status: 200, headers: new Headers({ 'content-type': r === 'png' ? 'image/png' : 'text/xml' }), arrayBuffer: async () => body.slice().buffer };
  };
  const h = createWmsHandler({ fetch, key: () => 'KEY', domain: () => 'https://site.test', log: () => {}, clock: c.clock });
  return { h, urls, c };
}

describe('P56 재시도 함수', () => {
  it('INCORRECT_KEY면 최대 3번, 간격 300·700', async () => {
    expect([...UPSTREAM_RETRY_DELAYS_MS]).toEqual([300, 700]);
    const c = fakeClock();
    let n = 0;
    const r = await retryIncorrectKey(async () => (n++, 'bad'), (v) => v === 'bad', { totalMs: 8000, clock: c.clock });
    expect(r.attempts).toBe(3);
    expect(n).toBe(3);
    expect(c.sleeps).toEqual([300, 700]);
  });
  it('기다린 뒤 남은 시간이 1초 미만이면 다시 안 함(전체 8초 상한)', async () => {
    const c = fakeClock();
    let n = 0;
    // 첫 시도에 6.8초가 걸림 → 300ms 기다리면 남은 0.9초 → 다시 안 함
    const r = await retryIncorrectKey(async () => (n++, c.advance(6800), 'bad'), (v) => v === 'bad', { totalMs: 8000, clock: c.clock });
    expect(r.attempts).toBe(1);
    expect(n).toBe(1);
    expect(c.sleeps).toEqual([]);
    expect(c.clock.now()).toBeLessThanOrEqual(8000);
  });
  it('남은 시간을 시도에 넘긴다(재시도까지 합쳐 8초)', async () => {
    const c = fakeClock();
    const seen: number[] = [];
    await retryIncorrectKey(async (rem) => (seen.push(rem), c.advance(1000), 'bad'), (v) => v === 'bad', { totalMs: 8000, clock: c.clock });
    expect(seen).toEqual([8000, 6700, 5000]);
  });
});

describe('P56 WMS 중계 재시도', () => {
  it('INCORRECT_KEY 두 번 뒤 성공 → 200, attempts 3, 같은 주소로만', async () => {
    const { h, urls } = wms(['incorrect', 'incorrect', 'png']);
    const r = await h.handle(good);
    expect(r.status).toBe(200);
    expect(r.headers[ATTEMPTS_HEADER]).toBe('3');
    expect(new Set(urls).size).toBe(1);
  });
  it('세 번 모두 INCORRECT_KEY → 502(domain_not_registered), attempts 3', async () => {
    const { h, urls } = wms(['incorrect']);
    const r = await h.handle(good);
    expect(r.status).toBe(502);
    expect(r.headers[ATTEMPTS_HEADER]).toBe('3');
    expect(urls).toHaveLength(3);
  });
  it('다른 오류는 다시 안 함(INVALID_KEY·시간 초과), 성공은 attempts 1', async () => {
    for (const k of ['invalid', 'timeout'] as const) {
      const { h, urls } = wms([k]);
      const r = await h.handle(good);
      expect(r.status).toBe(502);
      expect(r.headers[ATTEMPTS_HEADER]).toBe('1');
      expect(urls).toHaveLength(1);
    }
    const ok = wms(['png']);
    expect((await ok.h.handle(good)).headers[ATTEMPTS_HEADER]).toBe('1');
  });
});

describe('P56 필지 조회 재시도', () => {
  it('연속지적도가 INCORRECT_KEY면 다시(최대 3번), attempts 헤더', async () => {
    const c = fakeClock();
    let calls = 0;
    // 필지 조회 fetch는 JSON을 돌려준다(api/_lib/vworld Fetcher) — 브이월드 2D 데이터 API의 키 오류 응답 모양
    const fetch = async () => {
      calls++;
      return { response: { status: 'ERROR', error: { code: 'INCORRECT_KEY', text: '인증키 정보가 올바르지 않습니다.' } } };
    };
    const h = createParcelAtHandler({ fetch: fetch as never, key: () => 'KEY', domain: () => 'https://site.test', log: () => {}, clock: c.clock });
    const r = await h.handle(new URLSearchParams({ pnu: '1168010600109790000' }), '1.2.3.4');
    expect(r.body.status).toBe('unavailable');
    expect(r.headers[ATTEMPTS_HEADER]).toBe('3');
    expect(calls).toBe(3);
    expect(c.sleeps).toEqual([300, 700]);
  });
  it('키가 없으면(부르지 않음) 다시 안 함', async () => {
    const c = fakeClock();
    let calls = 0;
    const h = createParcelAtHandler({ fetch: (async () => (calls++, new Response('{}'))) as never, key: () => undefined, domain: () => 'https://site.test', log: () => {}, clock: c.clock });
    const r = await h.handle(new URLSearchParams({ pnu: '1168010600109790000' }), '1.2.3.5');
    expect(r.headers[ATTEMPTS_HEADER]).toBe('1');
    expect(calls).toBe(0);
  });
});
