/**
 * P41 금지어(추천·순위·인기·유망 등): 붙여넣기 시트·설정 '내 AI 연결'·링크 미리보기 문구, 안내문, MCP 도구 설명·안내·결과 문장.
 */
import { describe, expect, it } from 'vitest';
import { AI_CONNECT_COPY, AI_FILL_COPY, LINK_COPY, POPUP_COPY } from '../src/lib/conditionCopy';
import { DROP_REASON_TEXT } from '../src/domain/conditionLink';
import { AI_ANSWER_FAIL_TEXT } from '../src/domain/aiAnswer';
import { buildAiGuide } from '../src/lib/aiFillGuide';
import { linkAppliedText } from '../src/lib/linkApply';
import { SHARE_COPIED_TEXT, SHARE_FAILED_TEXT } from '../src/lib/shareLink';
import { COUNT_NOTE, FORM_GUIDE, LINK_NOTE, TOOL_TEXT, mcpForbiddenIn } from '../src/mcp/tools';
import { NUMBER_NOTE_MAX } from '../scripts/future/schema';

const texts = (o: Record<string, unknown>): string[] =>
  Object.values(o).flatMap((v) => (typeof v === 'string' ? [v] : typeof v === 'function' ? [String((v as (n: number) => string)(3))] : Array.isArray(v) ? v.map(String) : []));

describe('P41 금지어', () => {
  it('시트·설정·미리보기·안내 문구', () => {
    const all = [
      ...texts(AI_FILL_COPY),
      ...texts(AI_CONNECT_COPY),
      ...texts(LINK_COPY),
      POPUP_COPY.defaultsKept,
      ...Object.values(DROP_REASON_TEXT),
      ...Object.values(AI_ANSWER_FAIL_TEXT),
      linkAppliedText(2, 1),
      SHARE_COPIED_TEXT,
      SHARE_FAILED_TEXT,
    ];
    for (const t of all) expect(mcpForbiddenIn(t), t).toEqual([]);
  });
  it('AI에게 주는 안내문', () => {
    expect(mcpForbiddenIn(buildAiGuide())).toEqual([]);
  });
  it('MCP 도구 설명·안내·결과 안내 문장', () => {
    for (const t of Object.values(TOOL_TEXT)) expect(mcpForbiddenIn(`${t.title} ${t.description}`)).toEqual([]);
    for (const t of [...FORM_GUIDE, LINK_NOTE, COUNT_NOTE]) expect(mcpForbiddenIn(t), t).toEqual([]);
  });
  it('검사기 자체가 순위·인기·추천을 잡는다', () => {
    expect(mcpForbiddenIn('인기 단지 순위')).toEqual(expect.arrayContaining(['인기', '순위']));
    expect(mcpForbiddenIn('추천 단지')).toContain('추천');
    expect(NUMBER_NOTE_MAX).toBe(40);
  });
});
