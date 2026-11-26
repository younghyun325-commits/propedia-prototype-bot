/**
 * P47 A-2 선호 조건: judgeable: true 항목은 모두 판정 함수가 있다(교육 판정 또는 preferenceJudge), 옛 역 id 두 개 없음, 기준 칩 = station.ts.
 */
import { describe, expect, it } from 'vitest';
import { PREFERENCES } from '../src/config/preferences';
import { isEduKey } from '../src/config/education';
import { PREF_JUDGE_IDS, isPrefJudgeId } from '../src/engine/preferenceJudge';
import { isTypeLensId } from '../src/engine/typeLens';
import { STATION_CHIPS, STATION_DEFAULT_M, normalizeStationM } from '../src/config/station';
import { CONDITION_DEFS } from '../src/domain/conditionForm';

describe('P47 선호 조건 판정 함수', () => {
  it('judgeable: true인 항목은 모두 판정 함수가 있다', () => {
    // P55: 유형 칩 3개는 engine/typeLens.ts 판정
    for (const p of PREFERENCES.filter((x) => x.judgeable)) expect(isEduKey(p.id) || isPrefJudgeId(p.id) || isTypeLensId(p.id), p.id).toBe(true);
  });
  it('판정 함수가 있는 항목은 모두 judgeable: true', () => {
    for (const id of PREF_JUDGE_IDS) expect(PREFERENCES.find((p) => p.id === id)?.judgeable, id).toBe(true);
  });
  it('옛 역 id 두 개는 설정·조건 항목에 없다, 역 가까움 하나', () => {
    const ids = PREFERENCES.map((p) => p.id);
    expect(ids).not.toContain('station_5min');
    expect(ids).not.toContain('station_10min');
    expect(ids).toContain('station_near');
    const keys = CONDITION_DEFS.map((d) => d.key);
    expect(keys).toContain('pref.station_near');
    expect(keys.some((k) => /station_(5|10)min/.test(k))).toBe(false);
    expect(PREFERENCES.find((p) => p.id === 'station_near')?.label).toBe('역 가까움');
  });
  it('기준 칩 300·500·700·1,000m, 기본 500m(칩에 없는 값은 기본값)', () => {
    expect(STATION_CHIPS).toEqual([300, 500, 700, 1000]);
    expect(STATION_DEFAULT_M).toBe(500);
    expect(normalizeStationM(700)).toBe(700);
    expect(normalizeStationM(600)).toBe(500);
    expect(normalizeStationM(undefined)).toBe(500);
  });
});
