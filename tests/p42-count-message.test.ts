/**
 * P42 0-C 1 count_matching 결과 첫 문장 고정 + "빈 칸 때문에 노랑이 된 수"가 그다음. 숫자는 앱과 같다(예산을 빼고 따로 세는 계산 없음).
 */
import { describe, expect, it } from 'vitest';
import { COUNT_FIRST_SENTENCE, countMatching, countMessage, mcpForbiddenIn } from '../src/mcp/tools';
import { inProcessClient } from '../scripts/mcp/inProcess';
import { appCountForEntries, readLocalData } from '../scripts/mcp/appCount';
import type { LinkCountData } from '../src/domain/linkCount';

const TODAY = '2026-11-20';
let data: LinkCountData;
const load = async () => (data ??= await readLocalData(process.cwd(), TODAY));

describe('P42 count_matching 첫 문장', () => {
  it('고정 문장 그대로', () => {
    expect(COUNT_FIRST_SENTENCE).toBe("돈 정보는 앱에서 직접 넣어야 해서, 지금은 예산을 모르는 단지가 '확인이 필요해요'로 나와요. 앱에서 보유 자산·대출을 넣으면 달라져요.");
    expect(countMessage(1234)).toBe(`${COUNT_FIRST_SENTENCE} 빈 칸 때문에 노랑이 된 수: 1,234곳.`);
    expect(mcpForbiddenIn(countMessage(3))).toEqual([]);
  });

  it('도구 결과 글(JSON)의 맨 앞이 message, 숫자는 앱과 같다', async () => {
    const d = await load();
    const fields = { 'listing.use': { value: 'live', said: true }, 'regions.band': { value: ['30'] } };
    const c = await inProcessClient({ loadData: async () => d, log: () => {} });
    // DS10 보충(D533): 앱 숫자 비교(예전 셈)는 detail: true
    const r = (await c.callTool({ name: 'count_matching', arguments: { fields, detail: true } })) as { content: { text: string }[] };
    await c.close();
    const text = r.content[0]!.text;
    expect(text.startsWith(`{"message":"${COUNT_FIRST_SENTENCE.replace(/'/g, "'")}`)).toBe(true);
    const out = JSON.parse(text) as { message: string; counts: Record<string, number>; becauseOfEmpty: { yellow: number } };
    expect(out.message).toBe(countMessage(out.becauseOfEmpty.yellow));
    const direct = countMatching(fields, null, d);
    expect(out.counts).toEqual(direct.counts);
    const app = appCountForEntries({ 'listing.use': { value: 'live', s: 'said' }, 'regions.band': { value: ['30'], s: 'llm' } }, d);
    expect(out.counts).toEqual(app);
  });
});
