/**
 * P54 5-1 MCP get_complex purpose(선택): 없거나 unset이면 응답이 P53과 같음(purpose_view 칸 없음), 있으면 facts_for_ai.purpose_view 모양,
 * 해당하는 규칙만·최대 9개, 돈 값 없음, 판정(다른 칸)은 그대로, 도구 설명 두 문장. P54_PRINT=1이면 은마 세 목적을 출력(보고서용).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { getComplex, forbiddenInResult, TOOL_TEXT } from '../src/mcp/tools';
import { readLocalData } from '../scripts/mcp/appCount';
import type { LinkCountData } from '../src/domain/linkCount';
import { MCP_MAX_RULES, SPLIT_RULE_IDS } from '../src/domain/purposeView';
import { PURPOSE_VIEW_NOTE, PURPOSE_VIEW_TOOL_LINES } from '../src/lib/purposeViewCopy';

const EUNMA = 'kapt:A13583507';
const LIVE = { 'listing.use': { value: 'live', basis: 'said' } } as const;
const JEONSE = { 'listing.use': { value: 'jeonse', basis: 'said' } } as const;

let data: LinkCountData;
beforeAll(async () => {
  data = await readLocalData(process.cwd(), '2026-11-26');
}, 60_000);

type Out = Extract<ReturnType<typeof getComplex>, { facts_for_ai: unknown }>;
const facts = (r: ReturnType<typeof getComplex>) => (r as Out).facts_for_ai!;

describe('P54 get_complex purpose_view', () => {
  it('purpose 없음·unset → P53 응답 그대로(같은 객체 모양·값)', () => {
    const a = getComplex(EUNMA, data, LIVE);
    const b = getComplex(EUNMA, data, LIVE, 'unset');
    expect(facts(a).purpose_view).toBeUndefined();
    expect(b).toEqual(a);
    // P57 media(조감도·평면도 출처 링크)는 목적과 상관없이 늘
    // P58 land_price도 목적과 상관없이 늘
    // P60-2 plan_massing도 목적과 상관없이 늘
    // P62 transit도 목적과 상관없이 늘 · A03b fees(관리비 안내 한 줄)도
    expect(Object.keys(facts(a)).sort()).toEqual(['area_summary', 'fees', 'good', 'land_price', 'media', 'note', 'plan_massing', 'plan_outlook', 'point_basis', 'rules', 'short', 'transit', 'undetermined'].sort());
  });
  it('purpose가 있으면 purpose_view 모양 — 해당 규칙만·최대 9개·확인 전·출처 링크, 다른 칸은 그대로', () => {
    for (const p of ['first_home', 'move_up', 'remote_investor'] as const) {
      const base = getComplex(EUNMA, data, LIVE);
      const r = getComplex(EUNMA, data, LIVE, p);
      const { purpose_view: v, ...rest } = facts(r);
      expect(rest).toEqual(facts(base));
      expect(v).toBeDefined();
      expect(v!.purpose).toBe(p);
      expect(v!.note).toBe(PURPOSE_VIEW_NOTE);
      expect(v!.ordered_rules.length).toBeGreaterThan(0);
      expect(v!.ordered_rules.length).toBeLessThanOrEqual(MCP_MAX_RULES);
      for (const x of v!.ordered_rules) {
        expect(x.applies).toBe(true);
        // P63-2d H-57 일괄 승인: 문장이 있는 규칙은 verified true, 문장 없는 규칙(가격·평형·선호)은 false
        expect(x.verified, x.id).toBe((SPLIT_RULE_IDS as readonly string[]).includes(x.id));
        expect(Array.isArray(x.sources)).toBe(true);
      }
      // 새 규칙은 출처 링크가 있다. P57 보충: 동 단위 고시는 그 동 고시 원문 링크만이라 은마(대치동 D10 — 링크 없음)는 비어 있다("근거 준비 중")
      for (const x of v!.ordered_rules.filter((y) => (SPLIT_RULE_IDS as readonly string[]).includes(y.id)))
        if (x.id === 'reg_dong_notice') expect(x.sources).toEqual([]);
        else expect(x.sources.length).toBeGreaterThan(0);
      expect(forbiddenInResult(r)).toEqual([]);
    }
  });
  it('원정 투자자 은마: 첫 규칙 = 토지거래허가구역(은마는 토지거래허가 자료 안), 전세 놓기면 요약 틀 2번', () => {
    const v = facts(getComplex(EUNMA, data, JEONSE, 'remote_investor')).purpose_view!;
    expect(v.ordered_rules[0]!.id).toBe('reg_land_permit');
    expect(v.summary_template_id).toBe(2);
    // 은마는 투기과열지구 + 정비사업(구역 안) → 조합원 지위 양도 제한도 해당
    expect(v.ordered_rules.map((x) => x.id)).toEqual(expect.arrayContaining(['reg_member_transfer', 'reg_redevelopment', 'reg_speculation_area']));
  });
  it('갈아타기 1주택자: 첫 규칙 = 집 수에 따른 취득세(늘 해당), 요약 3번', () => {
    const v = facts(getComplex(EUNMA, data, LIVE, 'move_up')).purpose_view!;
    expect(v.ordered_rules[0]!.id).toBe('tax_acquisition_count');
    expect(v.summary_template_id).toBe(3);
  });
  it('돈 값 없음: 예산·소득·대출 칸을 보내도 버리고, 글에 금액이 없다', () => {
    const r = getComplex(EUNMA, data, { ...LIVE, 'funding.totalAssetsMan': { value: 120000, basis: 'said' } } as never, 'first_home');
    expect((r as Out).dropped.some((d) => d.key === 'funding.totalAssetsMan')).toBe(true);
    const text = JSON.stringify(facts(r).purpose_view);
    expect(text).not.toMatch(/\d+억|\d[\d,]*만\s*원|보유 자산|연소득/);
    expect(facts(r).purpose_view!.ordered_rules.some((x) => x.id === 'price')).toBe(false);
  });
  it('도구 설명에 확인 전·숫자를 지어내지 말 것 두 문장', () => {
    for (const l of PURPOSE_VIEW_TOOL_LINES) expect(TOOL_TEXT.get_complex.description).toContain(l);
  });
  it('보고서용 출력(P54_PRINT=1)', () => {
    if (!process.env.P54_PRINT) return;
    for (const [p, f] of [['first_home', LIVE], ['move_up', LIVE], ['remote_investor', JEONSE]] as const) {
      const v = facts(getComplex(EUNMA, data, f, p)).purpose_view!;
      console.log(`\n## 은마 ${p}: 요약 ${v.summary_template_id} · ${v.ordered_rules.map((x) => x.name).join(' → ')}`);
    }
  });
});
