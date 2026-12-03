/**
 * P50 D142 단지마다 원천 하나(필지 ok → 필지, 아니면 건물, 둘 다 없으면 핀), 출처 줄 세 가지, 인스펙터 출처 줄, 실제 자료 분포.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { AREA_SOURCE_TEXT, areaSourceLine, pickAreaSources } from '../src/lib/areaSource';
import { complexCounts } from './helpers/dataCounts';

const parcels = {
  source: { fetched_on: '2026-11-25' },
  excluded: [],
  features: [
    { properties: { id: 'p-ok', pnus: ['1', '2'], check: 'ok' } },
    { properties: { id: 'p-out', pnus: ['3'], check: 'outside_buildings' } },
    { properties: { id: 'p-big', pnus: ['4'], check: 'too_large' } },
    { properties: { id: 'p-shared', pnus: ['5'], check: 'shared' } },
  ],
};
const footprints = { source: { as_of: '2026-11-09' }, features: ['p-ok', 'p-out', 'p-shared', 'b-only'].map((id) => ({ properties: { id, buildings: 3 } })) };

describe('P50 pickAreaSources', () => {
  const m = pickAreaSources(parcels, footprints);
  it('한 단지 한 원천: 필지 ok → 필지, 검사 안 통과·필지 없음 → 건물, 둘 다 없으면 없음(핀)', () => {
    expect(m.get('p-ok')).toEqual({ source: 'parcel', n: 2 });
    expect(m.get('p-out')?.source).toBe('building');
    expect(m.get('p-shared')?.source).toBe('building');
    expect(m.get('b-only')?.source).toBe('building');
    expect(m.has('p-big')).toBe(false);
  });
  it('check ok여도 제외 목록(parcel-exclude.yaml)이면 필지를 쓰지 않고 건물 윤곽', () => {
    const p2 = { ...parcels, excluded: [{ id: 'p-ok' }] };
    expect(pickAreaSources(p2, footprints).get('p-ok')).toEqual({ source: 'building', n: 3 });
  });
  it('파일 하나만 받아도 동작(다른 파일 실패 = null)', () => {
    expect(pickAreaSources(null, footprints).get('p-ok')?.source).toBe('building');
    expect(pickAreaSources(parcels, null).get('p-ok')?.source).toBe('parcel');
  });
});

describe('P50 출처 줄', () => {
  const d = { parcel: '2026-11-25', building: '2026-11-09' };
  it('필지만 / 건물만 / 섞임', () => {
    expect(areaSourceLine({ parcel: 3, building: 0 }, d)[0]).toBe('단지 영역은 연속지적도 필지 기준이에요(기준일 2026-11-25)');
    expect(areaSourceLine({ parcel: 0, building: 2 }, d)[0]).toBe('단지 영역은 건물 윤곽 기준이에요(필지 경계 아님)');
    const mixed = areaSourceLine({ parcel: 3, building: 2 }, d);
    expect(mixed[0]).toBe('단지 영역: 필지 3곳 · 건물 윤곽 2곳');
    expect(mixed.join(' ')).toContain('브이월드');
    expect(areaSourceLine({ parcel: 0, building: 0 }, d)).toEqual([]);
  });
  it('인스펙터 한 줄(필지면 필지 수)', () => {
    expect(AREA_SOURCE_TEXT.inspector({ source: 'parcel', n: 2 })).toBe('지도 영역: 연속지적도 필지 2개 기준');
    expect(AREA_SOURCE_TEXT.inspector({ source: 'building', n: 5 })).toContain('건물 윤곽 5동');
    expect(AREA_SOURCE_TEXT.inspector(undefined)).toContain('점으로');
  });
});

describe('P50 실제 자료 분포(필지 · 건물 윤곽 · 핀)', () => {
  const G = path.resolve(__dirname, '..', 'public', 'data', 'gangnam');
  const rd = (f: string) => JSON.parse(fs.readFileSync(path.join(G, f), 'utf8'));
  it('931곳 중 위치가 있는 단지: 필지 626 · 건물 윤곽 230 · 핀 66(DS8 D521: 채운 점 60곳이 더해져 위치 없음 69 → 9)', () => {
    const m = pickAreaSources(rd('complex-parcels.json'), rd('complex-footprints.json'));
    const pts = rd('complex-points.json') as { points: Record<string, unknown>; no_location: string[] };
    const ids = Object.keys(pts.points);
    const n = { parcel: 0, building: 0, pin: 0 };
    for (const id of ids) {
      const s = m.get(id)?.source;
      if (s === 'parcel') n.parcel++;
      else if (s === 'building') n.building++;
      else n.pin++;
    }
    // 원천 분포는 일부러 고정한 회귀 값, 단지 수는 자료에서(P63-1 §8-6). P50 569·230·63 → DS8 D521 채운 점 60곳(필지 57·핀 3) 더해 626·230·66
    expect(n).toEqual({ parcel: 626, building: 230, pin: 66 });
    expect(n.parcel + n.building + n.pin).toBe(complexCounts().located);
    expect(pts.no_location).toHaveLength(complexCounts().noLocation);
  });
});
