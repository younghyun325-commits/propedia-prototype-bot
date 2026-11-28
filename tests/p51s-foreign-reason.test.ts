// @vitest-environment jsdom
/**
 * P51S D160·D162 hint가 foreign_blocked면 /api/wms 본문 사유도 foreign_blocked(사유 5가지), 앱 시험 그림(wmsProbe)은 '준비 중',
 * 레이어 탭 안내 문구는 P51R 그대로("브이월드 연결 확인 중이에요(준비 중)").
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createWmsHandler } from '../api/_lib/wmsRelay';
import { WMS_PENDING_TEXT, ensureWmsProbe, resetWmsProbe, setWmsProbeFetch, useWmsProbe } from '../src/features/map/map/wmsProbe';
import { WMS_PROBE_BBOX } from '../src/features/map/map/wmsLayers';

const good = new URLSearchParams({ layer: 'lt_c_upisuq161', bbox: WMS_PROBE_BBOX, width: '256', height: '256' });

beforeEach(() => resetWmsProbe());
afterEach(() => setWmsProbeFetch(null));

describe('P51S foreign_blocked', () => {
  it.each([
    [403, 'text/html', '<html>해외에서는 이용할 수 없습니다</html>'],
    [200, 'application/xml', '<ServiceExceptionReport><ServiceException code="X">Overseas access is restricted</ServiceException></ServiceExceptionReport>'],
  ])('브이월드 %s %s → 본문 reason foreign_blocked', async (status, ct, body) => {
    const h = createWmsHandler({
      fetch: async () => ({ status, headers: new Headers({ 'content-type': ct }), arrayBuffer: async () => new TextEncoder().encode(body).buffer as ArrayBuffer }),
      key: () => 'k',
      domain: () => 'd',
      log: () => {},
    });
    const r = await h.handle(good);
    expect(r.status).toBe(502);
    expect(JSON.parse(r.body as string)).toEqual({ reason: 'foreign_blocked' });
    expect(r.headers['x-propedia-upstream-hint']).toBe('foreign_blocked');
    expect(r.headers['Cache-Control']).toBe('no-store');
  });

  it('앱 시험 그림: foreign_blocked → 준비 중(사유는 상태에만)', async () => {
    setWmsProbeFetch(async () => ({ status: 502, headers: new Headers({ 'content-type': 'application/json' }), json: async () => ({ reason: 'foreign_blocked' }) }));
    expect(await ensureWmsProbe(true)).toBe('pending');
    expect(useWmsProbe.getState()).toMatchObject({ state: 'pending', reason: 'foreign_blocked' });
  });

  it('레이어 탭 안내 문구(P63-1 결정 D로 바뀜)', () => {
    expect(WMS_PENDING_TEXT).toBe('지금은 브이월드에서 이 지도를 받지 못하고 있어요');
  });
});
