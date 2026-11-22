/**
 * P14 B-2 필지 조회 서버 함수(api/_lib). 네트워크 없음 — 원본 저장 응답(tests/fixtures/vworld, 원본 tests/fixtures/vworld에서 복사)으로 돈다.
 * 경우: 정상·데이터 없음·키 오류·강남구 밖·시간 초과·429, 입력 검사, 캐시, 원본 해석 규칙(build_land·centroid).
 */
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { describe, expect, it } from 'vitest';
import {
  ALLOWED_QUERY_KEYS,
  CACHE_MAX,
  cacheKey,
  checkQuery,
  cleanEnv,
  clientIp,
  createParcelAtHandler,
  RATE_LIMIT_MESSAGE,
  TtlCache,
} from '../api/_lib/parcelAt';
import {
  centroid,
  contains,
  DATA_URL,
  GANGNAM_BJD,
  getLand,
  LiveError,
  NO_KEY_NOTE,
  NOT_FOUND_NOTE,
  NOTE,
  PARCEL_COORD_SOURCE,
  PARCEL_NO_KEY_NOTE,
  PARCEL_NOT_FOUND_NOTE,
  PARCEL_OUTSIDE_NOTE,
  PARCEL_TIMEOUT_NOTE,
  PARCEL_UNAVAILABLE_NOTE,
  type Fetcher,
  type Params,
} from '../api/_lib/vworld';

const FIX = path.resolve(__dirname, 'fixtures', 'vworld');
const load = (name: string) => JSON.parse(fs.readFileSync(path.join(FIX, name), 'utf8')) as unknown;

// 원본 tests/live_fixtures.py FixtureFetch와 같은 대응
const PARCEL_AT: Record<string, string> = {
  'POINT(127.031577 37.498701)': 'parcel_at_1168010100108230000.json', // 역삼동 823
  'POINT(127.084139 37.493922)': 'parcel_at_daecheong.json', // 일원동 629-8
  'POINT(127.0325 37.4837)': 'parcel_at_outside.json', // 서초구
};
const PARCEL_BY_PNU: Record<string, string> = {
  'pnu:=:1168010100108230000': 'parcel_at_1168010100108230000.json',
  'pnu:=:1168011400106290008': 'parcel_at_daecheong.json',
};
class FixtureFetch {
  calls: { url: string; params: Params }[] = [];
  constructor(private readonly opts: { failAll?: boolean; wrongKey?: boolean } = {}) {}
  fetch: Fetcher = async (url, params) => {
    this.calls.push({ url, params: { ...params } });
    if (this.opts.failAll) throw new LiveError('TimeoutError');
    if (url === DATA_URL) {
      if (this.opts.wrongKey) return { response: { status: 'ERROR', error: { code: 'INVALID_KEY', text: '등록되지 않은 인증키입니다.' } } };
      const name = 'geomFilter' in params ? PARCEL_AT[String(params.geomFilter)] : PARCEL_BY_PNU[String(params.attrFilter)];
      return load(name ?? 'parcel_at_notfound.json');
    }
    if (this.opts.wrongKey) return load('getLandUseAttr_wrongkey.json');
    const op = url.split('/').at(-1)!;
    const f = `${op}_${String(params.pnu)}.json`;
    if (fs.existsSync(path.join(FIX, f))) return load(f);
    const nodata = `${op}_nodata.json`;
    return load(fs.existsSync(path.join(FIX, nodata)) ? nodata : 'getLandUseAttr_nodata.json');
  };
}

const NOW = Date.parse('2026-11-16T03:00:00Z');
function make(ff = new FixtureFetch(), key: string | undefined = 'test-key') {
  let t = NOW;
  const h = createParcelAtHandler({ fetch: ff.fetch, key: () => key, domain: () => 'http://localhost:3000', now: () => t });
  return { h, ff, tick: (ms: number) => (t += ms) };
}
const q = (s: string) => new URLSearchParams(s);
let ipSeq = 0;
const ip = () => `10.0.0.${++ipSeq}`;

describe('P14 B-2 서버 함수 — 픽스처 6경우', () => {
  it('정상: 점 → 역삼동 823, 경계 중심점, 토지 정보(이 필지는 토지 응답 없음 → 원본 문구)', async () => {
    const { h, ff } = make();
    const r = await h.handle(q('lon=127.031577&lat=37.498701'), ip());
    expect(r.status).toBe(200);
    const b = r.body;
    expect(b.status).toBe('ok');
    expect(b.pnu).toBe('1168010100108230000');
    expect(b.jibun_address).toBe('서울특별시 강남구 역삼동 823');
    expect(b.boundary?.type).toMatch(/Polygon/);
    expect(b.centroid?.source).toBe(PARCEL_COORD_SOURCE);
    expect(contains(b.boundary!, b.centroid!.lon, b.centroid!.lat)).toBe(true);
    expect(b.land?.found).toBe(false);
    expect(b.land?.note).toBe(NOT_FOUND_NOTE);
    expect(b.as_of).toBe('2026-11-16');
    // 연속지적도 1회 + 토지 3종(토지특성·공시지가는 올해 없으면 작년으로 한 번 더)
    expect(ff.calls[0]!.url).toBe(DATA_URL);
    expect(ff.calls[0]!.params).toMatchObject({ data: 'LP_PA_CBND_BUBUN', crs: 'EPSG:4326', geomFilter: 'POINT(127.031577 37.498701)' });
    expect(ff.calls.every((c) => !/req\/address|req\/search/.test(c.url))).toBe(true); // 지오코더·주소 검색 없음
    expect(JSON.stringify(b)).not.toContain('test-key');
  });

  it('정상(토지 정보): 압구정동 527 원본 토지 3종 응답 → 원본 build_land와 같은 값', async () => {
    const ff = new FixtureFetch();
    const land = await getLand(
      '1168011000105270000',
      { lat: 37.529, lon: 127.043, source: PARCEL_COORD_SOURCE },
      { fetch: ff.fetch, key: 'k', domain: 'd' },
      NOW,
    );
    expect(land.status).toBe('ok');
    expect(land).toMatchObject({ jimok: '대', area_m2: 7774.2, land_use_zone: '제3종일반주거지역', land_use_zone2: null, use_situation: '아파트' });
    expect(land.terrain).toBe('평지 · 사다리형');
    expect(land.official_price?.won_per_m2).toBeGreaterThan(0);
    expect(land.zones.length).toBeGreaterThan(0);
    expect(land.note).toBe(NOTE);
    expect(land.found).toBe(true);
  });

  it('데이터 없음: 그 점에 필지가 없으면 not_found(원본 문구)', async () => {
    const { h } = make();
    const r = await h.handle(q('lon=127.05&lat=37.5'), ip());
    expect(r.body).toMatchObject({ status: 'not_found', message: PARCEL_NOT_FOUND_NOTE, land: null });
  });

  it('키 오류: 연속지적도 ERROR → unavailable, 키 없음 → 원본 "키가 설정되지 않아"', async () => {
    const { h } = make(new FixtureFetch({ wrongKey: true }));
    const r = await h.handle(q('lon=127.031577&lat=37.498701'), ip());
    expect(r.body).toMatchObject({ status: 'unavailable', message: PARCEL_UNAVAILABLE_NOTE });
    const ff = new FixtureFetch({ wrongKey: true });
    const land = await getLand('1168011000105270000', null, { fetch: ff.fetch, key: 'k', domain: 'd' }, NOW);
    expect(land.status).toBe('unavailable');
    expect(land.errors?.getLandUseAttr).toBe('INVALID_KEY');
    const none = make(new FixtureFetch(), '');
    const r2 = await none.h.handle(q('lon=127.031577&lat=37.498701'), ip());
    expect(r2.body).toMatchObject({ status: 'unavailable', message: PARCEL_NO_KEY_NOTE });
    expect(none.ff.calls).toHaveLength(0);
    const l2 = await getLand('1168011000105270000', null, { fetch: ff.fetch, key: '', domain: 'd' }, NOW);
    expect(l2.note).toBe(NO_KEY_NOTE);
  });

  it('강남구 밖: 서초구 필지 → outside(경계는 주되 토지 조회 없음), 화면 범위 밖 좌표는 외부 호출 없이 outside', async () => {
    const { h, ff } = make();
    const r = await h.handle(q('lon=127.0325&lat=37.4837'), ip());
    expect(r.body).toMatchObject({ status: 'outside', message: PARCEL_OUTSIDE_NOTE, land: null });
    expect(r.body.pnu?.startsWith('11680')).toBe(false);
    expect(ff.calls).toHaveLength(1);
    const far = make();
    const r2 = await far.h.handle(q('lon=129.0&lat=35.1'), ip());
    expect(r2.body).toMatchObject({ status: 'outside', message: PARCEL_OUTSIDE_NOTE });
    expect(far.ff.calls).toHaveLength(0);
  });

  it('시간 초과: 연속지적도가 TimeoutError → timeout(원본 문구), 캐시하지 않음', async () => {
    const { h } = make(new FixtureFetch({ failAll: true }));
    const r = await h.handle(q('lon=127.031577&lat=37.498701'), ip());
    expect(r.body).toMatchObject({ status: 'timeout', message: PARCEL_TIMEOUT_NOTE });
    expect(h.cache.size).toBe(0);
    const h500 = createParcelAtHandler({
      fetch: async () => {
        throw new LiveError('HTTP 500');
      },
      key: () => 'k',
      domain: () => 'd',
    });
    expect((await h500.handle(q('pnu=1168010100108230000'), ip())).body.status).toBe('unavailable');
  });

  it('429: 같은 IP 1초 1회, 1분 30회', async () => {
    const { h, tick } = make();
    const me = ip();
    expect((await h.handle(q('lon=127.05&lat=37.5'), me)).status).toBe(200);
    const r = await h.handle(q('lon=127.05&lat=37.5'), me);
    expect(r.status).toBe(429);
    expect(r.body.message).toBe(RATE_LIMIT_MESSAGE);
    expect((await h.handle(q('lon=127.05&lat=37.5'), ip())).status).toBe(200); // 다른 IP는 따로
    let ok = 1;
    for (let i = 0; i < 40; i++) {
      tick(1001);
      if ((await h.handle(q('lon=127.05&lat=37.5'), me)).status === 200) ok++;
    }
    expect(ok).toBeLessThanOrEqual(30);
    tick(61_000);
    expect((await h.handle(q('lon=127.05&lat=37.5'), me)).status).toBe(200);
  });
});

describe('P14 B-2 입력 검사·캐시', () => {
  it('쿼리 키는 lon·lat·pnu만, PNU 19자리·11680', () => {
    expect(ALLOWED_QUERY_KEYS).toEqual(['lon', 'lat', 'pnu']);
    expect(checkQuery(q('pnu=1168010100108230000'))).toEqual({ kind: 'pnu', pnu: '1168010100108230000' });
    expect(checkQuery(q('lon=127.03&lat=37.5'))).toEqual({ kind: 'point', lon: 127.03, lat: 37.5 });
    for (const bad of ['pnu=123', 'pnu=1165010100108230000', 'pnu=11680a0100108230000', 'lon=127', 'lon=x&lat=37.5', 'lon=127&lat=37.5&cash=1', 'pnu=1168010100108230000&lon=127&lat=37.5', 'pnu=1168010100108230000&pnu=1168010100108230001', ''])
      expect('error' in checkQuery(q(bad))).toBe(true);
  });

  it('400은 사유와 함께, 외부 호출 없음', async () => {
    const { h, ff } = make();
    const r = await h.handle(q('pnu=1165010100108230000'), ip());
    expect(r.status).toBe(400);
    expect(r.body.message).toContain('11680');
    const r2 = await h.handle(q('lon=127.03&lat=37.5&income=5500'), ip());
    expect(r2.status).toBe(400);
    expect(r2.body.message).toContain('income');
    expect(ff.calls).toHaveLength(0);
  });

  it('같은 PNU·같은 좌표(소수 5자리)는 10분 메모리 캐시, 최대 500건', async () => {
    const { h, ff, tick } = make();
    await h.handle(q('pnu=1168010100108230000'), ip());
    const n = ff.calls.length;
    const again = await h.handle(q('pnu=1168010100108230000'), ip());
    expect(ff.calls.length).toBe(n);
    expect(again.body.land?.from_cache).toBe(true);
    expect(again.body.land?.cache).toBe('memory');
    tick(10 * 60_000);
    await h.handle(q('pnu=1168010100108230000'), ip());
    expect(ff.calls.length).toBeGreaterThan(n);
    expect(cacheKey({ kind: 'point', lon: 127.0315774, lat: 37.4987011 })).toBe('pt:127.03158,37.49870');
    const c = new TtlCache<number>(1000, 3);
    for (let i = 0; i < 5; i++) c.set(String(i), i, 0);
    expect(c.size).toBe(3);
    expect(c.get('0', 0)).toBeUndefined();
    expect(c.get('4', 0)).toBe(4);
    expect(CACHE_MAX).toBe(500);
  });

  it('PNU 조회: 일원동 629-8(대청마을 안) — 면적 중심이 면 밖이면 원본처럼 centroid null, 토지 정보를 하나도 못 받으면 캐시 안 함', async () => {
    const { h } = make();
    const r = await h.handle(q('pnu=1168011400106290008'), ip());
    expect(r.body.status).toBe('ok');
    expect(r.body.pnu).toBe('1168011400106290008');
    expect(r.body.centroid).toBeNull();
    expect(r.body.land?.status).toBe('unavailable');
    expect(h.cache.size).toBe(0);
    const p = await h.handle(q('lon=127.084139&lat=37.493922'), ip());
    expect(p.body.centroid).toMatchObject({ lon: 127.084139, lat: 37.493922 }); // 점 조회는 누른 점으로 대신(원본)
  });

  it('원본 도형 계산: 구멍 처리, 면 밖 중심은 null', () => {
    const g = { type: 'Polygon', coordinates: [[[0, 0], [4, 0], [4, 4], [0, 4], [0, 0]], [[1, 1], [3, 1], [3, 3], [1, 3], [1, 1]]] };
    expect(contains(g, 0.5, 0.5)).toBe(true);
    expect(contains(g, 2, 2)).toBe(false);
    expect(centroid(g)).toBeNull(); // 면적 중심 (2,2)가 구멍 안
  });

  it('강남구 법정동 14개 = data-src/gangnam-bjd.yaml', () => {
    const text = fs.readFileSync(path.resolve(__dirname, '../data-src/gangnam-bjd.yaml'), 'utf8');
    const codes = [...new Set(text.match(/11680\d{5}/g) ?? [])].sort();
    expect([...GANGNAM_BJD].sort()).toEqual(codes);
    expect(YAML.parse(text)).toBeTruthy();
  });

  it('환경 변수 정리·IP', () => {
    expect(cleanEnv(' "abc" ')).toBe('abc');
    expect(cleanEnv('VWORLD_API_KEY=abc')).toBe('abc');
    expect(clientIp((h) => (h === 'x-forwarded-for' ? '1.2.3.4, 5.6.7.8' : null))).toBe('1.2.3.4');
    expect(clientIp(() => null, '9.9.9.9')).toBe('9.9.9.9');
  });

  it('픽스처에 키·도메인 값이 없다', () => {
    for (const f of fs.readdirSync(FIX)) {
      const t = fs.readFileSync(path.join(FIX, f), 'utf8');
      expect(t).not.toMatch(/propedia-pret?otype\.vercel\.app|localhost:3000/);
      expect(t).not.toMatch(/"key"\s*:/);
    }
  });
});

describe('P14 B-2 배치', () => {
  const root = path.resolve(__dirname, '..');
  it('vercel.json 되돌리기(rewrite)가 /api/를 index.html로 보내지 않는다', () => {
    const v = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8')) as { rewrites: { source: string }[] };
    const re = new RegExp(`^${v.rewrites[0]!.source}$`);
    expect(re.test('/api/parcel-at')).toBe(false);
    expect(re.test('/api/map-config')).toBe(false);
    expect(re.test('/analyze/map')).toBe(true);
  });
  it('src/는 서버 코드(api/·키 이름)를 import하지 않는다', () => {
    const walk = (d: string): string[] =>
      fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
    const files = walk(path.join(root, 'src')).filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\./.test(f));
    for (const f of files) {
      let t = fs.readFileSync(f, 'utf8');
      // P42 C-1: 서버 전용 src/mcp/(api/_lib/mcpBundle.js로만 묶임, check:dist가 dist에서 막음)만 연결 코드 저장소(api/_lib/connectStore)를 가져온다
      // P42f: 같은 src/mcp/만 기준 주소 한 곳(api/_lib/origin — 의존 없음·비밀 값 없음)도 가져온다
      if (/[\\/]src[\\/]mcp[\\/]/.test(f)) t = t.replace(/from ['"](\.\.\/)+api\/_lib\/(connectStore|origin)['"]/g, '');
      expect(t, f).not.toMatch(/from ['"][./]*api\/_lib|VWORLD_API_KEY|VWORLD_DOMAIN/);
    }
  });
});
