// @vitest-environment jsdom
/**
 * P63-1 결정 C: 필지 실시간 조회가 실패하면 저장된 자료(단지 필지 경계·공시지가·동별 3D 건물)로 카드를 만든다.
 * 세 경우: 실시간 성공(저장 자료 안 씀) / 대체 경로 / 둘 다 없음("다시 시도"). 실시간 값과 섞지 않는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lookupParcelAt, lookupParcelByPnu, resetParcelLookupCache, retryParcel } from '../src/features/map/parcel/useParcelLookup';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAppLayer } from '../src/features/map/state/appLayer';
import { resetAreaFilesForTest } from '../src/features/map/areas/loader';
import { landPriceLoader } from '../src/data/loadLandPrice';
import { buildingsOn, findStoredParcel, jibunFromPnu, latestLandPrice, ringsAreaM2, storedBasisText } from '../src/features/map/parcel/storedParcel';

const ROOT = path.resolve(__dirname, '..');
const pub = (p: string) => path.join(ROOT, 'public', p);
const EUNMA = { lon: 127.06579, lat: 37.49802, pnu: '1168010600103160000' };
const ROAD = { lon: 127.056, lat: 37.505 };

const parcelsFile = JSON.parse(fs.readFileSync(pub('data/gangnam/complex-parcels.json'), 'utf8'));
const landFile = JSON.parse(fs.readFileSync(pub('data/gangnam/complex-land-price.json'), 'utf8'));

let liveBody: unknown = { status: 'unavailable', message: '필지 정보를 지금 불러오지 못했습니다' };
let liveStatus = 200;
let requested: string[] = [];

beforeEach(() => {
  resetParcelLookupCache();
  resetAreaFilesForTest();
  landPriceLoader.reset();
  useAppLayer.setState({ bjd: null, dongs: [{ bjd_code: '1168010600', name: '대치동' }] as never });
  useMapStore.setState({ parcel: { status: 'idle', reqId: 0 }, selected: null });
  requested = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const u = String(url);
      requested.push(u);
      if (u.startsWith('/api/parcel-at?')) return new Response(JSON.stringify(liveBody), { status: liveStatus, headers: { 'Content-Type': 'application/json' } });
      const f = pub(u.split('?')[0]!.replace(/^\//, ''));
      return fs.existsSync(f) ? new Response(fs.readFileSync(f), { status: 200, headers: { 'Content-Type': 'application/json' } }) : new Response('{}', { status: 404 });
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const until = async (ok: () => boolean) => {
  for (let i = 0; i < 200 && !ok(); i++) await new Promise((r) => setTimeout(r, 10));
};

describe('순수 함수', () => {
  it('점 → 저장된 필지, PNU → 같은 필지, 단지 밖 → 없음', () => {
    const a = findStoredParcel(parcelsFile, EUNMA);
    expect(a?.pnu).toBe(EUNMA.pnu);
    expect(findStoredParcel(parcelsFile, { pnu: EUNMA.pnu })?.complexId).toBe(a?.complexId);
    expect(findStoredParcel(parcelsFile, ROAD)).toBeNull();
    expect(ringsAreaM2(a!.rings)).toBeGreaterThan(100_000); // 은마 대지(약 24만 ㎡ 규모)
  });
  it('공시지가 = 가장 최근 연도, 지번·기준 문구', () => {
    const p = latestLandPrice(landFile, EUNMA.pnu)!;
    const years = (landFile.parcels[EUNMA.pnu] as { year: number }[]).map((r) => r.year);
    expect(p.year).toBe(Math.max(...years));
    expect(jibunFromPnu(EUNMA.pnu, '대치동')).toBe('서울특별시 강남구 대치동 316');
    expect(jibunFromPnu('1168010600203160012', '대치동')).toBe('서울특별시 강남구 대치동 산 316-12');
    expect(storedBasisText(null, null)).toBe('기준일 확인 전');
    expect(storedBasisText('2026-11-25', { base_date: '2026-01-01' })).toBe('필지 경계 2026-11-25 · 공시지가 2026-01-01');
  });
  it('건물 요약: stale 빼고 있는 값만', () => {
    expect(buildingsOn([{ pnu: 'p', floors: 14, approved_year: 1979 }, { pnu: 'p', floors: 3 }, { pnu: 'p', floors: 30, stale: true }, { pnu: 'q' }], 'p')).toEqual({
      count: 2,
      floorsMax: 14,
      years: [1979, 1979],
    });
    expect(buildingsOn([], 'p')).toBeNull();
  });
});

describe('세 경우', () => {
  it('대체 경로: 실시간 unavailable → 저장된 자료 카드(맨 위 기준 한 줄, 지번·면적·공시지가·건물)', async () => {
    liveBody = { status: 'unavailable', message: '필지 정보를 지금 불러오지 못했습니다' };
    liveStatus = 200;
    await lookupParcelAt(EUNMA.lat, EUNMA.lon);
    await until(() => useMapStore.getState().parcel.status === 'done' || useMapStore.getState().parcel.status === 'error');
    const s = useMapStore.getState().parcel;
    expect(s.status).toBe('done');
    if (s.status !== 'done') return;
    expect(s.stored?.basis).toMatch(/^필지 경계 2026-11-25 · 공시지가 \d{4}-01-01$/);
    expect(s.data.pnu).toBe(EUNMA.pnu);
    expect(s.data.jibun_address).toBe('서울특별시 강남구 대치동 316');
    expect(s.data.land?.area_m2).toBeGreaterThan(100_000);
    expect(s.data.land?.official_price?.won_per_m2).toBe(latestLandPrice(landFile, EUNMA.pnu)!.won_per_m2);
    expect(s.data.land?.jimok).toBeNull(); // 자료에 없으면 비움
    expect(s.data.building?.main_count).toBeGreaterThan(0);
    // 카드를 열 때만 받는다: 저장 자료 파일 요청은 실시간 실패 뒤
    const iLive = requested.findIndex((u) => u.startsWith('/api/parcel-at'));
    const iParcels = requested.indexOf('/data/gangnam/complex-parcels.json');
    expect(iParcels).toBeGreaterThan(iLive);
  });
  it('연결 실패(500)도 같은 대체 경로, PNU 조회도 같음', async () => {
    liveStatus = 500;
    liveBody = { status: 'unavailable' };
    await lookupParcelByPnu(EUNMA.pnu);
    await until(() => useMapStore.getState().parcel.status === 'done');
    const s = useMapStore.getState().parcel;
    expect(s.status === 'done' && s.stored).toBeTruthy();
  });
  it('둘 다 없음: 단지 밖 도로 → 안내 + 다시 시도(같은 곳을 다시 조회)', async () => {
    liveStatus = 200;
    liveBody = { status: 'timeout' };
    await lookupParcelAt(ROAD.lat, ROAD.lon);
    await until(() => useMapStore.getState().parcel.status === 'error');
    const s = useMapStore.getState().parcel;
    expect(s.status).toBe('error');
    if (s.status !== 'error') return;
    expect(s.message).toBe('이 자리의 필지 정보를 불러오지 못했어요. 잠시 뒤 다시 눌러 보세요.');
    expect(s.retry).toEqual({ point: [ROAD.lon, ROAD.lat] });
    const before = requested.filter((u) => u.startsWith('/api/parcel-at')).length;
    retryParcel(s.retry!);
    await until(() => requested.filter((u) => u.startsWith('/api/parcel-at')).length > before);
    expect(requested.filter((u) => u.startsWith('/api/parcel-at')).length).toBe(before + 1);
  });
  it('실시간 성공이면 저장된 자료를 받지 않고 섞지 않는다', async () => {
    liveStatus = 200;
    liveBody = {
      status: 'ok', message: null, pnu: EUNMA.pnu, jibun_address: '서울특별시 강남구 대치동 316',
      boundary: null, centroid: { lat: EUNMA.lat, lon: EUNMA.lon, source: 'x' },
      land: { status: 'ok', jimok: '대', area_m2: 1, land_use_zone: null, land_use_zone2: null, zones: [], official_price: null, source: '브이월드', note: null },
      as_of: '2026-11-28', source: '브이월드',
    };
    await lookupParcelAt(EUNMA.lat, EUNMA.lon);
    await until(() => useMapStore.getState().parcel.status === 'done');
    const s = useMapStore.getState().parcel;
    expect(s.status === 'done' && s.stored).toBeFalsy();
    expect(s.status === 'done' && s.data.land?.area_m2).toBe(1);
    expect(requested).not.toContain('/data/gangnam/complex-parcels.json');
    expect(requested).not.toContain('/data/gangnam/complex-land-price.json');
  });
});
