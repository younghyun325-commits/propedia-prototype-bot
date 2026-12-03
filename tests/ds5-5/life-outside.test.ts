/**
 * DS5-5 B(D506) 서울 밖(성남 등) 생활 시설 합치기 — 경계 2km 안만 · 강남구 안 점 뺌 · 같은 이름 50m/아무 점 30m 중복 뺌 ·
 * 경기도 정류장만(먼 지역 BIS가 서울 안 정류장을 다시 적은 행·'테스트' 뺌) · 심평원 종별(상급종합 → 종합병원, 의원·요양병원 뺌) ·
 * 직선거리 근사(경계까지 거리)와 하버사인 차이 · 결과 파일에 더한 자료 기록.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { busKrPlaces, csvRows, distToBoundaryM, EXTRA_BOUNDARY_M, hospitalKrPlaces, hospitalPlaces, mergeOutside, splitCsvQuoted, type Place } from '../../scripts/life/compute';
import { buildLifeNear } from '../../scripts/life/build-life-near';
import { haversineM } from '../../src/engine/geoDistance';
import type { LifeNearFile } from '../../src/data/lifeNear';

const ROOT = path.resolve(__dirname, '../..');
// 강남구 대신 쓰는 작은 상자(127.00~127.02, 37.50~37.52) — 다각형 하나(바깥 고리만)
const BOX: [number, number][][] = [[[127.0, 37.5], [127.02, 37.5], [127.02, 37.52], [127.0, 37.52], [127.0, 37.5]]];
const POLYS = [BOX];
/** 상자 동쪽 경계에서 m만큼 바깥(같은 위도) */
const eastOut = (m: number, lat = 37.51) => 127.02 + m / (111_320 * Math.cos((lat * Math.PI) / 180));

describe('경계까지 거리', () => {
  it('안이면 0, 밖이면 하버사인과 1% 안', () => {
    expect(distToBoundaryM(127.01, 37.51, POLYS)).toBe(0);
    for (const m of [100, 900, 1990, 2500]) {
      const lon = eastOut(m);
      const d = distToBoundaryM(lon, 37.51, POLYS);
      expect(Math.abs(d - haversineM(lon, 37.51, 127.02, 37.51)) / m).toBeLessThan(0.01);
    }
  });
});

describe('mergeOutside', () => {
  const base: Place[] = [{ name: '서울정류장', lat: 37.51, lon: eastOut(500) }];
  it('경계 2km 안·강남구 밖만 더함', () => {
    const extra: Place[] = [
      { name: '안쪽', lat: 37.51, lon: 127.01 }, // 강남구 안 → 뺌
      { name: '가까운 성남', lat: 37.51, lon: eastOut(1500) },
      { name: '먼 성남', lat: 37.51, lon: eastOut(EXTRA_BOUNDARY_M + 300) },
    ];
    const r = mergeOutside(base, extra, POLYS);
    expect(r.added).toBe(1);
    expect(r.list!.map((p) => p.name)).toEqual(['서울정류장', '가까운 성남']);
  });
  it('같은 이름 50m 안 · 이름이 달라도 30m 안이면 같은 시설로 보고 뺌', () => {
    const extra: Place[] = [
      { name: '서울정류장', lat: 37.5103, lon: eastOut(500) }, // 같은 이름 약 33m
      { name: '다른 이름', lat: 37.5102, lon: eastOut(500) }, // 약 22m
      { name: '다른 이름2', lat: 37.5106, lon: eastOut(500) }, // 약 67m → 더함
    ];
    const r = mergeOutside(base, extra, POLYS);
    expect(r.list!.map((p) => p.name)).toEqual(['서울정류장', '다른 이름2']);
  });
  it('서울 자료가 없으면(null) 더하지 않음 — 확인 불가 그대로', () => {
    expect(mergeOutside(null, [{ name: 'x', lat: 37.51, lon: eastOut(100) }], POLYS)).toEqual({ list: null, added: 0 });
  });
});

describe('원자료 고르기', () => {
  it('CSV 따옴표 안 쉼표', () => {
    expect(splitCsvQuoted('a,"b, c",d')).toEqual(['a', 'b, c', 'd']);
    expect(csvRows('\u{FEFF}"x","y"\n1,"2,3"\n')).toEqual([{ x: '1', y: '2,3' }]);
  });
  it('버스: 경기도 행만, 테스트 행 뺌', () => {
    const rows = [
      { 정류장명: '복정역', 위도: '37.47', 경도: '127.12', 도시명: '경기도 성남시' },
      { 정류장명: '강남역', 위도: '37.49', 경도: '127.02', 도시명: '서울특별시' },
      { 정류장명: '강남역', 위도: '37.49', 경도: '127.02', 도시명: '인천광역시' },
      { 정류장명: '테스트', 위도: '37.47', 경도: '127.12', 도시명: '경기도 성남시' },
    ];
    expect(busKrPlaces(rows).map((p) => p.name)).toEqual(['복정역']);
  });
  it('병원: 서울 뺌, 상급종합 → 종합병원, 의원·요양병원 뺌(심평원 자료는 운영 중인 기관만 — 폐업 행 없음)', () => {
    const rows = [
      { 요양기관명: 'A', 종별코드명: '상급종합', 시도코드명: '경기', '좌표(X)': '127.1', '좌표(Y)': '37.45' },
      { 요양기관명: 'B', 종별코드명: '의원', 시도코드명: '경기', '좌표(X)': '127.1', '좌표(Y)': '37.45' },
      { 요양기관명: 'C', 종별코드명: '요양병원', 시도코드명: '경기', '좌표(X)': '127.1', '좌표(Y)': '37.45' },
      { 요양기관명: 'D', 종별코드명: '병원', 시도코드명: '서울', '좌표(X)': '127.1', '좌표(Y)': '37.45' },
      { 요양기관명: 'E', 종별코드명: '치과병원', 시도코드명: '경기', '좌표(X)': '127.1', '좌표(Y)': '37.45' },
    ];
    expect(hospitalKrPlaces(rows)).toEqual([
      { name: 'A', kind: '종합병원', lat: 37.45, lon: 127.1 },
      { name: 'E', kind: '치과병원', lat: 37.45, lon: 127.1 },
    ]);
  });
  it('서울 병원 인허가는 영업 중(01)만 — 폐업 행 뺌(기존 규칙 그대로)', () => {
    const r = hospitalPlaces([
      { TRDSTATEGBN: '03', UPTAENM: '병원', BPLCNM: '폐업병원', X: '200000', Y: '445000' },
      { TRDSTATEGBN: '01', UPTAENM: '병원', BPLCNM: '영업병원', X: '200000', Y: '445000' },
    ]);
    expect(r.map((p) => p.name)).toEqual(['영업병원']);
  });
});

describe('buildLifeNear에 더한 자료 기록', () => {
  it('extra 기록(이름·더한 수) · 단지 값은 합친 목록으로', () => {
    const src = (rows: Record<string, unknown>[]) => ({ source: { title: 't', dataset_id: 'd', url: 'u', service: null, key_name: null, license: 'l', file: 'f' }, fetched_on: '2026-12-03', total: rows.length, rows });
    const raw = { bus: src([{ STOPS_NM: '서울정류장', YCRD: 37.51, XCRD: eastOut(900), STOPS_TYPE: '' }]), mart: null, hospital: null, park: null };
    const pts = { points: { c1: { lat: 37.51, lng: eastOut(1800), source: 'x' } } } as never;
    const extra = { raw: { bus_kr: src([{ 정류장명: '성남정류장', 위도: 37.51, 경도: eastOut(1700), 도시명: '경기도 성남시' }]) }, polys: POLYS };
    const { file } = buildLifeNear(raw, pts, ['c1'], extra);
    const bus = file.sources.find((s) => s.key === 'bus')!;
    expect(bus.extra?.[0]).toMatchObject({ dataset_id: '15067528', used: 1 });
    expect(file.complexes.c1?.bus?.nearest?.name).toBe('성남정류장');
  });
});

describe('저장소 결과 파일(life-near.json)', () => {
  const f = JSON.parse(fs.readFileSync(path.join(ROOT, 'data-src/derived/life-near.json'), 'utf8')) as LifeNearFile;
  it('버스·병원 묶음에 전국 자료 기록이 있고 공원은 전국 자료 그대로(더한 자료 없음)', () => {
    const by = (k: string) => f.sources.find((s) => s.key === k)!;
    expect(by('bus').extra?.map((e) => e.dataset_id)).toEqual(['15067528']);
    expect(by('hospital').extra?.map((e) => e.dataset_id)).toEqual(['15051059']);
    expect(by('park').extra).toBeUndefined();
    expect(by('park').dataset_id).toBe('15012890');
    expect(by('mart').extra).toBeUndefined();
    expect(f.rule).toContain('강남구 경계 2km 안만');
  });
});
