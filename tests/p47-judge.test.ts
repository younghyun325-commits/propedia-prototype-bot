/**
 * P47 A-3 선호 조건 판정(preferenceJudge)과 신호등 반영(fit.ts, D124):
 * 역(기준 안·밖·경계값 같음은 안), 신축·준신축(날짜 경계, 날짜 없음 = 판정 못함), 대단지(1,000 = 맞음, 없음 = 판정 못함),
 * '꼭'/'있으면 좋음'별 반영, 아직 판정하지 않는 항목은 그대로.
 */
import { describe, expect, it } from 'vitest';
import { addYearsIso, judgeLargeComplex, judgeNewBuild, judgeStation, PREF_UNKNOWN_TEXT, prefJudgeText } from '../src/engine/preferenceJudge';
import type { ComplexStationFile } from '../src/data/station';
import { classifyAll, classifyComplex, type ClassifyInput } from '../src/engine/fit';
import { PRESETS } from '../src/dev/presets';
import { profileFromSections } from '../src/engine/conditions/profile';
import { countDataOf } from './helpers/p31Data';
import type { AnalysisSections } from '../src/store/analysis';

const SF: ComplexStationFile = {
  basis: 'straight_line',
  point: 'station_center',
  source: { file: 'f', title: '역 자료', dataset_id: null, as_of: '2026-11-11', license: null },
  outside_gu_stations: true,
  station_count: 1,
  complexes: { a: { station_id: 's', name: '삼성', line: '2호선', m: 500 }, b: { station_id: 's', name: '삼성', line: '2호선', m: 501 } },
};
const B = (byId: Record<string, { approvedDate: string | null; approvedYear: number | null }>) => ({ asOf: '2026-11-09', title: '건물', byId: new Map(Object.entries(byId)) });

describe('P47 역 가까움', () => {
  it('경계값 같음은 기준 안, 1m 넘으면 밖, 자료 없음은 판정 못함', () => {
    expect(judgeStation('a', 500, SF).result).toBe('pass');
    expect(judgeStation('b', 500, SF).result).toBe('fail');
    expect(judgeStation('b', 700, SF).result).toBe('pass');
    expect(judgeStation('z', 500, SF).result).toBe('unknown');
    expect(judgeStation('a', 500, null).result).toBe('unknown');
  });
  it('문장: 직선거리·역 이름·기준·걸어서 재는 거리가 아님(도보 n분·역세권 단정 없음)', () => {
    const t = prefJudgeText('station_near', judgeStation('a', 500, SF), 500);
    expect(t).toBe('역까지 직선 500m(삼성역) — 기준 500m 안(걸어서 재는 거리가 아니에요)');
    expect(t).not.toMatch(/도보|분|역세권/);
    expect(prefJudgeText('station_near', judgeStation('z', 500, SF), 500)).toBe(PREF_UNKNOWN_TEXT);
  });
});

describe('P47 신축·준신축(날짜 단위)', () => {
  it('사용승인일 + n년 ≥ 기준일이면 이내(같은 날 포함)', () => {
    const d = B({ eq: { approvedDate: '2021-11-09', approvedYear: 2021 }, over: { approvedDate: '2021-11-08', approvedYear: 2021 }, ten: { approvedDate: '2016-11-09', approvedYear: 2016 } });
    expect(judgeNewBuild('eq', 5, d).result).toBe('pass');
    expect(judgeNewBuild('over', 5, d).result).toBe('fail');
    expect(judgeNewBuild('ten', 10, d).result).toBe('pass');
    expect(judgeNewBuild('ten', 5, d).result).toBe('fail');
  });
  it('연도만 있으면 연도 차, 날짜·연도 모두 없으면 판정 못함', () => {
    const d = B({ y: { approvedDate: null, approvedYear: 2021 }, n: { approvedDate: null, approvedYear: null } });
    expect(judgeNewBuild('y', 5, d)).toMatchObject({ result: 'pass', fact: { yearOnly: true } });
    expect(judgeNewBuild('n', 5, d).result).toBe('unknown');
    expect(judgeNewBuild('missing', 5, d).result).toBe('unknown');
    expect(judgeNewBuild('y', 5, null).result).toBe('unknown');
  });
  it('2월 29일 + n년(평년) = 2월 28일', () => expect(addYearsIso('2020-02-29', 5)).toBe('2025-02-28'));
  it('문장: "사용승인 2022.03 — 5년 이내"', () => {
    const d = B({ x: { approvedDate: '2022-03-15', approvedYear: 2022 } });
    expect(prefJudgeText('new_5y', judgeNewBuild('x', 5, d))).toBe('사용승인 2022.03 — 5년 이내');
  });
});

describe('P47 대단지', () => {
  const h = (m: Record<string, number | null>) => ({ title: '단지 정보', asOf: null, byId: new Map(Object.entries(m)) });
  it('1,000세대 = 맞음, 999 = 안 맞음, 없음 = 판정 못함', () => {
    const d = h({ a: 1000, b: 999, c: null });
    expect(judgeLargeComplex('a', d).result).toBe('pass');
    expect(judgeLargeComplex('b', d).result).toBe('fail');
    expect(judgeLargeComplex('c', d).result).toBe('unknown');
    expect(judgeLargeComplex('d', d).result).toBe('unknown');
    expect(prefJudgeText('large_complex', judgeLargeComplex('a', h({ a: 1240 })))).toBe('1,240세대 — 1,000세대 이상');
  });
});

describe('P47 D124 신호등 반영(교육 판정과 같은 규칙)', () => {
  const x = (prefs: ClassifyInput['prefs']): ClassifyInput => ({
    complexId: 'x',
    assetType: 'apartment',
    usage: 'live',
    bands: [{ band: '30', exists: true, estimate: { low: 100000, mid: 110000, high: 120000, grade: 'A' } }],
    priceBasis: 'maxPrice',
    priceLimitMan: 130000,
    budgetKnown: true,
    limitRules: [],
    prefs,
    regulation: null,
    estimateAsOf: '2026-10',
  });
  const p = (level: 'must' | 'nice', verdict: 'pass' | 'fail' | 'unknown') => [{ id: 'station_near', label: '역 가까움', level, verdict, fact: 'f' }];
  it("'꼭' fail → 빨강, '꼭' 자료 없음 → 노랑, '있으면 좋음' fail → 노랑, '있으면 좋음' 자료 없음 → 영향 없음", () => {
    expect(classifyComplex(x(p('must', 'fail'))).value.status).toBe('red');
    expect(classifyComplex(x(p('must', 'unknown'))).value.status).toBe('yellow');
    expect(classifyComplex(x(p('nice', 'fail'))).value.status).toBe('yellow');
    expect(classifyComplex(x(p('nice', 'unknown'))).value.status).toBe('green');
    expect(classifyComplex(x(p('must', 'pass'))).value.status).toBe('green');
  });
});

describe('P47 실제 자료로 판정(classifyAll)', () => {
  const NOW = '2026-11-24T00:00:00.000Z';
  const withPrefs = (ids: string[], extra: Partial<AnalysisSections['preferences']> = {}) => {
    const s = PRESETS.find((p) => p.id === 'baseline')!.build().sections;
    return { ...s, conditions: { ...s.conditions, preferences: ids }, preferences: { ...s.preferences, ...extra } } as AnalysisSections;
  };
  it('네 항목은 판정되고(아직 판정하지 않아요 없음), GTX는 그대로 "아직 판정하지 않아요"', () => {
    const s = withPrefs(['station_near', 'new_5y', 'semi_new_10y', 'large_complex', 'gtx']);
    const all = classifyAll(profileFromSections(s, { now: NOW, batchId: 't' }), countDataOf(s)).value;
    const items = Object.values(all.byId).flatMap((r) => r.items.filter((i) => i.key.startsWith('pref.')));
    for (const id of ['station_near', 'new_5y', 'semi_new_10y', 'large_complex']) {
      const its = items.filter((i) => i.key === `pref.${id}`);
      expect(its.length, id).toBeGreaterThan(0);
      expect(its.some((i) => i.fact.includes('아직 판정하지 않아요')), id).toBe(false);
      expect(its.some((i) => i.verdict === 'pass'), id).toBe(true);
      expect(its.some((i) => i.verdict === 'fail'), id).toBe(true);
      expect(its.every((i) => !!i.source), id).toBe(true);
    }
    expect(items.filter((i) => i.key === 'pref.gtx').every((i) => i.verdict === 'unknown' && i.fact.includes('아직 판정하지 않아요'))).toBe(true);
  });
  it('역 기준을 넓히면(1,000m) 맞는 단지가 늘기만 한다', () => {
    const count = (m: number) => {
      const s = withPrefs(['station_near'], { stationM: m });
      const all = classifyAll(profileFromSections(s, { now: NOW, batchId: 't' }), countDataOf(s)).value;
      return Object.values(all.byId).filter((r) => r.items.some((i) => i.key === 'pref.station_near' && i.verdict === 'pass')).length;
    };
    const c300 = count(300);
    const c500 = count(500);
    const c1000 = count(1000);
    expect(c300).toBeLessThanOrEqual(c500);
    expect(c500).toBeLessThanOrEqual(c1000);
    expect(c300).toBeLessThan(c1000);
  });
});
