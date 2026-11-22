import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BUILDING_PROPS,
  buildingProps,
  heightOf,
  linkComplex,
  medianStoreyHeight,
  round6,
  simplifyRing,
  type ComplexPnuInfo,
  type RawBuilding,
} from '../scripts/buildings/compute';
import { dropStaleGis, referenceYear } from '../scripts/register/compute';
import { checkDist } from '../scripts/check-dist';
import { BUILDING_FILES_DIST_DIR, FEATURES } from '../src/config/features';

const ROOT = path.resolve(__dirname, '..');
const B = (over: Partial<RawBuilding>): RawBuilding => ({
  id: 'g1',
  pnu: '1168010600103160000',
  bjd: '1168010600',
  purposeCode: '02000',
  dongName: '1동',
  approvedDate: '1979-08-01',
  heightM: 42.3,
  groundFloors: 14,
  ...over,
});
const APT: ComplexPnuInfo = { complexId: 'kapt:A', assetType: 'apartment', registerHeights: null };

describe('P34 C-3 높이 정하는 순서', () => {
  it('① 단지 건물은 건축물대장 높이(같은 동 이름)', () => {
    const reg: ComplexPnuInfo = { ...APT, registerHeights: new Map([['1동', 45.61]]) };
    expect(heightOf(B({}), reg, 3)).toEqual({ h: 45.6, basis: 'register' });
  });
  it('② 대장이 없거나 0이면 GIS 높이', () => {
    expect(heightOf(B({}), APT, 3)).toEqual({ h: 42.3, basis: 'gis' });
    expect(heightOf(B({}), { ...APT, registerHeights: new Map([['1동', 0]]) }, 3)).toEqual({ h: 42.3, basis: 'gis' });
  });
  it('③ 높이가 없으면 지상층수 × 층고 규칙', () => {
    expect(heightOf(B({ heightM: 0 }), null, 3)).toEqual({ h: 42, basis: 'floors' });
    expect(heightOf(B({ heightM: null }), null, 3)).toEqual({ h: 42, basis: 'floors' });
  });
  it('④ 둘 다 없으면(또는 층고 규칙이 없으면) none', () => {
    expect(heightOf(B({ heightM: 0, groundFloors: 0 }), null, 3)).toEqual({ h: null, basis: 'none' });
    expect(heightOf(B({ heightM: null }), null, null)).toEqual({ h: null, basis: 'none' });
  });
});

describe('P34 C-4 단지 건물 연결', () => {
  const has = (set: string[]) => (a: 'apartment' | 'officetel') => set.includes(a);
  it('같은 PNU에 공동주택이 있으면 상가(근린) 건물은 연결하지 않는다', () => {
    expect(linkComplex(B({}), [APT], has(['apartment']))?.complexId).toBe('kapt:A');
    expect(linkComplex(B({ purposeCode: '04000' }), [APT], has(['apartment']))).toBeNull();
  });
  it('용도가 하나도 맞지 않는 PNU면 모두 연결', () => {
    expect(linkComplex(B({ purposeCode: '' }), [APT], has([]))?.complexId).toBe('kapt:A');
  });
  it('아파트·오피스텔이 같은 PNU면 용도로 나눈다', () => {
    const OF: ComplexPnuInfo = { complexId: 'OF-1', assetType: 'officetel', registerHeights: null };
    expect(linkComplex(B({ purposeCode: '14202' }), [APT, OF], has(['apartment', 'officetel']))?.complexId).toBe('OF-1');
    expect(linkComplex(B({ purposeCode: '02001' }), [APT, OF], has(['apartment', 'officetel']))?.complexId).toBe('kapt:A');
  });
  it('대장이 있으면 대장 동 이름에 있는 건물만', () => {
    const reg: ComplexPnuInfo = { ...APT, registerHeights: new Map([['101동', 40]]) };
    expect(linkComplex(B({ dongName: '101동' }), [reg], has(['apartment']))).not.toBeNull();
    expect(linkComplex(B({ dongName: '상가동' }), [reg], has(['apartment']))).toBeNull();
  });
});

describe('P34 C-2 속성·좌표', () => {
  it('속성은 정해진 목록만', () => {
    const p = buildingProps(B({}), APT, 3);
    expect(Object.keys(p).every((k) => (BUILDING_PROPS as readonly string[]).includes(k))).toBe(true);
    expect(p).toEqual({ id: 'g1', h: 42.3, floors: 14, height_basis: 'gis', complex_id: 'kapt:A', pnu: '1168010600103160000', approved_year: 1979 });
    const q = buildingProps(B({ heightM: 0, groundFloors: null, approvedDate: null }), null, 3);
    expect(q).toEqual({ id: 'g1', height_basis: 'none', pnu: '1168010600103160000' });
  });
  it('좌표 소수 6자리', () => {
    expect(round6(127.0123456789)).toBe(127.012346);
    expect(String(round6(37.4999999999)).split('.')[1]!.length).toBeLessThanOrEqual(6);
  });
  it('1m 단순화: 직선 위 점은 지우고 모서리는 남김, 4점 밑으로는 줄이지 않음', () => {
    const sq: [number, number][] = [[0, 0], [5, 0.1], [10, 0], [10, 5], [10, 10], [5, 10.2], [0, 10], [0, 5], [0, 0]];
    const s = simplifyRing(sq, 1);
    expect(s.length).toBeLessThan(sq.length);
    for (const c of [[0, 0], [10, 0], [10, 10], [0, 10]]) expect(s).toContainEqual(c);
    const tri: [number, number][] = [[0, 0], [1, 0], [0, 1], [0, 0]];
    expect(simplifyRing(tri, 5)).toEqual(tri);
  });
  it('층당 높이 중앙값(열 해석 검사)', () => {
    expect(medianStoreyHeight([{ heightM: 30, groundFloors: 10 }, { heightM: 0, groundFloors: 5 }, { heightM: 40, groundFloors: 10 }])).toBe(3.5);
    expect(medianStoreyHeight([])).toBeNull();
  });
});

describe('P34 GIS 철거 전 건물 빼기(대체 근거만)', () => {
  const row = (d: string | null) => ({ dongName: '', pnu: '1168010600100010000', approvedDate: d, heightM: null, groundFloors: null, householdCount: null });
  it('다른 자료 준공 연도보다 1년 넘게 이른 건물은 뺀다', () => {
    const r = dropStaleGis([row('1984-01-16'), row('2026-03-01'), row(null), row('2025-12-31')], 2026);
    expect(r.stale).toBe(1);
    expect(r.kept.map((x) => x.approvedDate)).toEqual(['2026-03-01', null, '2025-12-31']);
    expect(dropStaleGis([row('1984-01-16')], null).stale).toBe(0);
  });
  it('기준 연도: 단지 정보 사용승인일 → 실거래 건축연도', () => {
    const t = { complexId: 'x', assetType: 'apartment' as const, name: '', bjd: '', pnus: [], kaptApprovedOn: '2026-10-26', buildYear: 1999 };
    expect(referenceYear(t)).toBe(2026);
    expect(referenceYear({ ...t, kaptApprovedOn: null })).toBe(1999);
    expect(referenceYear({ ...t, kaptApprovedOn: null, buildYear: null })).toBeNull();
  });
});

describe('P34 C-5·C-6 동별 건물 파일은 배포하지 않는다(P35부터 3D가 불러온다)', () => {
  const walk = (d: string): string[] =>
    fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  it('P35: 동별 파일 주소는 src/data/buildingFiles.ts 한 곳에만 있다(3D 불러오기는 그 상수를 쓴다)', () => {
    const hits = walk(path.join(ROOT, 'src'))
      .filter((f) => /\.(ts|tsx)$/.test(f) && !f.endsWith(path.join('config', 'features.ts')))
      .filter((f) => /gangnam\/buildings/.test(fs.readFileSync(f, 'utf8').replace(/^\s*(\/\/|\*|\/\*).*$/gm, '')))
      .map((f) => path.relative(ROOT, f).split(path.sep).join('/'));
    expect(hits).toEqual(['src/data/buildingFiles.ts']);
  });
  it('P42h-2(H-54 확정): 기능 스위치가 켜져 있고 .gitignore에 폴더가 없다(저장소·배포에 들어감)', () => {
    expect(FEATURES.buildingFiles).toBe(true);
    expect(fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8')).not.toMatch(/^public\/data\/gangnam\/buildings\/$/m);
  });
  it('check:dist는 dist에 폴더가 있으면 실패로 잡는다', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'p34-dist-'));
    try {
      expect(checkDist(dir, { buildingFiles: false }).some((h) => h.file === BUILDING_FILES_DIST_DIR)).toBe(false);
      fs.mkdirSync(path.join(dir, ...BUILDING_FILES_DIST_DIR.split('/')), { recursive: true });
      expect(checkDist(dir, { buildingFiles: false }).some((h) => h.file === BUILDING_FILES_DIST_DIR)).toBe(true);
      expect(checkDist(dir, { buildingFiles: true }).some((h) => h.file === BUILDING_FILES_DIST_DIR)).toBe(false);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
