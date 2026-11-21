// P36 A-1 나이 계산(P34)에서 뺀 건물 ⊆ 3D stale(P35), A-2 건물 id 안정성(표본 자료만, 큰 파일을 읽지 않음)
import { describe, expect, it } from 'vitest';
import { stableBuildingIds, type RawBuilding } from '../scripts/buildings/compute';
import { compareStale } from '../scripts/diag/staleCompare';
import type { RegisterTarget } from '../scripts/register/targets';

const P1 = '1168010300100010000';
const P2 = '1168010300100020000';
const b = (id: string, pnu: string, purposeCode: string, approvedDate: string | null): RawBuilding => ({
  id,
  pnu,
  bjd: pnu.slice(0, 10),
  purposeCode,
  dongName: '',
  approvedDate,
  heightM: null,
  groundFloors: null,
});
const t = (complexId: string, assetType: 'apartment' | 'officetel', pnus: string[], kapt: string | null, buildYear: number | null): RegisterTarget => ({
  complexId,
  assetType,
  name: complexId,
  bjd: '1168010300',
  pnus,
  kaptApprovedOn: kapt,
  buildYear,
});

describe('P36 A-1 철거 전 건물 두 집합', () => {
  // P1: 2024년 준공 아파트 단지 필지 — 옛 공동주택 2동(1982) + 옛 상가(1982) + 새 동(2024)
  // P2: 아파트·오피스텔이 같은 필지(2020) — 옛 공동주택(1990) 하나
  const raw = [
    b('b1', P1, '02000', '1982-11-30'),
    b('b2', P1, '02000', '1982-11-30'),
    b('b3', P1, '04000', '1982-11-30'),
    b('b4', P1, '02000', '2024-01-15'),
    b('b5', P2, '02000', '1990-05-01'),
    b('b6', P2, '14000', '2020-03-01'),
  ];
  const targets = [t('A', 'apartment', [P1], '2024-01-15', null), t('B', 'apartment', [P2], null, 2020), t('C', 'officetel', [P2], null, 2020)];
  const r = compareStale(raw, targets);

  it('나이 계산은 단지마다 세서 같은 필지 건물을 두 번 셀 수 있다', () => {
    expect(r.ageRows).toBe(3); // A: b1·b2, B: b5 (C는 업무시설 b6만 보므로 0)
    expect([...r.age.keys()].sort()).toEqual(['b1', 'b2', 'b5']);
  });
  it('3D는 같은 필지의 상가·부속 건물도 뺀다', () => {
    expect([...r.view3d].sort()).toEqual(['b1', 'b2', 'b3', 'b5']);
    expect(r.only3d).toEqual(['b3']);
  });
  it('나이 계산에서 뺀 건물 ⊆ 3D stale', () => {
    expect(r.onlyAge).toEqual([]);
    for (const id of r.age.keys()) expect(r.view3d.has(id)).toBe(true);
  });
});

describe('P36 A-2 건물 id', () => {
  const rows = [
    { gisId: '2004202213904447137900000000', srcId: '12739' },
    { gisId: '1996202218174447022400000000', srcId: '10608' },
    { gisId: '2015204789764413667400000000', srcId: '35201' },
    { gisId: '2015204789764413667400000000', srcId: '35202' },
    { gisId: '', srcId: '777' },
  ];
  it('GIS건물통합식별번호 기반, 겹치는 번호만 원천도형ID를 붙인다', () => {
    expect(stableBuildingIds(rows)).toEqual([
      'b2004202213904447137900000000',
      'b1996202218174447022400000000',
      'b2015204789764413667400000000-35201',
      'b2015204789764413667400000000-35202',
      's777',
    ]);
  });
  it('두 번 만들어도, 읽는 순서가 바뀌어도 같은 건물은 같은 id', () => {
    const first = new Map(rows.map((r, i) => [stableBuildingIds(rows)[i], `${r.gisId}|${r.srcId}`]));
    const shuffled = [rows[3]!, rows[0]!, rows[4]!, rows[2]!, rows[1]!];
    const again = new Map(shuffled.map((r, i) => [stableBuildingIds(shuffled)[i], `${r.gisId}|${r.srcId}`]));
    expect(again).toEqual(first);
    expect(new Set(stableBuildingIds(rows)).size).toBe(rows.length);
  });
  it('숫자만 있는 id를 만들지 않는다(MapLibre promoteId가 숫자로 바꾸지 않게)', () => {
    for (const id of stableBuildingIds(rows)) expect(id).toMatch(/^[bs]/);
  });
  it('같은 식별번호·같은 원천도형ID가 겹치면 멈춘다', () => {
    expect(() => stableBuildingIds([rows[2]!, rows[2]!])).toThrow(/건물 id가 겹쳐요/);
  });
});
