/**
 * P56 3-1·3-2 my_case_variants(D196): 표 문장 그대로 · 조건이 맞는 첫 항목 · 없으면 기본 문장 · variantApplied 표시 · 숫자·금지어 없음 · 모두 확인 전.
 */
import { describe, expect, it } from 'vitest';
import { readData } from './helpers/p31Data';
import type { PersonaRulesFile } from '../src/data/personaRules';
import { orderedRules, type ApplicableRule } from '../src/domain/purposeView';
import { pickVariant } from '../src/domain/purposeAnswers';
import { numbersOutsideHouseCount } from '../scripts/personaRules/check';
import { forbiddenInPurpose } from '../src/lib/wording';

const file = readData<PersonaRulesFile>('persona-rules.json');
const rule = (id: string) => file.rules.find((r) => r.id === id)!;

/** 지시 3-2 표 그대로(규칙 · 목적 · 조건 · 문장) */
const TABLE: [string, string, Record<string, string>, string][] = [
  ['reg_land_permit', 'remote_investor', { ri_live_plan: 'has' }, '직접 살 계획이면 구청 허가를 받아 살 수 있어요. 허가를 받으면 정해진 기간 동안 직접 살아야 하고, 이미 집이 있으면 처분 조건이 붙어요.'],
  ['reg_land_permit', 'remote_investor', { ri_live_plan: 'none' }, '직접 살지 않으면 허가를 받기 어려워요. 경매처럼 허가가 필요 없는 예외가 있지만 조건이 있어요.'],
  ['reg_land_permit', 'move_up', { mu_sell_plan: 'none' }, '기존 집을 처분하지 않으면 허가를 받기 어려울 수 있어요. 처분 조건을 원문에서 확인하세요.'],
  ['tax_acquisition_count', 'remote_investor', { ri_home_count: '0' }, '지금 집이 없으면, 집이 없는 상태에서 사는 경우의 취득세가 적용돼요.'],
  ['tax_acquisition_count', 'remote_investor', { ri_home_count: '1' }, '집이 한 채 있으면, 새로 사는 집이 두 번째 집이 되어 취득세가 무거워질 수 있어요.'],
  ['tax_acquisition_count', 'remote_investor', { ri_home_count: '2' }, '이미 여러 채가 있으면 취득세가 더 무거워질 수 있어요. 주거용 오피스텔·입주권도 집 수에 들어갈 수 있어요.'],
  ['tax_acquisition_count', 'remote_investor', { ri_home_count: '3plus' }, '이미 여러 채가 있으면 취득세가 더 무거워질 수 있어요. 주거용 오피스텔·입주권도 집 수에 들어갈 수 있어요.'],
  ['tax_acquisition_count', 'move_up', { mu_sell_plan: 'has', mu_bought_when: 'entered' }, '잠시 두 채가 되는 동안, 정해진 기한 안에 이전 집을 팔면 일반 세율이 적용돼요. 기한은 산 시점과 새 집을 사는 시점으로 계산돼요.'],
  ['tax_acquisition_count', 'move_up', { mu_sell_plan: 'none' }, '두 채를 계속 가지면 취득세가 무거워질 수 있어요.'],
  ['tax_acquisition_count', 'first_home', { fh_household_no_home: 'no' }, '함께 사는 가족에게 집이 있으면, 집 수를 세대 기준으로 세기 때문에 취득세가 달라질 수 있어요.'],
  ['loan_limit', 'first_home', { fh_first_purchase: 'yes' }, "생애 처음 집을 사는 경우 대출 조건이 따로 있을 수 있어요. '대출 더해 보기'에서 볼 수 있어요."],
  ['loan_limit', 'move_up', { mu_sell_plan: 'none' }, '지금 집을 팔지 않으면 대출 조건이 더 엄격할 수 있어요.'],
];

const applicable = new Map<string, ApplicableRule>(['reg_land_permit', 'loan_limit', 'tax_acquisition_count'].map((id) => [id, { line: null, note: null }]));

describe('P56 답에 따른 문장', () => {
  it('표 12줄(문장 11개) 그대로 · 조건이 맞으면 그 문장', () => {
    for (const [id, p, ans, text] of TABLE) expect(pickVariant(rule(id).my_case_variants?.[p], ans)?.text, `${id} ${p} ${JSON.stringify(ans)}`).toBe(text);
    const n = file.rules.reduce((s, r) => s + Object.values(r.my_case_variants ?? {}).reduce((a, l) => a + l.length, 0), 0);
    expect(n).toBe(11);
  });
  it('조건이 안 맞거나 답이 없으면 기본 my_case(표시 없음)', () => {
    const items = orderedRules('remote_investor', applicable, file, (x) => x, { ri_live_plan: 'unsure' });
    const lp = items.find((i) => i.id === 'reg_land_permit')!;
    expect(lp.myCase).toBe(rule('reg_land_permit').my_case.remote_investor);
    expect(lp.variantApplied).toBe(false);
    const none = orderedRules('remote_investor', applicable, file, (x) => x);
    expect(none.every((i) => !i.variantApplied)).toBe(true);
  });
  it('맞는 항목이 있으면 그 문장 + variantApplied, 다른 목적의 답은 쓰지 않음', () => {
    const items = orderedRules('remote_investor', applicable, file, (x) => x, { ri_home_count: '1', ri_live_plan: 'none' });
    expect(items.find((i) => i.id === 'tax_acquisition_count')).toMatchObject({ variantApplied: true, myCase: TABLE[4]![3] });
    expect(items.find((i) => i.id === 'reg_land_permit')).toMatchObject({ variantApplied: true, myCase: TABLE[1]![3] });
    // 갈아타기 답(지금 집 팔 계획 없음)을 원정 투자자 목적에 넣어도 바뀌지 않음
    const other = orderedRules('remote_investor', applicable, file, (x) => x, { mu_sell_plan: 'none' });
    expect(other.every((i) => !i.variantApplied)).toBe(true);
    // 갈아타기 '팔 계획 있음'만이면(산 시점 없음) 기본 문장
    const mu = orderedRules('move_up', applicable, file, (x) => x, { mu_sell_plan: 'has' });
    expect(mu.find((i) => i.id === 'tax_acquisition_count')!.variantApplied).toBe(false);
  });
  it('목적 unset이면 문장·표시 없음', () => {
    const items = orderedRules('unset', applicable, file, (x) => x, { ri_home_count: '1' });
    expect(items.every((i) => i.myCase === null && !i.variantApplied)).toBe(true);
  });
  it('문장에 숫자·금지어 없음(집 세는 말 제외), "3채 이상"은 문장에 없음, 모두 확인(P63-2d 일괄 승인)', () => {
    for (const [, , , text] of TABLE) {
      expect(numbersOutsideHouseCount(text)).toEqual([]);
      expect(forbiddenInPurpose(text)).toEqual([]);
      expect(text).not.toContain('3채 이상');
    }
    for (const id of ['reg_land_permit', 'tax_acquisition_count', 'loan_limit']) expect(rule(id).verified).toBe(true);
  });
});
