/**
 * P54 5-2 "내 AI에게 물어보기" 복사 글: 목적 줄 바로 아래 "이 목적에서 먼저 볼 규칙: a, b, c"(3개까지), 목적이 없으면(unset) 둘 다 없음, 돈 값 없음, 600자 안.
 * 카드 탭 목적을 따르는 것은 p54-card-tabs(화면)가 본다.
 */
import { describe, expect, it } from 'vitest';
import { ASK_AI_MAX, askAiText } from '../src/domain/askAi';
import { askAiRulesLine } from '../src/lib/purposeViewCopy';

const base = {
  name: '은마',
  dong: '대치동',
  id: 'kapt:A13583507',
  conditions: '매수 후 실거주 · 아파트 · 30평대',
  facts: [{ text: '고른 평형대(30평대) 최근 3년 매매 74건' }, { text: '내 돈으로 볼 수 있는 값 안이에요(추정 12억~13억)', money: true as const }],
  link: 'https://propedia-prototype-mcp.vercel.app/#c=2.xxx',
};
const RULES = ['토지거래허가구역', '집 수에 따른 취득세', '조합원 지위 양도 제한', '정비사업 진행 중'];

describe('P54 복사 글 규칙 줄', () => {
  it('목적 줄 바로 아래 규칙 이름 3개', () => {
    const t = askAiText({ ...base, purpose: 'remote_investor', purposeRules: RULES });
    const lines = t.split('\n');
    const k = lines.indexOf('내 목적: 원정 투자자');
    expect(k).toBeGreaterThan(0);
    expect(lines[k + 1]).toBe(askAiRulesLine(RULES.slice(0, 3)));
    expect(lines[k + 1]).toBe('이 목적에서 먼저 볼 규칙: 토지거래허가구역, 집 수에 따른 취득세, 조합원 지위 양도 제한');
  });
  it('unset·목적 없음이면 목적 줄·규칙 줄 없음, 규칙이 비면 규칙 줄 없음', () => {
    expect(askAiText({ ...base, purpose: 'unset', purposeRules: RULES })).not.toContain('먼저 볼 규칙');
    expect(askAiText({ ...base, purposeRules: RULES })).not.toContain('먼저 볼 규칙');
    expect(askAiText({ ...base, purpose: 'first_home', purposeRules: [] })).not.toContain('먼저 볼 규칙');
  });
  it('돈 값 없음·600자 안', () => {
    const t = askAiText({ ...base, purpose: 'move_up', purposeRules: RULES });
    expect(t).not.toContain('12억');
    expect(t.length).toBeLessThanOrEqual(ASK_AI_MAX);
  });
});
