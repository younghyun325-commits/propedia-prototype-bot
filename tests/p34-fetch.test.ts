import { describe, expect, it } from 'vitest';
import { FETCH_PARAMS, classifyResponse, fetchRegister, hubUrl, type CachedPage, type FetchDeps, type RegisterCache } from '../scripts/register/fetchCore';
import type { HubOp } from '../scripts/register/hub';

const ok = (items: number, total = items) =>
  JSON.stringify({ response: { header: { resultCode: '00', resultMsg: 'NORMAL SERVICE.' }, body: { items: { item: Array.from({ length: items }, (_, i) => ({ dongNm: `${i}` })) }, totalCount: total } } });
const AUTH = JSON.stringify({ OpenAPI_ServiceResponse: { cmmMsgHeader: { errMsg: 'SERVICE_KEY_IS_NOT_REGISTERED_ERROR', returnAuthMsg: '등록되지 않은 서비스키', returnReasonCode: '30' } } });
const QUOTA = JSON.stringify({ OpenAPI_ServiceResponse: { cmmMsgHeader: { errMsg: 'LIMITED_NUMBER_OF_SERVICE_REQUESTS_EXCEEDS_ERROR', returnReasonCode: '22' } } });

function memCache(): RegisterCache & { store: Map<string, CachedPage> } {
  const store = new Map<string, CachedPage>();
  return {
    store,
    read: (p, o, g) => store.get(`${p}/${o}-${g}`) ?? null,
    write: (p, o, g, d) => void store.set(`${p}/${o}-${g}`, d),
  };
}
function deps(responses: ((url: string) => { status: number; body: string })[], cache = memCache()) {
  const urls: string[] = [];
  const sleeps: number[] = [];
  let t = 0;
  let i = 0;
  const d: FetchDeps = {
    fetchImpl: async (url) => {
      urls.push(url);
      const r = responses[Math.min(i++, responses.length - 1)]!(url);
      if (r.status === -1) throw new Error('network down');
      return { status: r.status, text: async () => r.body };
    },
    sleep: async (ms) => {
      sleeps.push(ms);
      t += ms;
    },
    now: () => t,
    cache,
    serviceKey: 'abc%2Bdef',
  };
  return { d, urls, sleeps, cache };
}
const TITLE: HubOp[] = ['getBrTitleInfo'];
const P1 = '1168010600103160000';
const P2 = '1168010100108320003';

describe('P34 B-2 건축물대장 받기(가짜 fetch)', () => {
  it('캐시가 있으면 호출 0', async () => {
    const cache = memCache();
    cache.write(P1, 'getBrTitleInfo', 1, { fetched_at: 'x', totalCount: 3, items: [] });
    const { d, urls } = deps([() => ({ status: 200, body: ok(1) })], cache);
    const s = await fetchRegister([P1], TITLE, d);
    expect(urls).toHaveLength(0);
    expect(s).toMatchObject({ calls: 0, cacheHits: 1, fetchedPnus: 1 });
  });
  it('--refresh면 캐시가 있어도 다시 받는다', async () => {
    const cache = memCache();
    cache.write(P1, 'getBrTitleInfo', 1, { fetched_at: 'x', totalCount: 3, items: [] });
    const { d, urls } = deps([() => ({ status: 200, body: ok(2) })], cache);
    await fetchRegister([P1], TITLE, d, { refresh: true });
    expect(urls).toHaveLength(1);
  });
  it('페이지: totalCount 250 → 3쪽, 같은 PNU는 한 번만, 요청 간격 200ms 이상', async () => {
    const { d, urls, sleeps } = deps([() => ({ status: 200, body: ok(100, 250) })]);
    const s = await fetchRegister([P1, P1], TITLE, d);
    expect(urls.map((u) => new URL(u).searchParams.get('pageNo'))).toEqual(['1', '2', '3']);
    expect(s.calls).toBe(3);
    expect(sleeps.every((ms) => ms <= FETCH_PARAMS.minGapMs)).toBe(true);
    expect(sleeps.reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(FETCH_PARAMS.minGapMs * 2);
  });
  it('실패는 2·4·8초 뒤 세 번 다시 시도하고, 그래도 실패면 그 PNU만 실패 목록', async () => {
    const { d, sleeps } = deps([() => ({ status: 500, body: 'oops' })]);
    const s = await fetchRegister([P1], TITLE, d);
    expect(s.calls).toBe(4);
    expect(s.retries).toBe(3);
    expect(sleeps.filter((x) => x >= 2000)).toEqual([2000, 4000, 8000]);
    expect(s.failed).toEqual([{ pnu: P1, op: 'getBrTitleInfo', reason: 'HTTP 500' }]);
    expect(s.fetchedPnus).toBe(0);
  });
  it('한 번 실패 뒤 성공하면 캐시에 남는다', async () => {
    let n = 0;
    const { d, cache } = deps([() => (n++ === 0 ? { status: -1, body: '' } : { status: 200, body: ok(1) })]);
    const s = await fetchRegister([P1], TITLE, d);
    expect(s).toMatchObject({ calls: 2, retries: 1, fetchedPnus: 1, failed: [] });
    expect(cache.store.size).toBe(1);
  });
  it('호출량 제한이면 멈추고, 다음 실행은 캐시부터 이어 받는다', async () => {
    const cache = memCache();
    let n = 0;
    const first = deps([() => (n++ < 1 ? { status: 200, body: ok(1) } : { status: 200, body: QUOTA })], cache);
    const s1 = await fetchRegister([P1, P2], TITLE, first.d);
    expect(s1.stopped).toEqual({ kind: 'quota', reason: '22 LIMITED_NUMBER_OF_SERVICE_REQUESTS_EXCEEDS_ERROR', atPnu: P1 }); // PNU는 정렬 순서(P2 → P1)
    expect(s1.fetchedPnus).toBe(1);
    const second = deps([() => ({ status: 200, body: ok(1) })], cache);
    const s2 = await fetchRegister([P1, P2], TITLE, second.d);
    expect(second.urls).toHaveLength(1); // P2는 캐시, P1만 호출
    expect(s2).toMatchObject({ cacheHits: 1, fetchedPnus: 2, stopped: null });
  });
  it('키 문제(30)면 다시 시도하지 않고 멈춘다', async () => {
    const { d } = deps([() => ({ status: 403, body: AUTH })]);
    const s = await fetchRegister([P1, P2], TITLE, d);
    expect(s.calls).toBe(1);
    expect(s.stopped?.kind).toBe('auth');
  });
  it('주소에는 PNU를 나눈 값과 키만(사용자 입력 없음), 키는 한 번만 인코딩', () => {
    const u = new URL(hubUrl('getBrTitleInfo', '1168011200200120004', 2, 'abc%2Bdef'));
    expect([...u.searchParams.keys()].sort()).toEqual(['_type', 'bjdongCd', 'bun', 'ji', 'numOfRows', 'pageNo', 'platGbCd', 'serviceKey', 'sigunguCd']);
    expect(u.searchParams.get('serviceKey')).toBe('abc+def');
    expect(u.searchParams.get('platGbCd')).toBe('1');
  });
  it('classifyResponse: 자료 없음(03)은 정상 0건', () => {
    const r = classifyResponse(200, JSON.stringify({ response: { header: { resultCode: '03' }, body: { items: '', totalCount: 0 } } }));
    expect(r).toEqual({ kind: 'ok', totalCount: 0, items: [] });
  });
});
