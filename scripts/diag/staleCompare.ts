/**
 * P36 A-1 철거 전 건물 두 집합 대조(순수 함수, tests/p36-stale-ids.test.ts).
 *  - 나이 계산(P34 build:register): 단지마다 그 단지 PNU의 GIS 건물을 용도로 고른 뒤(gisRowsForTarget) 단지 준공 연도로 isStaleGisDate.
 *    단지 단위로 세므로 아파트·오피스텔이 같은 PNU를 쓰면 한 건물이 두 번 셀 수 있다.
 *  - 3D(P35 build:buildings): 건물마다 한 번, 단지 PNU 위 모든 건물(용도 무관)을 연결된 단지(없으면 같은 PNU 단지 중 가장 이른 연도)로 isStaleGisDate.
 */
import { linkComplex, staleOnComplexPnu, type ComplexPnuInfo, type RawBuilding } from '../buildings/compute';
import { gisRowsForTarget, isStaleGisDate, referenceYear } from '../register/compute';
import type { RegisterTarget } from '../register/targets';

export interface StaleCompare {
  /** 나이 계산에서 뺀 (단지, 건물) 행 수 — P34 보고 값 */
  ageRows: number;
  /** 나이 계산에서 뺀 건물 id → 뺀 단지들 */
  age: Map<string, string[]>;
  /** 3D stale 건물 id */
  view3d: Set<string>;
  onlyAge: string[];
  only3d: string[];
}

export function compareStale(raw: readonly RawBuilding[], targets: readonly RegisterTarget[]): StaleCompare {
  const byPnuRows = new Map<string, RawBuilding[]>();
  for (const b of raw) byPnuRows.set(b.pnu, [...(byPnuRows.get(b.pnu) ?? []), b]);

  const age = new Map<string, string[]>();
  let ageRows = 0;
  for (const t of targets) {
    const ref = referenceYear(t);
    for (const { row } of gisRowsForTarget(t, byPnuRows)) {
      if (!isStaleGisDate(row.approvedDate, ref)) continue;
      ageRows++;
      age.set(row.id, [...(age.get(row.id) ?? []), t.complexId]);
    }
  }

  const refYears = new Map(targets.map((t) => [t.complexId, referenceYear(t)]));
  const byPnu = new Map<string, ComplexPnuInfo[]>();
  for (const t of targets)
    for (const p of t.pnus) byPnu.set(p, [...(byPnu.get(p) ?? []), { complexId: t.complexId, assetType: t.assetType, registerHeights: null }]);
  const purposesOf = new Map<string, Set<string>>();
  for (const b of raw) purposesOf.set(b.pnu, (purposesOf.get(b.pnu) ?? new Set()).add(b.purposeCode.slice(0, 2)));
  const view3d = new Set<string>();
  for (const b of raw) {
    const cands = byPnu.get(b.pnu) ?? [];
    if (!cands.length) continue;
    const link = linkComplex(b, cands, (a) => purposesOf.get(b.pnu)?.has(a === 'apartment' ? '02' : '14') ?? false);
    if (staleOnComplexPnu(b.approvedDate, link, cands, (id) => refYears.get(id) ?? null)) view3d.add(b.id);
  }
  return {
    ageRows,
    age,
    view3d,
    onlyAge: [...age.keys()].filter((id) => !view3d.has(id)).sort(),
    only3d: [...view3d].filter((id) => !age.has(id)).sort(),
  };
}
