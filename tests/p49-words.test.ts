/**
 * P49 금지어: 세 섹션(좋은 점·아쉬운 점·계획대로 되면)·복사 글·MCP facts_for_ai에 금지어(앱 금지어 + 추천·순위·인기·유망·호재·전망·예상·위험·안전·수익),
 * 시점 문장("n년 뒤"·"○○년에 완공" 모양), "좋은 단지"(고정 문구의 "좋은 단지인지는 정하지 않아요" 부정문만 예외)가 없다.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { ASK_AI_COPY, FACTS_FOR_AI_NOTE, FACTS_FOR_AI_TOOL_LINE, PLAN_OUTLOOK_COPY, PROS_CONS_COPY } from '../src/lib/prosConsCopy';
import { forbiddenIn } from '../src/lib/wording';
import { prosConsOf } from '../src/domain/prosConsRules';
import { classifyAll } from '../src/engine/fit';
import { PRESETS } from '../src/dev/presets';
import { profileFromSections } from '../src/engine/conditions/profile';
import { applyDerive } from '../src/domain/deriveConditions';
import { countDataOf } from './helpers/p31Data';
import { getComplex } from '../src/mcp/tools';
import { readLocalData } from '../scripts/mcp/appCount';
import type { LinkCountData } from '../src/domain/linkCount';
import { askAiText } from '../src/domain/askAi';

const EXTRA = ['추천', '순위', '인기', '유망', '호재', '전망', '예상', '위험', '안전', '수익'];
const TIME_RE = /\d+\s*년\s*뒤|\d{4}\s*년에?\s*(완공|입주|준공)|완공\s*예정/;
const footerNeg = PROS_CONS_COPY.footer;
function problems(text: string): string[] {
  const t = text.split(footerNeg).join('');
  return [...forbiddenIn(t), ...EXTRA.filter((w) => t.includes(w)), ...(TIME_RE.test(t) ? ['시점 문장'] : []), ...(t.includes('좋은 단지') ? ['좋은 단지'] : [])];
}
const strings = (o: unknown): string[] =>
  typeof o === 'string' ? [o] : typeof o === 'function' ? [] : Array.isArray(o) ? o.flatMap(strings) : o && typeof o === 'object' ? Object.values(o).flatMap(strings) : [];
const call = (f: (...a: unknown[]) => string): string => {
  try {
    return String(f('가', 3, 13, '나'));
  } catch {
    return String(f(['가', '나']));
  }
};
const fnStrings = (o: Record<string, unknown>): string[] => Object.values(o).flatMap((v) => (typeof v === 'function' ? [call(v as (...a: unknown[]) => string)] : strings(v)));

describe('P49 문구 금지어', () => {
  it('문구 상수(섹션·계획·복사 글·MCP 고정 칸)', () => {
    const all = [...fnStrings(PROS_CONS_COPY), ...fnStrings(PLAN_OUTLOOK_COPY), ...fnStrings(ASK_AI_COPY), FACTS_FOR_AI_NOTE, FACTS_FOR_AI_TOOL_LINE];
    for (const s of all) expect([s, problems(s)]).toEqual([s, []]);
  });
  it('시나리오 4개 × 모든 단지의 줄', () => {
    const NOW = '2026-11-25T00:00:00.000Z';
    for (const p of PRESETS) {
      const s = p.build().sections;
      const all = classifyAll(applyDerive(profileFromSections(s, { now: NOW, batchId: 'p49' }), { now: NOW }).profile, countDataOf(s)).value;
      for (const [id, r] of Object.entries(all.byId)) {
        const pc = prosConsOf(r, { assetType: all.meta[id]!.assetType });
        for (const l of [...pc.good, ...pc.short, ...pc.rules]) expect([id, l.text, problems(l.text)]).toEqual([id, l.text, []]);
      }
    }
  });
});

describe('P49 MCP·복사 글 금지어', () => {
  let data: LinkCountData;
  beforeAll(async () => {
    data = await readLocalData(process.cwd(), '2026-11-25');
  }, 60_000);
  it('facts_for_ai(은마·한양7차 근처·오피스텔) 모든 글', () => {
    for (const id of ['kapt:A13583507', 'kapt:A10020117', data.files.officetel!.complexes.complexes[0]!.officetel_id]) {
      const r = getComplex(id, data, { 'pref.station_near': { value: { selected: true, level: 'must' }, basis: 'said' } });
      const f = 'facts_for_ai' in r ? r.facts_for_ai : null;
      for (const s of strings(f)) expect([id, s, problems(s)]).toEqual([id, s, []]);
    }
  });
  it('복사 글', () => {
    const t = askAiText({ name: '은마', dong: '대치동', id: 'kapt:A13583507', conditions: '매수 후 실거주 · 아파트 30평대', facts: [{ text: '역까지 직선 362m(대치역) — 기준 500m 안' }] });
    expect(problems(t)).toEqual([]);
  });
});
