/**
 * P39 D-1 동별 집계 함수 하나(domain/dongCounts.ts selectDongCounts): 동별 합 + unknown = 구 전체, countMatchingComplexes(P31~)와 같은 집합·같은 수,
 * 건물 나이 기준이면 나이 단계 키, 조건이 없으면 사람이 채운 칩이 0(배지·탭은 "단지 n"만), 같은 입력이면 같은 결과 객체, 다시 계산 100ms 안.
 * 실제 public/data(시나리오 4개)로 센다. 판정(fit.ts)·규칙 숫자는 바꾸지 않는다.
 */
import { describe, expect, it } from 'vitest';
import { PRESETS } from '../src/dev/presets';
import { profileFromSections } from '../src/engine/conditions/profile';
import { countMatchingComplexes } from '../src/engine/matchCount';
import { classifyAll, FIT_STATUSES } from '../src/engine/fit';
import { AGE_CLASSES } from '../src/engine/age';
import { countDataOf, readData } from './helpers/p31Data';
import { catsOf, selectDongCounts, sortDongs } from '../src/domain/dongCounts';
import { computeComplexAges } from '../src/lib/ageStore';
import { buildChips } from '../src/lib/conditionChips';
import { filledConditionCount } from '../src/lib/dashCopy';
import { emptySections } from '../src/store/analysis';
import type { Rule } from '../src/data/types';
import type { ComplexBuildingsFile } from '../src/data/buildings';

const BJD = readData<{ features: { properties: { bjd_code: string; name: string } }[] }>('map', 'base', 'bjd.geojson');
const DONGS = BJD.features.map((f) => f.properties.bjd_code);
const NAMES = BJD.features.map((f) => ({ code: f.properties.bjd_code, name: f.properties.name }));
const RULES = readData<{ rules: Rule[] }>('rules.json').rules;
const AGES = computeComplexAges(readData<ComplexBuildingsFile>('gangnam', 'complex-buildings.json'), RULES);
const AGE_MAP = Object.fromEntries(Object.entries(AGES.byId).map(([k, v]) => [k, v.cls]));

function profileOf(id: (typeof PRESETS)[number]['id']) {
  const s = PRESETS.find((p) => p.id === id)!.build().sections;
  return { s, p: profileFromSections(s, { now: '2026-11-20T00:00:00.000Z', batchId: 'p39' }) };
}

describe('P39 D-1 동별 집계(조건 비교)', () => {
  for (const preset of PRESETS)
    it(`${preset.id}: 동별 합 + unknown = 전체, countMatchingComplexes와 같음`, () => {
      const { s, p } = profileOf(preset.id);
      const data = countDataOf(s);
      const fit = classifyAll(p, data).value;
      const c = selectDongCounts({ fit, ages: AGE_MAP, mode: 'fit', dongs: DONGS });
      expect(c.cats).toEqual(FIT_STATUSES);
      expect(Object.keys(c.byDong).sort()).toEqual([...DONGS].sort());
      for (const cat of [...FIT_STATUSES, 'total']) {
        const sum = DONGS.reduce((a, d) => a + (c.byDong[d]![cat] ?? 0), 0) + (c.unknown[cat] ?? 0);
        expect(sum, cat).toBe(c.total[cat]);
      }
      expect(c.total.total).toBe(Object.keys(fit.byId).length);
      // countMatchingComplexes(관심 동이 없을 때 강남구 전체): 초록 = total, 동별 초록 = byDong, 상태별 수 = byStatus
      const m = countMatchingComplexes(p, data).value;
      const dongsSet = (s.conditions.dongs ?? []).length ? new Set(s.conditions.dongs) : null;
      for (const st of FIT_STATUSES) {
        const mine = dongsSet ? [...dongsSet].reduce((a, d) => a + (c.byDong[d]?.[st] ?? 0), 0) : c.total[st];
        expect(mine, st).toBe(m.byStatus[st]);
      }
      for (const [d, n] of Object.entries(m.byDong)) expect(c.byDong[d]?.green ?? 0, d).toBe(n);
      // 동 안 목록 = 그 동 수, 가나다순
      for (const d of DONGS) {
        expect(c.members[d]!.length).toBe(c.byDong[d]!.total);
        const names = c.members[d]!.map((x) => x.name);
        expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'ko')));
      }
    });

  it('같은 입력이면 같은 결과 객체(배지·탭·목록이 같은 값), 다시 계산 100ms 안', () => {
    const { s, p } = profileOf('baseline');
    const fit = classifyAll(p, countDataOf(s)).value;
    const a = selectDongCounts({ fit, ages: AGE_MAP, mode: 'fit', dongs: DONGS });
    expect(selectDongCounts({ fit, ages: AGE_MAP, mode: 'fit', dongs: DONGS })).toBe(a);
    // 조건이 바뀐 것처럼 새 결과 객체로 다시 센다
    const fresh = { byId: { ...fit.byId }, meta: { ...fit.meta } };
    const t0 = performance.now();
    selectDongCounts({ fit: fresh, ages: AGE_MAP, mode: 'fit', dongs: DONGS });
    const ms = performance.now() - t0;
    console.info(`[P39 F-4] selectDongCounts 다시 계산 ${ms.toFixed(2)}ms (단지 ${Object.keys(fit.byId).length})`);
    expect(ms).toBeLessThan(100);
  });

  it('동 코드가 없거나 14개 동 밖이면 unknown으로 따로', () => {
    const { s, p } = profileOf('baseline');
    const fit = classifyAll(p, countDataOf(s)).value;
    const id = Object.keys(fit.byId)[0]!;
    const odd = { byId: fit.byId, meta: { ...fit.meta, [id]: { ...fit.meta[id]!, bjd: '' } } };
    const c = selectDongCounts({ fit: odd, ages: AGE_MAP, mode: 'fit', dongs: DONGS });
    expect(c.unknown.total).toBe(1);
    expect(c.unknownMembers.map((m) => m.id)).toEqual([id]);
    expect(DONGS.reduce((a, d) => a + c.byDong[d]!.total, 0) + c.unknown.total).toBe(c.total.total);
  });
});

describe('P39 D-1 건물 나이 기준', () => {
  it('키 = 나이 단계(young·remodel·rebuild·unknown), 합은 같은 단지 수', () => {
    const { s, p } = profileOf('baseline');
    const fit = classifyAll(p, countDataOf(s)).value;
    const c = selectDongCounts({ fit, ages: AGE_MAP, mode: 'age', dongs: DONGS });
    expect(c.cats).toEqual(AGE_CLASSES);
    expect(catsOf('age')).toEqual(AGE_CLASSES);
    for (const d of DONGS) expect(AGE_CLASSES.reduce((a, k) => a + (c.byDong[d]![k] ?? 0), 0)).toBe(c.byDong[d]!.total);
    expect(c.total.total).toBe(Object.keys(fit.byId).length);
    expect(Object.keys(c.byDong[DONGS[0]!]!)).not.toContain('green');
  });
});

describe('P39 D-2 조건이 없을 때', () => {
  it('사람이 채운 조건 칩 0개(배지·탭은 "단지 n"만), 세는 단지 수는 그대로', () => {
    const s = emptySections();
    const p = profileFromSections(s, { now: '2026-11-20T00:00:00.000Z', batchId: 'p39' });
    expect(filledConditionCount(buildChips(p, { dongName: (b) => b, limitTarget: 'max_purchase' }))).toBe(0);
    const fit = classifyAll(p, countDataOf(s)).value;
    const c = selectDongCounts({ fit, ages: AGE_MAP, mode: 'fit', dongs: DONGS });
    expect(c.total.total).toBeGreaterThan(0);
    // 판정은 바꾸지 않는다: 조건이 비면 초록이 없다(예산 없음 → 노랑, 추정 없음 → 회색 — fit.ts 규칙 그대로)
    expect(c.total.green).toBe(0);
  });
});

describe('P39 V6 동 정렬(D51)', () => {
  it('가나다 | 초록 많은 순(같은 수는 가나다)', () => {
    const { s, p } = profileOf('baseline');
    const fit = classifyAll(p, countDataOf(s)).value;
    const c = selectDongCounts({ fit, ages: AGE_MAP, mode: 'fit', dongs: DONGS });
    const byName = sortDongs(NAMES, c, 'name').map((d) => d.name);
    expect(byName).toEqual([...byName].sort((a, b) => a.localeCompare(b, 'ko')));
    const most = sortDongs(NAMES, c, 'most');
    for (let i = 1; i < most.length; i++) {
      const a = c.byDong[most[i - 1]!.code]!.green ?? 0;
      const b = c.byDong[most[i]!.code]!.green ?? 0;
      expect(a).toBeGreaterThanOrEqual(b);
      if (a === b) expect(most[i - 1]!.name.localeCompare(most[i]!.name, 'ko')).toBeLessThan(0);
    }
  });
});
