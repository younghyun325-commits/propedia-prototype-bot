/**
 * P56 3-3 MCP get_complex answers(D195): 스키마(질문 키·범주 값, 지금 집 산 때는 entered | unknown만 — 연·월 값 거절) · variant_applied · 도구 설명 문장 · 돈 값 없음.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { LinkCountData } from '../src/domain/linkCount';
import { type McpDeps } from '../src/mcp/server';
import { ANSWERS_TOOL_LINE, AnswersInputSchema, TOOL_TEXT, getComplex } from '../src/mcp/tools';
import { QUESTION_KEYS } from '../src/domain/purposeAnswers';
import { readLocalData } from '../scripts/mcp/appCount';
import { inProcessClient, structured } from '../scripts/mcp/inProcess';

const EUNMA = 'kapt:A13583507';
let data: LinkCountData;
const deps = (): McpDeps => ({ loadData: async () => data, log: () => undefined });
beforeAll(async () => {
  data = await readLocalData(process.cwd(), '2026-11-26');
}, 60_000);

type Pv = { facts_for_ai?: { purpose_view?: { ordered_rules: { id: string; my_case: string | null; variant_applied: boolean }[] } } };
const rulesOf = (x: unknown) => (x as Pv).facts_for_ai?.purpose_view?.ordered_rules ?? [];

describe('P56 MCP answers', () => {
  it('스키마: 질문 6개 키, 범주 값만, 연·월 값·모르는 키는 거절', () => {
    expect(Object.keys(AnswersInputSchema.shape).sort()).toEqual([...QUESTION_KEYS].sort());
    expect(AnswersInputSchema.safeParse({ ri_home_count: '1', mu_bought_when: 'entered' }).success).toBe(true);
    expect(AnswersInputSchema.safeParse({ mu_bought_when: '2020-03' }).success).toBe(false);
    expect(AnswersInputSchema.safeParse({ mu_bought_when: { year: 2020, month: 3 } }).success).toBe(false);
    expect(AnswersInputSchema.safeParse({ ri_home_count: 4 }).success).toBe(false);
    expect(AnswersInputSchema.safeParse({ budget: '10억' }).success).toBe(false);
  });
  it('도구 설명에 지시 문장, 입력 스키마에 answers(선택)', async () => {
    expect(ANSWERS_TOOL_LINE).toBe('answers는 사용자가 직접 답한 것만 넣고 추측하지 마세요.');
    expect(TOOL_TEXT.get_complex.description).toContain(ANSWERS_TOOL_LINE);
    const c = await inProcessClient(deps());
    const t = (await c.listTools()).tools.find((x) => x.name === 'get_complex')!;
    const props = (t.inputSchema as { properties: Record<string, { properties?: Record<string, { enum?: string[] }> }>; required?: string[] }).properties;
    expect(props.answers!.properties!.mu_bought_when!.enum).toEqual(['entered', 'unknown']);
    expect((t.inputSchema as { required?: string[] }).required ?? []).not.toContain('answers');
    await c.close();
  });
  it('은마·원정 투자자·답 집 1채 → tax_acquisition_count variant_applied true, 답 없으면 false', async () => {
    const c = await inProcessClient(deps());
    // DS10 보충(D533): 목적별 규칙(facts_for_ai.purpose_view)은 detail: true
    const x = structured(await c.callTool({ name: 'get_complex', arguments: { id: EUNMA, purpose: 'remote_investor', answers: { ri_home_count: '1' }, detail: true } }));
    const tax = rulesOf(x).find((r) => r.id === 'tax_acquisition_count')!;
    expect(tax.variant_applied).toBe(true);
    expect(tax.my_case).toContain('두 번째 집');
    const y = structured(await c.callTool({ name: 'get_complex', arguments: { id: EUNMA, purpose: 'remote_investor', detail: true } }));
    expect(rulesOf(y).every((r) => r.variant_applied === false)).toBe(true);
    // 연·월 값은 도구 오류
    const bad = await c.callTool({ name: 'get_complex', arguments: { id: EUNMA, purpose: 'move_up', answers: { mu_bought_when: '2020-03' } } });
    expect(bad.isError).toBe(true);
    await c.close();
  });
  it('답은 판정을 바꾸지 않음(같은 조건이면 facts_for_ai 판정 줄 같음), 결과에 돈·연·월 값 없음', () => {
    type WithFacts = { facts_for_ai: Record<string, unknown> };
    const a = getComplex(EUNMA, data, {}, 'move_up') as unknown as WithFacts;
    const b = getComplex(EUNMA, data, {}, 'move_up', { mu_sell_plan: 'has', mu_bought_when: 'entered' }) as unknown as WithFacts;
    const strip = (f: Record<string, unknown>) => ({ ...f, purpose_view: undefined });
    expect(strip(b.facts_for_ai)).toEqual(strip(a.facts_for_ai));
    expect(rulesOf(b).find((r) => r.id === 'tax_acquisition_count')!.variant_applied).toBe(true);
    // 결과 글에 돈 값·받은 답 값이 다시 나오지 않음(자료 기준일 같은 날짜는 원래 있음)
    // DS10 S4(D531): site_view·site_facts의 공개 실거래가·추정 시세(사이트 카드와 같은 값)는 사용자 돈 값이 아니라 뺀 뒤 본다
    const { site_view: _sv, site_facts: _sf, ...rest } = b as Record<string, unknown>;
    void _sv;
    void _sf;
    const text = JSON.stringify(rest);
    expect(text).not.toMatch(/\d억|만 원/);
    expect(text).not.toContain('entered');
    expect(text).not.toContain('mu_sell_plan');
  });
});
