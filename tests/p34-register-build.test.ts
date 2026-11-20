import { describe, expect, it } from 'vitest';
import {
  complexBuildingsOf,
  complexUnitsOf,
  moreThanYearApart,
  registerAnomalies,
  representativeDate,
  type GisBuildingAttr,
} from '../scripts/register/compute';
import { parseExpos, parseTitle, hubDate, checkTitleFields } from '../scripts/register/hub';
import type { RegisterTarget } from '../scripts/register/targets';
import { buildTargets } from '../scripts/register/targets';
import { ComplexBuildingsSchema, ComplexUnitsSchema } from '../src/data/buildings';
import { AREA_BANDS, OFFICETEL_BANDS, areaBand, officetelBand } from '../src/engine/areaBand';
import { SAMPLE_APT2_TITLE, SAMPLE_APT_EXPOS, SAMPLE_APT_TITLE, SAMPLE_OFFI_EXPOS, SAMPLE_OFFI_TITLE } from './fixtures/registerSamples';

const T = (over: Partial<RegisterTarget>): RegisterTarget => ({
  complexId: 'kapt:X',
  assetType: 'apartment',
  name: '표본',
  bjd: '1168010600',
  pnus: ['1168010600100010000'],
  kaptApprovedOn: null,
  buildYear: null,
  ...over,
});
const asOf = { register: '2026-11-21', gis_building: '2026-11-09', kapt: '2026-11-14', build_year: '2026-11-14' };
const ops = ['getBrTitleInfo', 'getBrExposPubuseAreaInfo'];
const titles = (pnu: string, items: typeof SAMPLE_APT_TITLE) => new Map([[pnu, items.map(parseTitle)]]);

describe('P34 대표 사용승인일 규칙', () => {
  it('세대수가 가장 많은 날짜, 같으면 이른 날짜', () => {
    expect(representativeDate([{ date: '2001-05-20', weight: 200 }, { date: '1999-03-10', weight: 120 }, { date: '1999-03-10', weight: 120 }]).date).toBe('1999-03-10');
    expect(representativeDate([{ date: '2001-05-20', weight: 100 }, { date: '1999-03-10', weight: 100 }]).date).toBe('1999-03-10');
    expect(representativeDate([{ date: '2001-05-20', weight: 300 }, { date: '1999-03-10', weight: 100 }]).date).toBe('2001-05-20');
  });
  it('날짜가 둘 이상이면 범위, 하나면 null, 없으면 둘 다 null', () => {
    expect(representativeDate([{ date: '2001-05-20', weight: 1 }, { date: '1999-03-10', weight: 1 }]).range).toEqual(['1999-03-10', '2001-05-20']);
    expect(representativeDate([{ date: '1999-03-10', weight: 1 }]).range).toBeNull();
    expect(representativeDate([{ date: null, weight: 5 }])).toEqual({ date: null, range: null });
  });
  it('표본 1: 상가동은 빼고 아파트 3개 동, 대표 1999-03-10(240세대) · 범위 1999~2001', () => {
    const pnu = '1168010600100010000';
    const r = complexBuildingsOf(T({ pnus: [pnu] }), { titles: titles(pnu, SAMPLE_APT_TITLE), gis: null, asOf, registerOps: ops });
    expect(ComplexBuildingsSchema.safeParse(r).success).toBe(true);
    expect(r.dateBasis).toBe('register');
    expect(r.approvedDate).toBe('1999-03-10');
    expect(r.approvedYear).toBe(1999);
    expect(r.approvedRange).toEqual(['1999-03-10', '2001-05-20']);
    expect(r.buildings.map((b) => b.dongName)).toEqual(['101동', '102동', '103동']);
    expect(r.buildings[2]).toMatchObject({ heightM: 60.1, groundFloors: 20, householdCount: 200 });
    expect(r.source).toEqual({ asOf: '2026-11-21', operation: ops });
  });
  it('표본 3: 오피스텔은 업무시설(오피스텔) 동', () => {
    const pnu = '1168010100108320003';
    const r = complexBuildingsOf(T({ assetType: 'officetel', pnus: [pnu] }), { titles: titles(pnu, SAMPLE_OFFI_TITLE), gis: null, asOf, registerOps: ops });
    expect(r.approvedDate).toBe('2014-06-12');
    expect(r.buildings).toHaveLength(1);
  });
  it('근거 순서: 대장 → GIS → 단지 정보 → 건축연도 → 없음', () => {
    const pnu = '1168010600100010000';
    const gis = new Map<string, GisBuildingAttr[]>([[pnu, [{ pnu, dongName: '1', purposeCode: '02001', approvedDate: '1990-01-01', heightM: 30, groundFloors: 10 }]]]);
    const both = complexBuildingsOf(T({ pnus: [pnu], kaptApprovedOn: '1990-02-01' }), { titles: titles(pnu, SAMPLE_APT_TITLE), gis, asOf, registerOps: ops });
    expect(both.dateBasis).toBe('register');
    const g = complexBuildingsOf(T({ pnus: [pnu], kaptApprovedOn: '1990-02-01' }), { titles: null, gis, asOf, registerOps: ops });
    expect([g.dateBasis, g.approvedDate, g.source.asOf]).toEqual(['gis_building', '1990-01-01', '2026-11-09']);
    const k = complexBuildingsOf(T({ pnus: [pnu], kaptApprovedOn: '1990-02-01', buildYear: 1990 }), { titles: null, gis: null, asOf, registerOps: ops });
    expect([k.dateBasis, k.approvedDate]).toEqual(['kapt', '1990-02-01']);
    const y = complexBuildingsOf(T({ pnus: [pnu], buildYear: 1988 }), { titles: null, gis: null, asOf, registerOps: ops });
    expect([y.dateBasis, y.approvedDate, y.approvedYear]).toEqual(['build_year', null, 1988]);
    const n = complexBuildingsOf(T({ pnus: [pnu] }), { titles: null, gis: null, asOf, registerOps: ops });
    expect([n.dateBasis, n.approvedYear]).toEqual(['none', null]);
  });
  it('단지 정보 사용승인일과 1년 넘게 다르면 otherDate(대표 날짜는 그대로)', () => {
    const pnu = '1168010600100010000';
    const r = complexBuildingsOf(T({ pnus: [pnu], kaptApprovedOn: '2003-01-01' }), { titles: titles(pnu, SAMPLE_APT_TITLE), gis: null, asOf, registerOps: ops });
    expect(r.approvedDate).toBe('1999-03-10');
    expect(r.otherDate).toEqual({ basis: 'kapt', date: '2003-01-01' });
    expect(moreThanYearApart('2000-01-01', '2000-12-31')).toBe(false);
    expect(moreThanYearApart('2000-01-01', '2001-01-02')).toBe(true);
  });
});

describe('P34 B-4 원자료 이상 값(고치지 않고 셈)', () => {
  it('표본 2: 날짜 빈 값·형식 오류·높이 0·층수 0·동 이름 중복', () => {
    const pnu = '1168010600100020000';
    const t = T({ pnus: [pnu] });
    const a = registerAnomalies([t], titles(pnu, SAMPLE_APT2_TITLE));
    expect([a.noDate, a.badDate, a.zeroHeight, a.zeroFloors, a.dupDongName]).toEqual([1, 1, 1, 1, 2]);
    const r = complexBuildingsOf(t, { titles: titles(pnu, SAMPLE_APT2_TITLE), gis: null, asOf, registerOps: ops });
    // 원자료 높이 0은 그대로(고치지 않음)
    expect(r.buildings[0]!.heightM).toBe(0);
    expect(r.approvedDate).toBe('1979-08-01');
  });
  it('hubDate: YYYYMMDD만 날짜로', () => {
    expect(hubDate('19990310')).toBe('1999-03-10');
    expect(hubDate('1999')).toBeNull();
    expect(hubDate('19991340')).toBeNull();
    expect(hubDate('')).toBeNull();
  });
  it('필드가 없으면 알림', () => {
    expect(checkTitleFields(SAMPLE_APT_TITLE)).toEqual([]);
    expect(checkTitleFields([{ dongNm: '1' }])).toEqual(['useAprDay', 'heit', 'grndFlrCnt']);
  });
});

describe('P34 평형 구성(전용·공급면적)', () => {
  it('표본 1: 평형대는 engine/areaBand 정의로, 공급 = 전유 + 지상 주거 공용(주차·관리 제외), 공용 없는 호는 공급 null', () => {
    const pnu = '1168010600100010000';
    const ex = new Map([[pnu, SAMPLE_APT_EXPOS.map(parseExpos)]]);
    const u = complexUnitsOf(T({ pnus: [pnu] }), ex, '2026-11-21')!;
    expect(ComplexUnitsSchema.safeParse(u).success).toBe(true);
    expect(u.bands.map((b) => b.band)).toEqual([areaBand(59.9), areaBand(84.97), areaBand(120.5)]);
    expect(u.bands.map((b) => b.band).every((b) => (AREA_BANDS as readonly string[]).includes(b))).toBe(true);
    const b20 = u.bands.find((b) => b.band === areaBand(59.9))!;
    expect(b20).toMatchObject({ exclusiveM2: [59.9, 59.9], supplyM2: [79.9, 79.9], units: 1 });
    const b30 = u.bands.find((b) => b.band === areaBand(84.97))!;
    expect(b30.supplyM2).toEqual([110.07, 110.07]);
    expect(u.bands.find((b) => b.band === areaBand(120.5))!.supplyM2).toBeNull();
    // 상가 호(근린생활시설)는 빠진다
    expect(u.bands.reduce((s, b) => s + b.units, 0)).toBe(3);
  });
  it('표본 3: 오피스텔은 officetelBand 구간', () => {
    const pnu = '1168010100108320003';
    const u = complexUnitsOf(T({ assetType: 'officetel', pnus: [pnu] }), new Map([[pnu, SAMPLE_OFFI_EXPOS.map(parseExpos)]]), '2026-11-21')!;
    expect(u.bands.map((b) => b.band)).toEqual([officetelBand(23.1), officetelBand(33)]);
    expect(u.bands.every((b) => (OFFICETEL_BANDS as readonly string[]).includes(b.band))).toBe(true);
    expect(u.bands[0]!.supplyM2).toEqual([38.3, 38.3]);
  });
  it('자료가 없으면 null', () => {
    expect(complexUnitsOf(T({}), new Map(), '2026-11-21')).toBeNull();
  });
});

describe('P34 B-1 대상', () => {
  it('대표 PNU(사람 결정 반영) + 단지 PNU 목록, 오피스텔은 대표 PNU', () => {
    const t = buildTargets(
      { complexes: [{ complex_id: 'kapt:A', name: 'A', bjd_code: '1', pnu: '1168010600100010000', approved_on: '1990-01-01', build_year: 1990 }] },
      { complexes: [{ complex_id: 'kapt:A', pnus: ['1168010600100010000', '1168010600100020000'] }] },
      { complexes: [{ officetel_id: 'OF-1', name: 'O', bjd_code: '1', pnu: '1168010600100010000', build_year: 2010 }] },
      { overrides: [{ complex_id: 'kapt:A', pnu: '1168010600100030000' }] },
    );
    expect(t[0]!.pnus).toEqual(['1168010600100030000', '1168010600100010000', '1168010600100020000']);
    expect(t[1]).toMatchObject({ assetType: 'officetel', pnus: ['1168010600100010000'], kaptApprovedOn: null });
  });
});
