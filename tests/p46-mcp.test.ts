/**
 * P46 MCP: count_matching 결과에 counts.blue(늘 0 — 돈 정보를 받지 않음)와 countWithLoan(초록 + 파랑)을 더했다(옛 칸 그대로).
 * 돈·대출 칸은 여전히 받지 않는다. 조건 0개 강남구 전체 = 새 기준값(D118 — 초록 0 · 파랑 0 · 노랑 183 · 빨강 240 · 회색 290).
 * get_condition_form 양식에 대출 질문 문구가 없다.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { countMatching, getConditionForm, TOOL_TEXT } from '../src/mcp/tools';
import { readLocalData } from '../scripts/mcp/appCount';
import type { LinkCountData } from '../src/domain/linkCount';
import { MCP_GU_BASELINE } from './helpers/fitBaseline';

let data: LinkCountData;
beforeAll(async () => {
  data = await readLocalData(process.cwd(), '2026-11-24');
}, 60_000);

describe('P46 count_matching 모양', () => {
  it('조건 0개 강남구 전체 = 새 기준값, 파랑 0, countWithLoan = 초록 + 파랑', () => {
    const r = countMatching({}, null, data);
    expect(r.counts).toEqual(MCP_GU_BASELINE);
    expect(r.counts.blue).toBe(0);
    expect(r.countWithLoan).toBe(r.counts.green + r.counts.blue);
  });
  it('돈·대출 칸은 받지 않는다(버린 목록), 넣어도 파랑은 0', () => {
    const r = countMatching(
      { 'funding.totalAssetsMan': { value: 300000, basis: 'said' }, 'loanCommon.annualIncomeMan': { value: 9000, basis: 'said' }, 'listing.use': { value: 'live', basis: 'said' } } as never,
      null,
      data,
    );
    expect(r.dropped.map((d) => d.key).sort()).toEqual(['funding.totalAssetsMan', 'loanCommon.annualIncomeMan']);
    expect(r.counts.blue).toBe(0);
  });
  it('도구 설명에 파랑 한 줄, 양식에 대출 질문 문구 없음', () => {
    expect(TOOL_TEXT.count_matching.description).toContain('파랑은 앱에서 사용자가 넣은 돈으로만 계산돼요');
    expect(JSON.stringify(getConditionForm())).not.toContain('대출도 같이 볼까요');
  });
});
