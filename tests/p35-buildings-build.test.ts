/**
 * P35 B-1 건물 파일 보강: stale(철거 전으로 보이는 옛 건물)이 P34 나이 계산(dropStaleGis)과 같은 함수,
 * 목록 파일(manifest) 모양, height_basis 값 목록, feature id 고유. 작은 합성 표본만 쓴다(큰 건물 파일을 읽지 않음).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildingProps, staleOnComplexPnu, HEIGHT_BASES, BUILDING_PROPS, type RawBuilding } from '../scripts/buildings/compute';
import { buildManifest, MANIFEST_FILE } from '../scripts/buildings/build';
import { dropStaleGis, isStaleGisDate } from '../scripts/register/compute';
import { BuildingsManifestSchema, BUILDINGS_MANIFEST_URL, buildingFileUrl } from '../src/data/buildingFiles';
import type { BuildingRow } from '../src/data/buildings';

const ROOT = path.resolve(__dirname, '..');
const raw = (i: number, approvedDate: string | null, extra: Partial<RawBuilding> = {}): RawBuilding => ({
  id: `g${i}`,
  pnu: '1168010100100010000',
  bjd: '1168010100',
  purposeCode: '02001',
  dongName: `${i}동`,
  approvedDate,
  heightM: 30,
  groundFloors: 10,
  ...extra,
});
const row = (approvedDate: string | null): BuildingRow => ({ dongName: 'x', pnu: '1168010100100010000', approvedDate, heightM: null, groundFloors: null, householdCount: null });

describe('P35 B-1 stale = P34 D24와 같은 기준(한 함수)', () => {
  const dates = [null, '1984-01-16', '2024-12-31', '2025-01-01', '2025-06-30', '2026-03-01', '2030-01-01'];
  it('dropStaleGis가 빼는 행 = isStaleGisDate가 참인 행(기준 연도 여러 개)', () => {
    for (const ref of [null, 1999, 2026]) {
      const r = dropStaleGis(dates.map(row), ref);
      expect(r.stale).toBe(dates.filter((d) => isStaleGisDate(d, ref)).length);
      expect(r.kept.map((k) => k.approvedDate)).toEqual(dates.filter((d) => !isStaleGisDate(d, ref)));
    }
  });
  it('건물 파일 쪽도 같은 함수를 쓴다(기준을 두 군데에 쓰지 않음)', () => {
    const src = fs.readFileSync(path.join(ROOT, 'scripts', 'buildings', 'compute.ts'), 'utf8');
    expect(src).toMatch(/import \{ isStaleGisDate \} from '\.\.\/register\/compute'/);
    expect(src).not.toMatch(/refYear\s*-\s*1/);
  });
  it('단지 필지 위에서만 판단: 연결 단지 → 그 단지 연도, 연결 없음 → 같은 PNU 단지 중 가장 이른 연도, 단지 없음 → 판단 안 함', () => {
    const years: Record<string, number | null> = { A: 2026, B: 2000 };
    const of = (id: string) => years[id] ?? null;
    expect(staleOnComplexPnu('1984-01-16', { complexId: 'A' }, [{ complexId: 'A' }], of)).toBe(true);
    expect(staleOnComplexPnu('2025-02-01', { complexId: 'A' }, [{ complexId: 'A' }], of)).toBe(false);
    expect(staleOnComplexPnu('1984-01-16', null, [{ complexId: 'A' }, { complexId: 'B' }], of)).toBe(true);
    expect(staleOnComplexPnu('1999-05-01', null, [{ complexId: 'A' }, { complexId: 'B' }], of)).toBe(false);
    expect(staleOnComplexPnu('1950-01-01', null, [], of)).toBe(false);
  });
  it('stale이면 속성 stale: true, 아니면 속성 없음(속성 목록 고정)', () => {
    expect(buildingProps(raw(1, '1984-01-16'), null, 3, true).stale).toBe(true);
    expect('stale' in buildingProps(raw(1, '2026-01-01'), null, 3, false)).toBe(false);
    expect([...BUILDING_PROPS]).toEqual(['id', 'h', 'floors', 'height_basis', 'complex_id', 'pnu', 'approved_year', 'stale']);
  });
});

describe('P35 B-1 height_basis 값·feature id', () => {
  it('height_basis는 register·gis·floors·none 네 값(앱 형식과 같은 목록)', () => {
    expect([...HEIGHT_BASES]).toEqual(['register', 'gis', 'floors', 'none']);
    const got = new Set([
      buildingProps(raw(1, null), null, 3).height_basis,
      buildingProps(raw(2, null, { heightM: null }), null, 3).height_basis,
      buildingProps(raw(3, null, { heightM: null, groundFloors: null }), null, 3).height_basis,
      buildingProps(raw(4, null), { complexId: 'A', assetType: 'apartment', registerHeights: new Map([['4동', 40]]) }, 3).height_basis,
    ]);
    expect([...got].sort()).toEqual([...HEIGHT_BASES].sort());
    for (const b of got) expect(HEIGHT_BASES).toContain(b);
  });
  it('feature id는 짧은 문자열이고 겹치지 않는다(지도 promoteId)', () => {
    const ids = Array.from({ length: 500 }, (_, i) => buildingProps(raw(i, null), null, 3).id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^g\d{1,8}$/);
    // P36 A-2: 실제 빌드 코드는 파일 안 순번이 아니라 GIS건물통합식별번호로 id를 만든다(stableBuildingIds, tests/p36-stale-ids)
    const src = fs.readFileSync(path.join(ROOT, 'scripts', 'buildings', 'build.ts'), 'utf8');
    expect(src).toMatch(/stableBuildingIds\(keys\)/);
    expect(src).not.toMatch(/id: `g\$\{start \+ i\}`/);
  });
});

describe('P35 B-1 목록 파일(manifest.json)', () => {
  const m = buildManifest(
    [
      { bjd: '1168011000', n: 338, gz: 22.94, stale: 2 },
      { bjd: '1168010100', n: 5083, gz: 228.9, stale: 23 },
    ],
    '2026-11-09',
    '2026-11-21T00:00:00.000Z',
  );
  it('형식(동 코드 → 파일 이름·건물 수·gzip 크기·stale 수·기준일), 동 코드 순서', () => {
    expect(BuildingsManifestSchema.parse(m)).toEqual(m);
    expect(Object.keys(m.dongs)).toEqual(['1168010100', '1168011000']);
    expect(m.dongs['1168011000']).toEqual({ file: '1168011000.geojson', buildings: 338, gzip_kb: 22.9, stale: 2, as_of: '2026-11-09' });
    expect(m.height_bases).toEqual([...HEIGHT_BASES]);
    expect(m.source.url).toMatch(/^https:\/\/www\.data\.go\.kr\//);
  });
  it('주소: /data/gangnam/buildings/manifest.json, 동 파일은 같은 폴더', () => {
    expect(MANIFEST_FILE).toBe('manifest.json');
    expect(BUILDINGS_MANIFEST_URL).toBe('/data/gangnam/buildings/manifest.json');
    expect(buildingFileUrl('1168010100.geojson')).toBe('/data/gangnam/buildings/1168010100.geojson');
  });
  it('P42h-2(H-54 확정): 목록 파일·동별 파일이 git·배포에 들어간다(폴더를 .gitignore에서 뺌), 화면 검사용 빌드는 계속 git 제외', () => {
    expect(fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8')).not.toMatch(/^public\/data\/gangnam\/buildings\/$/m);
    expect(fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8')).toMatch(/^dist-review$/m);
  });
});
