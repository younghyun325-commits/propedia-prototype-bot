/**
 * P56 3-2 check:persona-rules variants 검사: 형식 · 조건 키·값(D194 표) · 그 목적의 질문 · 같은 규칙·목적 안 겹침 · 숫자(집 세는 말 허용 목록) · H-57 문장 수.
 */
import { describe, expect, it } from 'vitest';
import { PERSONA_RULE_IDS } from '../src/domain/purposeView';
import { HOUSE_COUNT_WORDS, checkPersonaRules, checkVariants, needsReview, numbersOutsideHouseCount, reviewSentenceCount } from '../scripts/personaRules/check';
import { readPersonaRules } from '../scripts/check-persona-rules';

const raw = readPersonaRules() as { rules: { id: string; my_case_variants?: unknown }[] };
const v = (when: Record<string, string | string[]>, text = '조건에 맞는 문장이에요.') => ({ when, text });

describe('P56 variants 검사', () => {
  it('지금 YAML은 통과, P63-2d 일괄 승인 뒤 확인 대상(확인 전) 문장 0 — 확인 전으로 되돌리면 기본 24 + 답 조건 11', () => {
    expect(checkPersonaRules(raw, PERSONA_RULE_IDS)).toEqual([]);
    expect(reviewSentenceCount(raw)).toEqual({ myCase: 0, variants: 0 });
    expect(needsReview(raw)).toEqual([]);
    const draft = structuredClone(raw) as { rules: { verified?: boolean; checked_on?: string | null }[] };
    for (const r of draft.rules) Object.assign(r, { verified: false, checked_on: null });
    expect(reviewSentenceCount(draft)).toEqual({ myCase: 24, variants: 11 });
    expect(needsReview(draft)).toEqual(expect.arrayContaining(['reg_land_permit', 'loan_limit', 'tax_acquisition_count']));
  });
  it('모르는 질문 키·답 값·다른 목적의 질문·목적 키는 문제', () => {
    expect(checkVariants('r', { remote_investor: [v({ ri_cars: 'has' })] }).join()).toContain('질문 목록');
    expect(checkVariants('r', { remote_investor: [v({ ri_live_plan: 'maybe' })] }).join()).toContain('답 목록');
    expect(checkVariants('r', { remote_investor: [v({ mu_sell_plan: 'has' })] }).join()).toContain('목적의 질문이 아니에요');
    expect(checkVariants('r', { investor: [v({ ri_live_plan: 'has' })] }).join()).toContain('목적 3종');
    expect(checkVariants('r', { move_up: [v({ mu_bought_when: '2020-03' })] }).join()).toContain('답 목록');
  });
  it('같은 규칙·목적 안 조건이 겹치면 문제(값이 다르거나 키가 다르게 갈리면 통과)', () => {
    expect(checkVariants('r', { remote_investor: [v({ ri_home_count: ['1', '2'] }), v({ ri_home_count: '2' })] }).join()).toContain('겹쳐요');
    expect(checkVariants('r', { move_up: [v({ mu_sell_plan: 'has' }), v({ mu_sell_plan: 'has', mu_bought_when: 'entered' })] }).join()).toContain('겹쳐요');
    expect(checkVariants('r', { remote_investor: [v({ ri_home_count: '0' }), v({ ri_home_count: '1' })] })).toEqual([]);
    expect(checkVariants('r', { move_up: [v({ mu_sell_plan: 'has', mu_bought_when: 'entered' }), v({ mu_sell_plan: 'none' })] })).toEqual([]);
  });
  it('숫자는 문제, 집 세는 말은 허용, "3채 이상"은 문장에 쓰면 문제', () => {
    expect([...HOUSE_COUNT_WORDS]).toEqual(['한 채', '두 채', '여러 채', '3채 이상']);
    expect(numbersOutsideHouseCount('집이 한 채·두 채·여러 채')).toEqual([]);
    expect(checkVariants('r', { remote_investor: [v({ ri_home_count: '1' }, '취득세가 3년 동안 달라요.')] }).join()).toContain('숫자');
    expect(checkVariants('r', { remote_investor: [v({ ri_home_count: '3plus' }, '집이 3채 이상이면 달라요.')] }).join()).toContain('선택지에만');
    expect(checkVariants('r', { remote_investor: [v({ ri_home_count: '1' }, '이 단지를 추천해요.')] }).join()).toContain('쓰면 안 되는 말');
  });
  it('조건이 비면 문제', () => {
    expect(checkVariants('r', { remote_investor: [v({})] }).join()).toContain('조건이 비었어요');
  });
});
