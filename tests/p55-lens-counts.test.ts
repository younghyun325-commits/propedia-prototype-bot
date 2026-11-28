/**
 * P55 3-1 칩 "N곳" = 다른 조건 없이 그 유형에 해당하는 단지 수(0-C 4 — 실제 자료로 셈). 숫자로 칩을 정렬하지 않는다(D186 순서 그대로).
 * P55_PRINT=1이면 칩마다 맞음·안 맞음·판단 못 함 수를 출력(보고서용).
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { readLocalData } from '../scripts/mcp/appCount';
import type { LinkCountData } from '../src/domain/linkCount';
import { PURPOSE_LENS_GROUPS, lensComplexesOf, lensCountsOf, typeLensDataOf } from '../src/domain/typeLensData';
import { TYPE_LENS_IDS } from '../src/engine/typeLens';
import { complexCounts } from './helpers/dataCounts';

let data: LinkCountData;
beforeAll(async () => {
  data = await readLocalData(process.cwd(), '2026-11-26');
}, 60_000);

const countsNow = () =>
  lensCountsOf(
    lensComplexesOf({ complexes: data.files.complexes, officetels: data.files.officetel?.complexes ?? null, regulations: data.files.regulations ?? null, today: data.today }),
    typeLensDataOf(data.points, data.future),
  );

describe('P55 유형 칩 개수', () => {
  it('합 = 전체 단지(아파트 713 + 오피스텔 218), 칩마다 맞음·안 맞음·판단 못 함', () => {
    const c = countsNow();
    // P63-1 §8-6: 단지 수는 자료에서
    const K = complexCounts();
    for (const id of TYPE_LENS_IDS) expect(c[id].pass + c[id].fail + c[id].unknown).toBe(K.total);
    // 오피스텔 칩 = 오피스텔 수, 판단 못 함 없음
    expect(c.officetel_only).toEqual({ pass: K.officetel, fail: K.apartment, unknown: 0 });
    // 토지거래허가: 아파트는 대표 PNU가 있으면 적용(안 맞음), 오피스텔은 대상 아님(맞음), PNU 없는 아파트는 판단 못 함
    const noPnu = data.files.complexes.complexes.filter((x) => !x.pnu).length;
    expect(c.outside_land_permit).toEqual({ pass: K.officetel, fail: K.apartment - noPnu, unknown: noPnu });
    // 정비사업: 대표점 없는 단지는 판단 못 함, 구역 안 단지가 1곳 이상
    const noPoint = K.total - Object.keys(data.points!.points).filter((id) => data.points!.points[id]).length;
    expect(c.in_redevelopment.unknown).toBe(noPoint);
    expect(c.in_redevelopment.pass).toBeGreaterThan(0);
    if (process.env.P55_PRINT) console.log(`[P55 lens counts] ${JSON.stringify(c)} · PNU 없는 아파트 ${noPnu} · 대표점 없는 단지 ${noPoint}`);
  });
  it('칩 순서는 D186 표 그대로(개수로 정렬하지 않음)', () => {
    expect(PURPOSE_LENS_GROUPS).toEqual({
      remote_investor: ['outside_land_permit', 'in_redevelopment', 'officetel_only'],
      move_up: ['in_redevelopment'],
      first_home: [],
      unset: [],
    });
    const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'components', 'conditions', 'TypeLensSection.tsx'), 'utf8');
    expect(src).not.toMatch(/\.sort\(/);
  });
});
