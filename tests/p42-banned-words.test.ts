/**
 * P42 금지어: 연결 코드 탭·설정 줄·미리보기 머리·도구 설명·send_conditions 결과·count_matching 첫 문장에 금지어(앱 + 순위·인기·랭킹)가 없다.
 */
import { describe, expect, it } from 'vitest';
import { forbiddenIn } from '../src/lib/wording';
import { AI_CONNECT_COPY, CONNECT_COPY, LINK_COPY } from '../src/lib/conditionCopy';
import { COUNT_FIRST_SENTENCE, FORM_GUIDE, TOOL_TEXT, countMessage, mcpForbiddenIn } from '../src/mcp/tools';
import { SEND_TEXT } from '../src/mcp/connect';
import { DROP_REASON_TEXT } from '../src/domain/conditionLink';

const texts = (o: Record<string, unknown>): string[] =>
  Object.values(o).flatMap((v) => (typeof v === 'string' ? [v] : typeof v === 'function' ? [String((v as (...a: unknown[]) => unknown)('123456', 3))] : []));

describe('P42 금지어', () => {
  it('앱 문구(연결 코드 탭·설정 줄·미리보기 머리·버린 까닭)', () => {
    for (const t of [...texts(CONNECT_COPY), AI_CONNECT_COPY.connectLine, LINK_COPY.connectTitle, LINK_COPY.replaceConnect, DROP_REASON_TEXT.outside_gangnam])
      expect(forbiddenIn(t), t).toEqual([]);
  });
  it('MCP 문구(도구 설명·안내·send_conditions 결과·count_matching 첫 문장)', () => {
    const all = [
      TOOL_TEXT.send_conditions.title,
      TOOL_TEXT.send_conditions.description,
      ...FORM_GUIDE,
      SEND_TEXT.ok(3, 1),
      SEND_TEXT.notFound,
      SEND_TEXT.used,
      SEND_TEXT.rateLimited,
      SEND_TEXT.disabled,
      SEND_TEXT.empty,
      COUNT_FIRST_SENTENCE,
      countMessage(12),
    ];
    for (const t of all) expect(mcpForbiddenIn(t), t).toEqual([]);
  });
  it('안내 문구에 "추천"·"순위" 같은 말이 없고, 돈 정보를 받지 않는다고 적는다', () => {
    expect(TOOL_TEXT.send_conditions.description).toContain('돈 정보는 받지 않아요');
    expect(CONNECT_COPY.intro).toContain('앱에서 확인한 뒤 들어가요');
  });
});
