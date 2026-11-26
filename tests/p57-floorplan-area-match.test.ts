/**
 * P57 2-2 평면도 전용면적 ↔ 평형 줄 ±0.5㎡ 맞춤: 안이면 그 평형 줄 값, 밖이면 실패 + 가장 가까운 값을 오류 문장에. 실제 평형 줄(complex-areas.json)도 확인.
 */
import { describe, expect, it } from 'vitest';
import { AREA_MATCH_M2, matchArea } from '../src/domain/media';
import { checkFloorplans } from '../scripts/media/floorplans';
import { areasLookup } from '../scripts/media/io';

const row = (m2: number) => ({
  complex_id: 'kapt:A13583507',
  exclusive_m2: m2,
  source_org: '기관',
  source_title: '제목',
  source_date: null,
  source_url: 'https://www.applyhome.co.kr/x',
  rights: 'link_only',
  image: null,
  sha256: null,
  permission: null,
  added_by: 'younghyun',
  confirmed: true,
  added_on: '2026-11-27',
});

describe('P57 전용면적 맞춤', () => {
  it('±0.5㎡ 안(경계 포함)이면 그 값, 밖이면 null + 가장 가까운 값', () => {
    expect(AREA_MATCH_M2).toBe(0.5);
    expect(matchArea(84.5, [76.79, 84.43])).toEqual({ match: 84.43, nearest: 84.43 });
    expect(matchArea(84.93, [84.43])).toEqual({ match: 84.43, nearest: 84.43 });
    expect(matchArea(85.0, [76.79, 84.43])).toEqual({ match: null, nearest: 84.43 });
    expect(matchArea(80, [])).toEqual({ match: null, nearest: null });
  });
  it('은마 실제 평형 줄(76.79·84.43): 84.5는 통과, 85는 실패하고 오류 문장에 가장 가까운 값', () => {
    const areasOf = areasLookup();
    expect(areasOf('kapt:A13583507')).toEqual([76.79, 84.43]);
    expect(checkFloorplans({ raw: { version: 1, floorplans: [row(84.5)] }, areasOf, imageFiles: [] }).errors).toEqual([]);
    const bad = checkFloorplans({ raw: { version: 1, floorplans: [row(85)] }, areasOf, imageFiles: [] }).errors.join('\n');
    expect(bad).toContain('±0.5㎡');
    expect(bad).toContain('가장 가까운 값 84.43㎡');
  });
});
