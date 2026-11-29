/**
 * P30 F 토지거래허가 판정(lib/landPermit.ts): 판정 순서 4가지, 두 목록 겹침(F-5), 토지이용계획 지정(otherPermitZone),
 * 기간이 지났을 때 문장 끝, B-3 표본 PNU 10개(2026-11-20 브이월드 토지이용계획 실제 응답: 10개 모두 "토지거래계약에관한허가구역(포함)").
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { RegulationsFileSchema } from '../src/data/regulations';
import {
  EUM_URL,
  OTHER_PERMIT_TEXT,
  UNKNOWN_TEXT,
  hasPermitZone,
  landPermitStatus,
  permitPnuSets,
} from '../src/lib/landPermit';
import { EXPIRED_SUFFIX } from '../src/lib/regulationText';

const ROOT = path.resolve(__dirname, '..');
const read = (...p: string[]) => JSON.parse(fs.readFileSync(path.join(ROOT, ...p), 'utf8')) as unknown;
const LP = RegulationsFileSchema.parse(read('public', 'data', 'regulations.json')).regulations.find((r) => r.id === 'land-permit-seoul-apt')!;
const TODAY = '2026-11-20';
const PERMIT_ZONE = '토지거래계약에관한허가구역(포함)';

const complexes = (read('public', 'data', 'gangnam', 'complexes.json') as { complexes: { pnu: string | null }[] }).complexes;
const officetels = (read('public', 'data', 'gangnam', 'officetels-complexes.json') as { complexes: { pnu: string | null }[] }).complexes;
const origin = (read('public', 'data', 'map', 'layers', 'apartments.geojson') as { features: { properties: { pnus?: string[] } }[] }).features;
const SETS = permitPnuSets(complexes, origin.map((f) => f.properties.pnus ?? []), officetels);
const judge = (pnu: string, zones?: string[], today = TODAY) =>
  landPermitStatus({ pnu, landUseZones: zones, isApartmentComplexPnu: SETS.apartment.has(pnu), isOfficetelPnu: SETS.officetel.has(pnu) }, LP, today);

const APPLIES = '이 필지의 아파트는 서울 전역 아파트 토지거래허가구역 대상이에요. 사려면 먼저 구청 허가가 필요하고, 허가받아 사면 2년 동안 직접 살아야 해요.';
const NOT_APPLIES = '오피스텔은 서울 전역 아파트 토지거래허가구역 대상이 아니에요.';

describe('P30 F-2 판정 순서', () => {
  const input = (o: Partial<Parameters<typeof landPermitStatus>[0]>) => ({ pnu: '1168010100100010000', isApartmentComplexPnu: false, isOfficetelPnu: false, ...o });
  it('① 토지이용계획 지정 + 아파트 단지 → 적용(land-use-plan)', () => {
    const r = landPermitStatus(input({ landUseZones: [PERMIT_ZONE], isApartmentComplexPnu: true }), LP, TODAY);
    expect(r).toMatchObject({ status: 'applies', basis: 'land-use-plan', otherPermitZone: false, text: APPLIES });
  });
  it('② 아파트 단지 목록(토지이용계획 없음) → 적용(complex-list)', () => {
    expect(landPermitStatus(input({ isApartmentComplexPnu: true }), LP, TODAY)).toMatchObject({ status: 'applies', basis: 'complex-list', text: APPLIES });
  });
  it('③ 오피스텔 목록만 → 적용 안 됨(officetel-list)', () => {
    expect(landPermitStatus(input({ isOfficetelPnu: true }), LP, TODAY)).toMatchObject({ status: 'not-applies', basis: 'officetel-list', text: NOT_APPLIES, otherPermitZone: false });
  });
  it('④ 그 밖 → 모름(none), 단독·다세대·상가·빈 땅 안내', () => {
    const r = landPermitStatus(input({}), LP, TODAY);
    expect(r).toMatchObject({ status: 'unknown', basis: 'none', text: UNKNOWN_TEXT });
    expect(UNKNOWN_TEXT).toContain('단지 밖의 단독·다세대·상가·빈 땅은 대상이 아니에요');
  });
  it('F-5 두 목록에 모두 있으면 적용', () => {
    expect(landPermitStatus(input({ isApartmentComplexPnu: true, isOfficetelPnu: true }), LP, TODAY).status).toBe('applies');
  });
  it('아파트가 아닌데 토지이용계획 지정이 있으면 otherPermitZone + 단정하지 않는 문장(상태는 ③·④로)', () => {
    const o = landPermitStatus(input({ landUseZones: [PERMIT_ZONE], isOfficetelPnu: true }), LP, TODAY);
    expect(o).toMatchObject({ status: 'not-applies', otherPermitZone: true, otherText: OTHER_PERMIT_TEXT });
    const u = landPermitStatus(input({ landUseZones: [PERMIT_ZONE] }), LP, TODAY);
    expect(u).toMatchObject({ status: 'unknown', otherPermitZone: true });
    expect(OTHER_PERMIT_TEXT).not.toMatch(/다른 토지거래허가구역에 들어 있어요/);
  });
  it('지정 이름 찾기: 토지거래계약에관한허가구역·토지거래허가구역, 다른 이름은 아님', () => {
    expect(hasPermitZone(['제3종일반주거지역', PERMIT_ZONE])).toBe(true);
    expect(hasPermitZone(['토지거래허가구역'])).toBe(true);
    expect(hasPermitZone(['개발행위허가제한지역', '지구단위계획구역'])).toBe(false);
    expect(hasPermitZone(undefined)).toBe(false);
  });
  it('기간이 지나면 판정은 그대로, 문장 끝에 "(기간이 지나 다시 확인이 필요해요)"', () => {
    const r = landPermitStatus(input({ isApartmentComplexPnu: true }), LP, '2027-01-01');
    expect(r.status).toBe('applies');
    expect(r.regStatus).toBe('expired-unconfirmed');
    expect(r.text).toBe(`${APPLIES} ${EXPIRED_SUFFIX}`);
  });
  it('토지이음 링크는 첫 화면 공개 주소만(PNU를 붙이지 않음)', () => {
    expect(EUM_URL).toBe('https://www.eum.go.kr/');
  });
});

describe('P30 B-3 표본 10개(2026-11-20 실제 응답 기준으로 고정)', () => {
  // 10개 모두 토지이용계획에 "토지거래계약에관한허가구역(포함)"이 있었다(아파트·오피스텔·단독·상가·빈 땅 구분 없음)
  const SAMPLES: [string, string, 'applies' | 'not-applies' | 'unknown', string][] = [
    ['apartment', '1168010600103160000', 'applies', 'land-use-plan'],
    ['apartment', '1168011000105280000', 'applies', 'land-use-plan'],
    ['apartment', '1168010400101340038', 'applies', 'land-use-plan'],
    ['apartment', '1168010600105060000', 'applies', 'land-use-plan'],
    ['apartment', '1168011000104260000', 'applies', 'land-use-plan'],
    ['officetel', '1168010100106480001', 'not-applies', 'officetel-list'],
    ['officetel', '1168010100107020013', 'not-applies', 'officetel-list'],
    ['house', '1168011400106250000', 'unknown', 'none'],
    ['shop', '1168011400106230000', 'unknown', 'none'],
    ['empty-land', '1168011300101220000', 'unknown', 'none'],
  ];
  for (const [kind, pnu, status, basis] of SAMPLES)
    it(`${kind} ${pnu} → ${status}`, () => {
      const r = judge(pnu, [PERMIT_ZONE]);
      expect(r.status).toBe(status);
      expect(r.basis).toBe(basis);
      expect(r.otherPermitZone).toBe(status !== 'applies');
    });
});

describe('P30 B-4 목록 수', () => {
  it('아파트 PNU 749(complexes 702 ∪ 원본 지도 675), 오피스텔 218, 겹침 47', () => {
    expect(SETS.apartment.size).toBe(749);
    expect(SETS.officetel.size).toBe(218); // 고정 의도: 서로 다른 오피스텔 PNU 수(단지 수와 우연히 같음, P30 조사) — HARDCODED_COUNTS.md §6
    expect([...SETS.officetel].filter((p) => SETS.apartment.has(p)).length).toBe(47);
  });
});
