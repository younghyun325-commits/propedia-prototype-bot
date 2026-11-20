import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ComplexBuildingsFileSchema } from '../src/data/buildings';
import type { Rule } from '../src/data/types';
import { classifyAge } from '../src/engine/age';
import { isPending } from '../src/engine/types';
import { computeComplexAges, publishAges, selectComplexAgeMap, useAgeStore } from '../src/lib/ageStore';
import { appCxFeatures } from '../src/features/map/map/fitPins';
import type { AppPoint } from '../src/features/map/state/appLayer';

const ROOT = path.resolve(__dirname, '..');
const RULES = (JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/rules.json'), 'utf8')) as { rules: Rule[] }).rules;
const FILE = ComplexBuildingsFileSchema.parse(JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/gangnam/complex-buildings.json'), 'utf8')));

describe('P34 E-6 selectComplexAgeMap', () => {
  const ages = computeComplexAges(FILE, RULES);
  it('실제 파일: 단지마다 classifyAge와 같은 구분(기준일 = 파일 as_of)', () => {
    expect(Object.keys(ages.byId)).toHaveLength(FILE.complexes.length);
    for (const c of FILE.complexes.slice(0, 200)) {
      const r = classifyAge({ approvedDate: c.approvedDate, approvedYear: c.approvedYear, asOf: FILE.as_of }, RULES);
      expect(isPending(r)).toBe(false);
      if (!isPending(r)) expect(ages.byId[c.complexId]!.cls).toBe(r.value.cls);
    }
  });
  it('선택자 = 지도 핀 나이(appCxFeatures age 속성), 같은 결과는 같은 객체', () => {
    publishAges(ages);
    const map = selectComplexAgeMap(useAgeStore.getState());
    expect(selectComplexAgeMap(useAgeStore.getState())).toBe(map);
    const points: AppPoint[] = FILE.complexes.slice(0, 50).map((c, i) => ({
      complexId: c.complexId,
      assetType: c.assetType,
      name: c.complexId,
      bjd: '1168010100',
      lon: 127 + i * 0.001,
      lat: 37.5,
      coord: 'gis_building',
      originId: null,
      status: 'gray',
      age: ages.byId[c.complexId]!.cls,
    }));
    const feats = appCxFeatures(points, null, [], 'age').features;
    for (const f of feats) {
      const id = String(f.properties!.id).replace(/^cx:/, '');
      expect(f.properties!.age).toBe(map[id]);
      expect(f.properties!.cat).toBe(map[id]);
    }
    publishAges(null);
    expect(selectComplexAgeMap(useAgeStore.getState())).toEqual({});
  });
  it('분포는 네 구분 합 = 단지 수', () => {
    const n = { young: 0, remodel: 0, rebuild: 0, unknown: 0 };
    for (const v of Object.values(ages.byId)) n[v.cls]++;
    expect(n.young + n.remodel + n.rebuild + n.unknown).toBe(FILE.complexes.length);
  });
});
