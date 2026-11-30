/**
 * P49 D-2 MCP get_complex facts_for_ai(D139): 모양, 가격 줄 없음(돈을 받지 않음 — note), 돈 칸 거부 그대로, 앱 규칙과 같은 줄(같은 조건일 때),
 * 결과 글 금지어 없음, 도구 설명 한 줄. P49_PRINT=1이면 은마 예시 출력(보고서용).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { getComplex, forbiddenInResult, TOOL_TEXT } from '../src/mcp/tools';
import { readLocalData } from '../scripts/mcp/appCount';
import type { LinkCountData } from '../src/domain/linkCount';
import { FACTS_FOR_AI_NOTE, FACTS_FOR_AI_TOOL_LINE } from '../src/lib/prosConsCopy';
import { moneyFree, prosConsOf } from '../src/domain/prosConsRules';
import { classifyAll } from '../src/engine/fit';
import { fitDataOf, profileFromEntries, sectionsFromEntries } from '../src/domain/linkCount';
import { fieldsToEntries } from '../src/mcp/tools';

const EUNMA = 'kapt:A13583507';
const FIELDS = {
  'listing.use': { value: 'live', basis: 'said' },
  'pref.station_near': { value: { selected: true, level: 'must' }, basis: 'said' },
  'pref.new_5y': { value: { selected: true, level: 'nice' }, basis: 'inferred', why: '새 집을 좋아한다고 했어요' },
};

let data: LinkCountData;
beforeAll(async () => {
  data = await readLocalData(process.cwd(), '2026-11-25');
}, 60_000);

type Out = Extract<ReturnType<typeof getComplex>, { facts_for_ai: unknown }>;

describe('P49 get_complex facts_for_ai', () => {
  it('모양: good·short·rules·undetermined·plan_outlook·area_summary·note', () => {
    const r = getComplex(EUNMA, data, FIELDS) as Out;
    const f = r.facts_for_ai!;
    // P57 5-5 media(조감도·평면도 출처 링크)가 늘 붙는다
    // P58 3-6 land_price(유무·연도·출처만)도 늘 붙는다
    // P60-2 plan_massing(계획 모형 유무·단계 — 좌표 없음)도 늘 붙는다
    // P62 transit(가까운 역·직선 m·걷는 분)도 늘
    // A03b D290: fees(관리비 안내 한 줄, 값 없음)
    expect(Object.keys(f).sort()).toEqual(['area_summary', 'fees', 'good', 'land_price', 'media', 'note', 'plan_massing', 'plan_outlook', 'point_basis', 'rules', 'short', 'transit', 'undetermined'].sort());
    expect(f.note).toBe(FACTS_FOR_AI_NOTE);
    for (const l of [...f.good, ...f.short, ...f.rules]) {
      expect(typeof l.text).toBe('string');
      expect(l.source.length).toBeGreaterThan(0);
    }
    expect(f.plan_outlook[0]).toMatchObject({ name: '은마아파트 재건축', kind: 'ready', inside: true, distance_m: 0 });
    expect(f.plan_outlook[0]!.numbers!.length).toBeGreaterThan(0);
    if (process.env.P49_PRINT) console.log(`\n## facts_for_ai(은마)\n${JSON.stringify(f, null, 2)}`);
  });
  it('가격 줄 없음(돈을 받지 않음), 돈 값 패턴 없음', () => {
    const f = (getComplex(EUNMA, data, FIELDS) as Out).facts_for_ai!;
    const all = JSON.stringify(f);
    expect([...f.good, ...f.short].some((l) => /내 돈|대출|보유 자산/.test(l.text))).toBe(false);
    expect(all).not.toMatch(/\d[\d,]*\s*억/);
  });
  it('돈 칸 거부 그대로(dropped), 돈을 보내도 가격 줄이 생기지 않는다', () => {
    const r = getComplex(EUNMA, data, { ...FIELDS, 'funding.totalAssetsMan': { value: 120000, basis: 'said' } }) as Out;
    expect(r.dropped.map((d) => d.key)).toContain('funding.totalAssetsMan');
    expect(JSON.stringify(r.facts_for_ai)).not.toMatch(/내 돈|\d[\d,]*\s*억/);
  });
  it('앱 규칙과 같은 줄(같은 조건, 돈과 무관한 줄)', () => {
    const { entries } = fieldsToEntries(FIELDS);
    const s = sectionsFromEntries(entries);
    const profile = profileFromEntries(entries, s, '2026-11-25T00:00:00.000Z');
    const r = classifyAll(profile, fitDataOf(s, data)).value.byId[EUNMA]!;
    // 앱 카드와 같은 사실 자료(평형 정보 매매 건수)
    const bandSales = (data.areas?.complexes[EUNMA]?.areas ?? []).filter((a) => a.band === r.band).reduce((n, a) => n + a.sale, 0);
    const app = prosConsOf(r, { assetType: 'apartment', bandSales });
    const f = (getComplex(EUNMA, data, FIELDS) as Out).facts_for_ai!;
    expect(f.good.map((l) => l.text)).toEqual(moneyFree(app.good).map((l) => l.text));
    expect(f.short.map((l) => l.text)).toEqual(moneyFree(app.short).map((l) => l.text).map((t) => t));
    expect(f.rules.map((l) => l.text)).toEqual(app.rules.map((l) => l.text));
  });
  it('조건 없이 불러도 facts_for_ai가 있다(기본 조건), 없는 단지는 찾지 못함', () => {
    expect((getComplex(EUNMA, data) as Out).facts_for_ai).not.toBeNull();
    expect(getComplex('kapt:NOPE00000', data)).toEqual({ found: false, text: '이 id의 단지를 찾지 못했어요' });
  });
  it('결과 글에 금지어 없음, 도구 설명에 "판단은 대화에서" 한 줄', () => {
    expect(forbiddenInResult(getComplex(EUNMA, data, FIELDS))).toEqual([]);
    expect(TOOL_TEXT.get_complex.description).toContain(FACTS_FOR_AI_TOOL_LINE);
  });
});
