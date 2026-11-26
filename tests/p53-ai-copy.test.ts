/**
 * P53 3-3 "내 AI에게 물어보기" 복사 글: 목적이 unset이 아니면 조건 줄 바로 아래 "내 목적: …" 한 줄, unset·없음이면 줄 없음.
 * 돈 값(예산·소득·대출)을 넣지 않는 P49 규칙 그대로(돈 줄은 걸러짐).
 */
import { describe, expect, it } from 'vitest';
import { askAiText, ASK_AI_MAX } from '../src/domain/askAi';
import { ASK_AI_COPY } from '../src/lib/prosConsCopy';
import { purposeAskLine } from '../src/lib/purposeCopy';

const base = {
  name: '은마',
  dong: '대치동',
  id: 'kapt:A13583507',
  conditions: '매수 후 실거주 · 아파트 30평대 · 관심 동 강남구 전체',
  facts: [
    { text: '역까지 직선 362m(대치역)', must: true as const },
    { text: '추정 31억 9,100만 — 내 돈 12억', money: true as const },
  ],
  link: 'https://site.test/#c=2.abc&purpose=remote_investor',
};

describe('P53 복사 글 목적 줄', () => {
  it('목적이 있으면 조건 줄 바로 아래 "내 목적: 원정 투자자"', () => {
    const lines = askAiText({ ...base, purpose: 'remote_investor' }).split('\n');
    const i = lines.indexOf(`${ASK_AI_COPY.conditions}${base.conditions}`);
    expect(i).toBe(1);
    expect(lines[i + 1]).toBe('내 목적: 원정 투자자');
    expect(purposeAskLine('move_up')).toBe('내 목적: 갈아타기 1주택자');
  });
  it('unset·없음이면 목적 줄이 없다', () => {
    for (const p of ['unset', null, undefined] as const) {
      const t = askAiText({ ...base, purpose: p });
      expect(t).not.toContain('내 목적');
      expect(t.split('\n')[2]).toBe(ASK_AI_COPY.ask);
    }
    expect(purposeAskLine('unset')).toBeNull();
  });
  it('돈 값은 넣지 않는다(목적이 있어도), 600자 안', () => {
    const t = askAiText({ ...base, purpose: 'first_home' });
    expect(t).not.toMatch(/31억|12억|내 돈/);
    expect(t.length).toBeLessThanOrEqual(ASK_AI_MAX);
  });
});
