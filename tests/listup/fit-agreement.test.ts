/**
 * A04 F 강남구 전체 단지에서 새 엔진의 규제 판정·역 가까움·대단지·새 아파트 판정 = 기존 /pro 판정(fit.ts가 쓰는 같은 함수·같은 원자료).
 * 기존 쪽은 원자료 파일(complexes.json·complex-station.json·complex-buildings.json)을 /pro와 같은 방법(domain/countData)으로 읽는다.
 * 다르면 단지 목록을 출력하고 실패.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadListupData } from '../../scripts/listup/loadData';
import { buildContext } from '../../src/engine/listup/context';
import { pricePlan } from '../../src/engine/listup/hardFilter';
import { softJudge } from '../../src/engine/listup/softJudge';
import { regulationOfFor } from '../../src/domain/countData';
import { emptySections } from '../../src/store/sections';
import { judgeLargeComplex, judgeNewBuild, judgeStation, PREF_JUDGE_PARAMS } from '../../src/engine/preferenceJudge';
import type { ComplexStationFile } from '../../src/data/station';
import type { ComplexBuildingsFile } from '../../src/data/buildings';
import { ROOT, TODAY } from './helpers';

const read = <T>(...p: string[]) => JSON.parse(fs.readFileSync(path.join(ROOT, ...p), 'utf8')) as T;
const data = loadListupData(ROOT);
const live = data.master.complexes.filter((r) => !r.retired);
const complexes = read<{ complexes: { complex_id: string; pnu?: string | null; households?: number | null }[] }>('public/data/gangnam/complexes.json').complexes;
const stationFile = read<ComplexStationFile>('public/data/gangnam/complex-station.json');
const bld = read<ComplexBuildingsFile>('public/data/gangnam/complex-buildings.json');

const toState = (r: 'pass' | 'fail' | 'unknown') => (r === 'pass' ? 'met' : r === 'fail' ? 'unmet' : 'unknown');

describe('A04 fit-agreement(강남구 전체)', () => {
  const ctxLive = buildContext({ fields: {}, money: null }, data, { today: TODAY, enable: ['outside_land_permit'] });
  const ctxRent = buildContext({ fields: { use: { value: 'rent', source: 'user', confirmed: true, at: TODAY } }, money: null }, data, { today: TODAY });
  const aptPnu = new Set(complexes.filter((c) => c.pnu).map((c) => c.complex_id));
  const sect = (use: 'live' | 'jeonse') => ({ ...emptySections(), listing: { assetTypes: ['apartment' as const], use } });
  const oldLive = regulationOfFor({ sections: sect('live'), regulations: data.regulations, aptPnu, today: TODAY })!;
  const oldRent = regulationOfFor({ sections: sect('jeonse'), regulations: data.regulations, aptPnu, today: TODAY })!;
  const hh = new Map(complexes.map((c) => [c.complex_id, c.households ?? null]));
  const bmap = { asOf: bld.as_of, title: 'b', byId: new Map(bld.complexes.map((c) => [c.complexId, { approvedDate: c.approvedDate, approvedYear: c.approvedYear }])) };

  it(`단지 ${live.length}곳 — 판정이 갈린 단지 0`, () => {
    const bad: string[] = [];
    for (const cx of live) {
      const at = cx.type === 'apt' ? 'apartment' : 'officetel';
      const conds = softJudge(cx, ctxLive, pricePlan(cx, ctxLive)).conds;
      const st = (id: string) => conds.find((c) => c.id === id)?.state;
      // 규제(토지거래허가 상태 + 임대일 때 막힘)
      if (ctxLive.regulationOf!(cx.cx_id, at)?.landPermit !== oldLive(cx.cx_id, at)?.landPermit) bad.push(`${cx.cx_id} 토지거래허가 상태`);
      if (ctxRent.regulationRental!(cx.cx_id, at)?.severity !== oldRent(cx.cx_id, at)?.severity) bad.push(`${cx.cx_id} 임대 규제`);
      // DS5-4(D490): 위치 점을 새로 채운 단지(center 출처 area_center)는 새 흐름만 역 가까움을 판정한다(/pro 자료 complex-station.json은 그대로 — 모름)
      if (cx.center?.source === 'area_center') {
        if (judgeStation(cx.cx_id, 500, stationFile).result !== 'unknown') bad.push(`${cx.cx_id} 채운 점인데 /pro 역 자료가 있음`);
      } else if (st('station_near') !== toState(judgeStation(cx.cx_id, 500, stationFile).result)) bad.push(`${cx.cx_id} 역 가까움`);
      if (st('large_complex') !== toState(judgeLargeComplex(cx.cx_id, { title: 'h', asOf: null, byId: hh }).result)) bad.push(`${cx.cx_id} 대단지`);
      if (st('newish') !== toState(judgeNewBuild(cx.cx_id, PREF_JUDGE_PARAMS.semi_new_10y, bmap).result)) bad.push(`${cx.cx_id} 새 아파트`);
    }
    if (bad.length) console.log(bad.join('\n'));
    expect(bad).toEqual([]);
  });

  it('리스트업 기준값 = 기존 칩 값(역 500m · 대단지 1,000세대 · 준신축 10년)', () => {
    const t = (id: string) => data.conditions.conditions.find((c) => c.id === id)!.threshold;
    expect(t('station_near')).toBe(500);
    expect(t('large_complex')).toBe(PREF_JUDGE_PARAMS.large_complex);
    expect(t('newish')).toBe(PREF_JUDGE_PARAMS.semi_new_10y);
  });
});
