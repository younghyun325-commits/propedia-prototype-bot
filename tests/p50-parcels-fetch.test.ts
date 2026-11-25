/**
 * P50 C-2 필지 경계 받기(네트워크 없이 가짜 응답): 캐시 있으면 다시 안 받음, 간격·재시도, 필지 속성 말고 버림, 키 값이 글에 없음, 첫 시험이 막히면 나머지 안 받음.
 */
import { describe, expect, it } from 'vitest';
import { fetchParcels, PARCEL_FETCH, readResponse, requestParams, type CachedParcel, type RawFetcher } from '../scripts/parcels/fetchCore';
import { maskSecrets } from '../scripts/lib/env';

const KEY = 'SECRET-KEY-1234567890';
const ok = (pnu: string) => ({
  response: {
    status: 'OK',
    result: {
      featureCollection: {
        features: [
          {
            properties: { pnu, jibun: '316 대', addr: '서울특별시 강남구 대치동 316', jiga: '12345', owner_nm: '홍길동', ag_geom: 'x' },
            geometry: { type: 'MultiPolygon', coordinates: [[[[127, 37.5], [127.001, 37.5], [127.001, 37.501], [127, 37.5]]]] },
          },
        ],
      },
    },
  },
});

function harness(fetcher: RawFetcher, cached: string[] = []) {
  const store = new Map<string, CachedParcel>(cached.map((p) => [p, { pnu: p, status: 'ok', features: [] }]));
  const sleeps: number[] = [];
  const logs: string[] = [];
  return {
    store,
    sleeps,
    logs,
    deps: {
      fetcher,
      key: KEY,
      domain: 'localhost',
      cache: { has: (p: string) => store.has(p), write: (p: CachedParcel) => void store.set(p.pnu, p) },
      sleep: async (ms: number) => void sleeps.push(ms),
      log: (l: string) => void logs.push(l),
      mask: (s: string) => maskSecrets(s, [KEY]),
    },
  };
}

describe('P50 fetch:parcels', () => {
  it('요청: 연속지적도 LP_PA_CBND_BUBUN, PNU 하나(attrFilter), EPSG:4326', () => {
    const p = requestParams('1168010600103160000', KEY, 'localhost');
    expect(p).toMatchObject({ data: 'LP_PA_CBND_BUBUN', attrFilter: 'pnu:=:1168010600103160000', crs: 'EPSG:4326', geometry: 'true' });
  });
  it('응답에서 필지 다각형·PNU·지번만 남긴다(주소·공시지가·소유 관련 칸 버림)', () => {
    const r = readResponse('1', ok('1'));
    expect(r.kind).toBe('ok');
    const s = JSON.stringify(r);
    expect(s).not.toMatch(/owner|홍길동|jiga|addr|ag_geom/);
    if (r.kind === 'ok') expect(Object.keys(r.parcel.features[0]!.properties).sort()).toEqual(['jibun', 'pnu']);
  });
  it('캐시에 있는 PNU는 다시 받지 않는다(끊겼다 이어 받기)', async () => {
    const calls: string[] = [];
    const h = harness(async (_u, p) => (calls.push(p.attrFilter!), ok(p.attrFilter!.slice(6))), ['A']);
    const s = await fetchParcels(['A', 'B', 'C'], h.deps);
    expect(calls).toEqual(['pnu:=:B', 'pnu:=:C']);
    expect(s).toMatchObject({ status: 'done', cached: 1, fetched: 2, failed: [] });
  });
  it('요청 사이 최소 간격, 실패하면 1초·3초 뒤 두 번 다시', async () => {
    let n = 0;
    const h = harness(async (_u, p) => {
      n++;
      if (p.attrFilter === 'pnu:=:B' && n < 4) throw new Error('HTTP 503');
      return ok(p.attrFilter!.slice(6));
    });
    const s = await fetchParcels(['A', 'B'], h.deps);
    expect(s.fetched).toBe(2);
    expect(h.sleeps).toEqual([PARCEL_FETCH.MIN_INTERVAL_MS, 1000, 3000]);
    expect(PARCEL_FETCH.MIN_INTERVAL_MS).toBeGreaterThanOrEqual(200);
  });
  it('첫 시험이 키·도메인 문제면 나머지를 받지 않고 멈춘다(aborted), 글에 키 값 없음', async () => {
    const calls: string[] = [];
    const h = harness(async (_u, p) => (calls.push(p.attrFilter!), { response: { status: 'ERROR', error: { code: 'INCORRECT_KEY', text: `bad key ${KEY}` } } }));
    const s = await fetchParcels(['A', 'B', 'C'], h.deps);
    expect(s.status).toBe('aborted');
    expect(s.abort?.code).toBe('INCORRECT_KEY');
    expect(calls).toHaveLength(1);
    expect(JSON.stringify(s) + h.logs.join('\n')).not.toContain(KEY);
  });
  it('호출량 제한 응답이면 받은 데까지 두고 멈춘다', async () => {
    const h = harness(async (_u, p) => (p.attrFilter === 'pnu:=:B' ? { response: { status: 'ERROR', error: { code: 'OVER_REQUEST_LIMIT' } } } : ok(p.attrFilter!.slice(6))));
    const s = await fetchParcels(['A', 'B', 'C'], h.deps);
    expect(s.status).toBe('limit');
    expect([...h.store.keys()]).toEqual(['A']);
  });
  it('없는 필지(NOT_FOUND)는 not_found로 캐시', async () => {
    const h = harness(async () => ({ response: { status: 'NOT_FOUND' } }));
    const s = await fetchParcels(['A'], h.deps);
    expect(s.notFound).toBe(1);
    expect(h.store.get('A')?.status).toBe('not_found');
  });
});
