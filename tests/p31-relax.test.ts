/**
 * P31 E 조건 넓혀 보기: 0곳일 때 잠기지 않은 조건을 한 칸씩 넓혀 다시 센다.
 * P32: 초록 개수 기준. 정렬: 많이 늘어나는 순 → 바꾸는 조건 적은 순 → 문장 가나다순. 잠긴 값은 본 목록에서 빠짐, 적용하면 user_edited(via relax), 인접 동 사용, 금지어 없음.
 */
import { describe, expect, it } from 'vitest';
import { relaxOptions, RELAX_SORT_TEXT } from '../src/engine/conditions/relax';
import { applyChanges } from '../src/engine/conditions/merge';
import { profileFromSections } from '../src/engine/conditions/profile';
import { countMatchingComplexes } from '../src/engine/matchCount';
import { PRESETS } from '../src/dev/presets';
import { forbiddenIn } from '../src/lib/wording';
import { countDataOf, readData } from './helpers/p31Data';
import type { AnalysisSections } from '../src/store/analysis';
import type { ConditionProfile } from '../src/engine/conditions/types';
import type { BjdAdjacencyFile } from '../src/data/brokers';
import type { ComplexesFile } from '../src/data/gangnam';

const NOW = '2026-11-20T00:00:00.000Z';
const DAECHI = '1168010600';
const adj = readData<BjdAdjacencyFile>('gangnam', 'bjd-adjacency.json').adjacency;
const names = new Map(readData<ComplexesFile>('gangnam', 'complexes.json').complexes.map((c) => [c.bjd_code, c.dong_name]));
const ctxOf = (s: AnalysisSections) => {
  const data = countDataOf(s);
  return {
    count: (p: ConditionProfile) => countMatchingComplexes(p, data).value.total,
    adjacency: adj,
    dongName: (b: string) => names.get(b) ?? b,
  };
};

/**
 * 일부러 만든 0곳(P32: 초록 기준): 시나리오 3(오피스텔 월세) + 초품아 300m + 관심 동 하나. 관심 동은 초록이 0곳이고
 * 맞닿은 동에는 초록이 있는 첫 동으로 고른다(자료가 바뀌어도 0곳 → 넓히면 1곳 이상이 되게).
 * 옮긴 값은 모두 '내가 고름'(잠김)이라, AI 대화처럼 잠기지 않은 값(said — P40 '내가 말함')으로 바꿔 둔다.
 */
const UNLOCK = ['regions.officetelBand', 'conditions.dongs', 'pref.elementary'];
let ZERO_DONG = '';
function zeroCase(): { s: AnalysisSections; p: ConditionProfile } {
  const base = PRESETS.find((x) => x.id === 'officetel_wolse')!.build().sections;
  const pick = (dongs: string[] | undefined) => {
    const s: AnalysisSections = {
      ...base,
      preferences: { education: [{ key: 'elementary', threshold: 300 }] },
      conditions: { ...base.conditions, ...(dongs ? { dongs } : {}) },
    };
    const p = profileFromSections(s, { now: NOW, batchId: 'm' });
    for (const k of UNLOCK) p.fields[k] = { ...p.fields[k]!, source: 'said', locked: false, confirmed: false };
    return { s, p };
  };
  if (!ZERO_DONG) {
    const all = pick(undefined);
    const by = countMatchingComplexes(all.p, countDataOf(all.s)).value.byDong;
    ZERO_DONG = [...names.keys()].sort().find((d) => !by[d] && (adj[d] ?? []).some((x) => (by[x] ?? 0) > 0)) ?? DAECHI;
  }
  return pick([ZERO_DONG]);
}

describe('P31 조건 넓혀 보기', () => {
  it('일부러 만든 0곳: 후보는 1곳 이상만, 정렬 규칙, 문장은 사실만', () => {
    const { s, p } = zeroCase();
    const ctx = ctxOf(s);
    expect(ctx.count(p)).toBe(0);
    const r = relaxOptions(p, ctx);
    expect(r.options.length).toBeGreaterThan(0);
    expect(r.options.length).toBeLessThanOrEqual(3);
    expect(r.locked).toEqual([]);
    for (const o of [...r.options, ...r.locked]) {
      expect(o.count).toBeGreaterThan(0);
      // P46 D117 넓혀 보기는 초록 + 파랑 기준
      expect(o.sentence).toMatch(/초록·파랑 \d+곳$/);
      expect(forbiddenIn(o.sentence)).toEqual([]);
    }
    for (let i = 1; i < r.options.length; i++) {
      const a = r.options[i - 1]!;
      const b = r.options[i]!;
      expect(a.count > b.count || (a.count === b.count && (a.changed < b.changed || a.sentence.localeCompare(b.sentence, 'ko') <= 0))).toBe(true);
    }
    expect(forbiddenIn(RELAX_SORT_TEXT)).toEqual([]);
  });

  it('인접 동(bjd-adjacency.json)을 더하는 후보', () => {
    const { s, p } = zeroCase();
    const dongCand = relaxOptions(p, {
      ...ctxOf(s),
      count: (q) => (((q.fields['conditions.dongs']?.value as string[] | null)?.length ?? 0) > 1 ? 99 : 0),
    });
    expect(dongCand.options[0]?.sentence).toMatch(/^관심 동에 \S+[과와] 맞닿은 동 \d+곳\(/);
    expect(dongCand.options[0]?.changes[0]?.value).toEqual(expect.arrayContaining([ZERO_DONG, ...(adj[ZERO_DONG] ?? [])]));
  });

  it('정렬: 같은 수면 바꾸는 조건 수 → 문장 가나다순', () => {
    const { s, p } = zeroCase();
    const r = relaxOptions(p, { ...ctxOf(s), count: () => 7 });
    const sents = r.options.map((o) => o.sentence);
    expect([...sents].sort((a, b) => a.localeCompare(b, 'ko'))).toEqual(sents);
  });

  it('잠긴 조건은 본 목록에서 빠지고 locked 목록에만', () => {
    const { s, p } = zeroCase();
    const locked = applyChanges(
      p,
      [
        { key: 'regions.officetelBand', value: ['O2'], source: 'user' },
        { key: 'pref.elementary', value: { selected: true, level: 'must' }, source: 'user' },
      ],
      'chip',
      { now: NOW, batchId: 'b' },
    ).profile;
    const q: ConditionProfile = {
      ...locked,
      fields: { ...locked.fields, 'conditions.dongs': { ...locked.fields['conditions.dongs']!, locked: false, source: 'said' } },
    };
    const r = relaxOptions(q, { ...ctxOf(s), count: () => 5 });
    expect(r.options.length).toBeGreaterThan(0);
    expect(r.options.every((o) => o.id.startsWith('conditions.dongs+'))).toBe(true);
    expect(r.locked.length).toBeGreaterThan(0);
    expect(r.locked.every((o) => o.locked)).toBe(true);
  });

  it('후보 적용은 user_edited로(via relax), 적용 뒤 개수 = 후보 문장의 수', () => {
    const { s, p } = zeroCase();
    const ctx = ctxOf(s);
    const r = relaxOptions(p, ctx);
    const o = [...r.options, ...r.locked][0];
    expect(o).toBeDefined();
    const out = applyChanges(p, o!.changes, 'relax', { now: NOW, batchId: 'r' });
    expect(out.batch?.via).toBe('relax');
    for (const c of o!.changes) expect(out.profile.fields[c.key]).toMatchObject({ source: 'user', locked: true });
    expect(ctx.count(out.profile)).toBe(o!.count);
  });

  it("'꼭' → '있으면 좋음' 후보", () => {
    const { s, p } = zeroCase();
    const r = relaxOptions(p, {
      ...ctxOf(s),
      count: (q) => ((q.fields['pref.elementary']?.value as { level: string }).level === 'nice' ? 3 : 0),
    });
    expect(r.options.some((o) => o.sentence.startsWith("초품아를 '있으면 좋음'으로 바꾸면"))).toBe(true);
  });
});
