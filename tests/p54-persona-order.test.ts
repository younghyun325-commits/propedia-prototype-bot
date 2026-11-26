/**
 * P54 D181 목적별 순서(2-2 표): persona-rules.json order가 표와 같음(가격 = price, 평형 = band — 실제 ID 대응), 선호 조건 9개는 10~18(지금 순서),
 * 해당하지 않는 규칙은 건너뜀, 빠진 ID는 뒤 순서가 당겨짐(정렬이라 번호 빈칸이 없음).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { applicableRules, orderedRules, SPLIT_RULE_IDS } from '../src/domain/purposeView';
import { PROS_CONS_RULE_IDS, type ProsCons } from '../src/domain/prosConsRules';
import { PersonaRulesFileSchema, type PersonaRulesFile } from '../src/data/personaRules';

const file = PersonaRulesFileSchema.parse(JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'public', 'data', 'persona-rules.json'), 'utf8')));
const PREFS = PROS_CONS_RULE_IDS.filter((id) => id.startsWith('pref.'));

/** 지시 2-2 표(price·size → 실제 ID price·band) */
const TABLE = {
  first_home: ['price', 'loan_limit', 'reg_land_permit', 'reg_redevelopment', 'band', 'reg_adjusted_area', 'reg_speculation_area', 'tax_acquisition_count', 'reg_member_transfer'],
  move_up: ['tax_acquisition_count', 'reg_land_permit', 'loan_limit', 'price', 'reg_redevelopment', 'reg_adjusted_area', 'reg_speculation_area', 'reg_member_transfer', 'band'],
  remote_investor: ['reg_land_permit', 'tax_acquisition_count', 'reg_member_transfer', 'reg_redevelopment', 'reg_speculation_area', 'reg_adjusted_area', 'price', 'loan_limit', 'band'],
} as const;

const line = (key: string) => ({ key, text: key, source: 's', asOf: null });
const all = (): ProsCons => ({ good: [line('price'), line('band'), ...PREFS.map(line)], short: [], rules: [line('regulation')], undetermined: [], noBudget: false });
const FULL = { areaRegs: { adjusted: true, speculation: true }, redevelopment: { name: '사업', stage: null } };

describe('P54 목적별 순서', () => {
  it('order 값이 표와 같다(1~9 + 선호 조건 10~18), regulation은 순서 없음', () => {
    for (const [p, ids] of Object.entries(TABLE)) {
      ids.forEach((id, i) => expect(file.rules.find((r) => r.id === id)!.order[p]).toBe(i + 1));
      // P56 D192: 동 단위 고시가 10번(규제 맨 뒤·선호 조건 앞)이라 선호 조건은 11부터
      PREFS.forEach((id, i) => expect(file.rules.find((r) => r.id === id)!.order[p]).toBe(11 + i));
      expect(file.rules.find((r) => r.id === 'reg_dong_notice')!.order[p]).toBe(10);
    }
    expect(file.rules.find((r) => r.id === 'regulation')!.order).toEqual({});
    // P55: 유형 칩 3개가 선호 조건 뒤에 더해져 12개(19~21)
    expect(PREFS).toHaveLength(12);
  });
  it('모두 해당하면 표 순서 그대로 + 선호 9개', () => {
    for (const [p, ids] of Object.entries(TABLE)) {
      const got = orderedRules(p as keyof typeof TABLE, applicableRules(all(), FULL), file, (x) => x).map((i) => i.id);
      // 동 단위 고시는 자료가 없는 이 시험 묶음(FULL)에서는 해당하지 않음
      expect(got).toEqual([...ids, ...PREFS]);
    }
  });
  it('해당하지 않는 규칙은 건너뛴다(정비사업·조합원·선호 없음)', () => {
    const pc: ProsCons = { good: [line('price')], short: [], rules: [line('regulation')], undetermined: [], noBudget: false };
    const got = orderedRules('remote_investor', applicableRules(pc, { areaRegs: { adjusted: true, speculation: true }, redevelopment: null }), file, (x) => x).map((i) => i.id);
    expect(got).toEqual(['reg_land_permit', 'tax_acquisition_count', 'reg_speculation_area', 'reg_adjusted_area', 'price', 'loan_limit']);
  });
  it('파일에서 빠진 ID는 보이지 않고 뒤 순서가 당겨진다', () => {
    const cut: PersonaRulesFile = { ...file, rules: file.rules.filter((r) => r.id !== 'tax_acquisition_count') };
    const got = orderedRules('move_up', applicableRules(all(), FULL), cut, (x) => x).map((i) => i.id);
    expect(got.slice(0, 3)).toEqual(['reg_land_permit', 'loan_limit', 'price']);
    expect(got).not.toContain('tax_acquisition_count');
  });
  it('새 규칙 7개는 세 목적 모두 순서가 있다', () => {
    for (const id of SPLIT_RULE_IDS) expect(Object.keys(file.rules.find((r) => r.id === id)!.order).sort()).toEqual(['first_home', 'move_up', 'remote_investor']);
  });
});
