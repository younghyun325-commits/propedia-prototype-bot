/**
 * P56 3-3 "내 AI에게 물어보기" 복사 글 답 줄(D195): 답한 것만 · 연·월은 "지금 집 산 시점: 입력함" · 목적 줄이 있을 때만 · 돈 값 없음.
 */
import { describe, expect, it } from 'vitest';
import { ANSWERS_LEAD, askAiText } from '../src/domain/askAi';
import { answerCopyParts, answerFactsOf } from '../src/domain/purposeAnswers';

const base = { name: '은마', dong: '대치동', id: 'kapt:A13583507', conditions: '매수 후 전세 놓기', facts: [] };

describe('P56 복사 글 답 줄', () => {
  it('원정 투자자 답 두 개 → "내 답: 집 1채, 직접 살 계획 없음"', () => {
    const t = askAiText({ ...base, purpose: 'remote_investor', answers: answerFactsOf({ ri_home_count: '1', ri_live_plan: 'none' }) });
    expect(t).toContain(`${ANSWERS_LEAD}집 1채, 직접 살 계획 없음`);
  });
  it('지금 집 산 연·월은 "입력함"으로만, 연·월 숫자는 글에 없음', () => {
    const t = askAiText({ ...base, purpose: 'move_up', answers: answerFactsOf({ mu_bought_when: { year: 2019, month: 7 }, mu_sell_plan: 'has' }) });
    expect(t).toContain('지금 집 산 시점: 입력함');
    expect(t).toContain('지금 집 팔 계획 있음');
    expect(t).not.toContain('2019');
    expect(t).not.toMatch(/7월/);
  });
  it('답하지 않은 질문은 없음, 답이 없거나 목적이 없으면 줄 없음', () => {
    expect(answerCopyParts({ fh_first_purchase: 'yes' })).toEqual(['생애 첫 집 구매 예']);
    expect(askAiText({ ...base, purpose: 'first_home', answers: {} })).not.toContain(ANSWERS_LEAD);
    expect(askAiText({ ...base, purpose: null, answers: { ri_home_count: '1' } })).not.toContain(ANSWERS_LEAD);
  });
  it('돈 값 없음(답 줄은 범주만)', () => {
    const t = askAiText({
      ...base,
      purpose: 'remote_investor',
      answers: answerFactsOf({ ri_home_count: '3plus', ri_live_plan: 'unsure' }),
      facts: [{ text: '내 돈 12억', money: true }],
    });
    expect(t).toContain('집 3채 이상, 직접 살 계획 아직 모름');
    expect(t).not.toMatch(/억|만 원/);
  });
});
