/** A04 C 조건 정의: yaml = 앱 JSON, 조건 10개, 기존 칩 값과 같은 기준, 기본 꺼짐 2개, 관리비 기준 미정 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { conditionsJsonText, CONDITIONS_JSON, CONDITIONS_YAML, parseConditions } from '../../scripts/listup/build-conditions';
import { LISTUP_COND_IDS } from '../../src/engine/listup/types';
import { STATION_DEFAULT_M } from '../../src/config/station';
import { eduItem } from '../../src/config/education';
import { PREF_JUDGE_PARAMS } from '../../src/engine/preferenceJudge';
import { evalCx, profileOf, row } from './helpers';
import { ROOT } from './helpers';

describe('A04 listup-conditions.yaml', () => {
  const parsed = parseConditions(fs.readFileSync(CONDITIONS_YAML(ROOT), 'utf8'));
  it('형식 문제 없음, 앱 JSON이 yaml과 같다(npm run build:listup-conditions)', () => {
    expect(parsed.problems).toEqual([]);
    expect(fs.readFileSync(CONDITIONS_JSON(ROOT), 'utf8')).toBe(conditionsJsonText(parsed.file!));
  });
  it('조건 10개, 칸이 모두 있음', () => {
    expect(parsed.file!.conditions.map((c) => c.id)).toEqual([...LISTUP_COND_IDS]);
    for (const c of parsed.file!.conditions) for (const k of ['id', 'label', 'fact', 'test', 'threshold', 'unit', 'source_chip', 'note']) expect(c).toHaveProperty(k);
  });
  it('기존 칩과 같은 뜻인 조건은 기존 값(C-1)', () => {
    const t = (id: string) => parsed.file!.conditions.find((c) => c.id === id)!;
    expect(t('station_near').threshold).toBe(STATION_DEFAULT_M);
    expect(t('large_complex').threshold).toBe(PREF_JUDGE_PARAMS.large_complex);
    expect(t('newish').threshold).toBe(PREF_JUDGE_PARAMS.semi_new_10y);
    expect(t('academy').threshold).toBe(eduItem('academy').defaultThreshold);
    expect(t('price_margin').threshold).toBe(0.95);
    expect(t('school_near')).toMatchObject({ threshold: 600, source_chip: null });
  });
  it('기본 꺼짐은 정비사업·토지거래허가구역 밖 두 개, 관리비는 기준 미정', () => {
    expect(parsed.file!.conditions.filter((c) => !c.default_on).map((c) => c.id).sort()).toEqual(['outside_land_permit', 'redevelopment']);
    expect(parsed.file!.conditions.find((c) => c.id === 'fee_level')!.threshold).toBeNull();
  });
  it('모르는 id·빠진 조건은 문제로 잡는다', () => {
    expect(parseConditions('version: 1\nconditions: []\n').problems.length).toBe(LISTUP_COND_IDS.length);
  });
  it('역이 2 km 밖이면 거리 없이 미충족', () => {
    const c = evalCx(row('a', { summary: { station_beyond_2km: true } }), profileOf({})).soft.conds.find((x) => x.id === 'station_near')!;
    expect(c).toMatchObject({ state: 'unmet', value: null, note: 'beyond_2km' });
  });
});

describe('A04 파일 경로', () => {
  it('JSON은 src/data/listup', () => {
    expect(path.relative(ROOT, CONDITIONS_JSON(ROOT)).split(path.sep).join('/')).toBe('src/data/listup/listupConditions.json');
  });
});
