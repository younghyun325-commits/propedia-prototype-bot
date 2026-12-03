/**
 * DS5-3 B 생활 시설 — 고르기 규칙(폐업·휴업 뺌 · 준대규모점포 뺌 · 한강선착장 뺌 · 근린공원 이상) · 구 경계 밖 시설 포함 · 받지 못한 자료는 null ·
 * 좌표 변환(EPSG:5174) · 실제 결과 파일 · 거리 표기(999m / 1,000m) · 사실 id 목록.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { busPlaces, hospitalPlaces, lifeNearOf, martPlaces, parkPlaces, tm5174ToWgs84 } from '../../scripts/life/compute';
import { plainZoning as Z } from '../../src/copy/plainZoning';
import type { LifeNearFile } from '../../src/data/lifeNear';

const ROOT = path.resolve(__dirname, '..', '..');

describe('고르기 규칙', () => {
  it('버스: 한강선착장 뺌 · 좌표가 없으면 뺌', () => {
    const b = busPlaces([
      { STOPS_NM: '은마아파트', XCRD: '127.06', YCRD: '37.50', STOPS_TYPE: '일반차로' },
      { STOPS_NM: '한강버스.잠실선착장', XCRD: '127.08', YCRD: '37.51', STOPS_TYPE: '한강선착장' },
      { STOPS_NM: '좌표없음', XCRD: '', YCRD: '', STOPS_TYPE: '마을버스' },
    ]);
    expect(b.map((x) => x.name)).toEqual(['은마아파트']);
  });
  it('대형마트: 영업 중 · 업태 대형마트 · 준대규모점포 뺌(폐업·휴업 뺌)', () => {
    const xy = { XCRD: '204500', YCRD: '444000' };
    const m = martPlaces([
      { BPLC_NM: '영업 대형마트', SALS_STTS_CD: '01', BZSTAT_SE_NM: '대형마트', STOR_SE_NM: '대규모점포', ...xy },
      { BPLC_NM: '구분 빈칸 대형마트', SALS_STTS_CD: '01', BZSTAT_SE_NM: '대형마트', STOR_SE_NM: '', ...xy },
      { BPLC_NM: '기업형 슈퍼', SALS_STTS_CD: '01', BZSTAT_SE_NM: '대형마트', STOR_SE_NM: '준대규모점포', ...xy },
      { BPLC_NM: '폐업 마트', SALS_STTS_CD: '03', BZSTAT_SE_NM: '대형마트', STOR_SE_NM: '대규모점포', ...xy },
      { BPLC_NM: '휴업 마트', SALS_STTS_CD: '02', BZSTAT_SE_NM: '대형마트', STOR_SE_NM: '', ...xy },
      { BPLC_NM: '백화점', SALS_STTS_CD: '01', BZSTAT_SE_NM: '백화점', STOR_SE_NM: '대규모점포', ...xy },
    ]);
    expect(m.map((x) => x.name)).toEqual(['영업 대형마트', '구분 빈칸 대형마트']);
  });
  it('병원: 영업 중 · 종합병원·병원·치과병원·한방병원(요양·정신병원 뺌)', () => {
    const xy = { X: '204500', Y: '444000' };
    const h = hospitalPlaces([
      { BPLCNM: '종합', TRDSTATEGBN: '01', UPTAENM: '종합병원', ...xy },
      { BPLCNM: '일반', TRDSTATEGBN: '01', UPTAENM: '병원', ...xy },
      { BPLCNM: '폐업', TRDSTATEGBN: '03', UPTAENM: '병원', ...xy },
      { BPLCNM: '요양', TRDSTATEGBN: '01', UPTAENM: '요양병원(일반요양병원)', ...xy },
    ]);
    expect(h.map((x) => x.name)).toEqual(['종합', '일반']);
  });
  it('공원: 근린공원 이상만(소공원·어린이공원 뺌)', () => {
    const p = parkPlaces([
      { 공원명: '도곡근린공원', 공원구분: '근린공원', 위도: '37.49', 경도: '127.04' },
      { 공원명: '작은 쉼터', 공원구분: '소공원', 위도: '37.49', 경도: '127.04' },
      { 공원명: '놀이터', 공원구분: '어린이공원', 위도: '37.49', 경도: '127.04' },
    ]);
    expect(p.map((x) => x.name)).toEqual(['도곡근린공원']);
  });
  it('EPSG:5174 → 서울 강남 근처 경위도(숫자가 아니면 null)', () => {
    const p = tm5174ToWgs84('204500', '444000')!;
    expect(p.lat).toBeGreaterThan(37.45);
    expect(p.lat).toBeLessThan(37.55);
    expect(p.lon).toBeGreaterThan(127.0);
    expect(p.lon).toBeLessThan(127.1);
    expect(tm5174ToWgs84('   ', '')).toBeNull();
  });
});

describe('가장 가까운 곳 · 셈 · 받지 못한 자료', () => {
  const P = { lat: 37.4985, lng: 127.0637 };
  it('구 경계 밖 시설도 가까우면 고른다 · 300m·1km 안 수', () => {
    const r = lifeNearOf(P, {
      bus: [
        { name: '안', lat: 37.4994, lon: 127.0637 },
        { name: '먼', lat: 37.52, lon: 127.0637 },
      ],
      mart: [
        { name: '강남구 안 마트', lat: 37.52, lon: 127.0637 },
        { name: '송파구 마트(구 밖)', lat: 37.502, lon: 127.0637 },
      ],
      hospital: [
        { name: '종합', kind: '종합병원', lat: 37.505, lon: 127.0637 },
        { name: '병원', kind: '병원', lat: 37.5, lon: 127.0637 },
        { name: '먼 병원', kind: '병원', lat: 37.52, lon: 127.0637 },
      ],
      park: [{ name: '공원', kind: '근린공원', lat: 37.4985, lon: 127.07 }],
    });
    expect(r.bus).toEqual({ nearest: { name: '안', m: 100 }, r300: 1 });
    expect(r.mart!.nearest!.name).toBe('송파구 마트(구 밖)');
    expect(r.hospital!.r1km).toBe(2);
    expect(r.hospital!.general!.name).toBe('종합');
    expect(r.park!.nearest!.kind).toBe('근린공원');
  });
  it('받지 못한 자료 묶음은 null(확인 불가) · 시설이 하나도 없으면 nearest null', () => {
    const r = lifeNearOf(P, { bus: null, mart: [], hospital: null, park: null });
    expect(r.bus).toBeNull();
    expect(r.mart).toEqual({ nearest: null });
    expect(r.hospital).toBeNull();
  });
});

describe('거리 표기 한 곳', () => {
  it('999m · 1,000m → 1km · 1,234m → 1.2km · 정수 m', () => {
    expect(Z.dist(999)).toBe('999m');
    expect(Z.dist(1000)).toBe('1km');
    expect(Z.dist(1234)).toBe('1.2km');
    expect(Z.dist(362.4)).toBe('362m');
    expect(Z.transit.station('대치', 1450, '3호선')).toBe('대치역 1.5km (3호선)');
  });
});

describe('실제 결과 파일', () => {
  const f = JSON.parse(fs.readFileSync(path.join(ROOT, 'data-src', 'derived', 'life-near.json'), 'utf8')) as LifeNearFile;
  it('단지 931곳 · 점이 있는 단지는 네 묶음 모두 값 · 출처 4개(받은 날)', () => {
    const rows = Object.values(f.complexes);
    expect(rows).toHaveLength(931);
    expect(f.sources.map((s) => s.key)).toEqual(['bus', 'mart', 'hospital', 'park']);
    for (const s of f.sources) expect(s.fetched_on).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    for (const r of rows) {
      if (!r) continue;
      expect(r.bus!.nearest!.m).toBeGreaterThanOrEqual(0);
      expect(Number.isInteger(r.bus!.nearest!.m)).toBe(true);
      expect(r.mart!.nearest).not.toBeNull();
      expect(r.park!.nearest).not.toBeNull();
    }
  });
  it('사실 id 6개가 목록(fact-ids.yaml)에 있다', () => {
    const y = fs.readFileSync(path.join(ROOT, 'data-src', 'fact-ids.yaml'), 'utf8');
    for (const id of ['life.bus.nearest', 'life.bus.r300.count', 'life.mart.nearest', 'life.hospital.r1km.count', 'life.hospital.general_nearest', 'life.park.nearest']) expect(y).toContain(`id: ${id},`);
  });
});
