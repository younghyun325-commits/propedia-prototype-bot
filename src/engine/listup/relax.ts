/**
 * A04 H 완화 제안 — 남은 단지가 0~2곳일 때만. 조건을 하나씩 한 단계만 풀어 다시 세고, 늘어나는 것만 많이 늘어나는 순으로 최대 3개(같은 수면 아래 표 순서).
 *   commute_plus10(통근 값이 있는 단지가 있을 때만) · area_one_step:down/up · must_to_optional:<칩> · add_officetel · add_apt
 * **돈 조건(현금·소득·대출·최대 매입가)은 풀지 않는다.** 문장의 숫자는 다시 센 결과뿐.
 */
import type { AreaRange, AssetType, Commute, IntakeField, IntakeFields } from '../../domain/intakeStored';
import { josa } from '../../lib/josa';
import { MUST_CHIP_TO_COND, type ListupContext } from './context';
import { NO_RELAX_NOTE } from './sort';
import type { ListupProfile, RelaxSuggestion } from './types';

export const RELAX_MAX_ITEMS = 2;
export const RELAX_TOP = 3;
const AREA_EDGES = [0, 49.5, 82.5, 115.5];

interface Candidate {
  id: string;
  fields: IntakeFields;
  sentence: (n: number) => string;
}

const withField = <K extends keyof IntakeFields>(fields: IntakeFields, key: K, value: unknown): IntakeFields => ({
  ...fields,
  [key]: { ...(fields[key] as IntakeField), value } as IntakeFields[K],
});
const fmtM2 = (x: number) => `${x}㎡`;

/** fixType: A06-0 A-3 탭 기준(유형을 고정) — 매물 유형 더하기(add_officetel·add_apt) 후보를 만들지 않는다 */
export function relaxCandidates(profile: ListupProfile, ctx: ListupContext, anyCommuteOk: boolean, opts: { fixType?: boolean } = {}): Candidate[] {
  const f = profile.fields;
  const out: Candidate[] = [];
  if (ctx.commute && anyCommuteOk) {
    const c = f.commute!.value as Commute & { hubId: string; minutes: number };
    out.push({
      id: 'commute_plus10',
      fields: withField(f, 'commute', { ...c, minutes: c.minutes + 10 }),
      sentence: (n) => `통근 허용을 ${c.minutes}분에서 ${c.minutes + 10}분으로 늘리면 ${n}곳이 나와요.`,
    });
  }
  if (ctx.area) {
    const a = ctx.area as AreaRange;
    const down = [...AREA_EDGES].reverse().find((e) => e < a.min);
    if (down !== undefined)
      out.push({ id: 'area_one_step:down', fields: withField(f, 'area_m2', { ...a, min: down }), sentence: (n) => `전용면적 아래쪽을 ${fmtM2(a.min)}에서 ${fmtM2(down)}로 넓히면 ${n}곳이 나와요.` });
    if (a.max !== null) {
      const up = AREA_EDGES.find((e) => e > a.max!) ?? null;
      out.push({
        id: 'area_one_step:up',
        fields: withField(f, 'area_m2', { ...a, max: up }),
        sentence: (n) => (up === null ? `전용면적 위쪽 제한(${fmtM2(a.max!)})을 풀면 ${n}곳이 나와요.` : `전용면적 위쪽을 ${fmtM2(a.max!)}에서 ${fmtM2(up)}로 넓히면 ${n}곳이 나와요.`),
      });
    }
  }
  if (ctx.must.length) {
    const chips = (f.must!.value as string[]).filter((c) => MUST_CHIP_TO_COND[c]);
    for (const chip of chips) {
      const label = ctx.defs.get(MUST_CHIP_TO_COND[chip]!)?.label ?? chip;
      out.push({
        id: `must_to_optional:${chip}`,
        fields: withField(f, 'must', (f.must!.value as string[]).filter((x) => x !== chip)),
        sentence: (n) => `필수 조건 '${label}'${josa(label, '을/를')} 선택으로 바꾸면 ${n}곳이 나와요.`,
      });
    }
  }
  const types = opts.fixType ? null : ctx.types;
  const both: AssetType[] = ['apartment', 'officetel'];
  if (types && types.length === 1 && types[0] === 'apartment')
    out.push({ id: 'add_officetel', fields: withField(f, 'property_types', both), sentence: (n) => `매물 유형에 오피스텔을 더하면 ${n}곳이 나와요.` });
  if (types && types.length === 1 && types[0] === 'officetel')
    out.push({ id: 'add_apt', fields: withField(f, 'property_types', both), sentence: (n) => `매물 유형에 아파트를 더하면 ${n}곳이 나와요.` });
  return out;
}

/** count(프로필) = 그 프로필로 다시 돌렸을 때 남는 단지 수 */
export function relaxSuggestions(
  profile: ListupProfile,
  ctx: ListupContext,
  baseCount: number,
  anyCommuteOk: boolean,
  count: (p: ListupProfile) => number,
  opts: { fixType?: boolean } = {},
): { relax: RelaxSuggestion[]; relaxNote?: string } {
  if (baseCount > RELAX_MAX_ITEMS) return { relax: [] };
  const tried = relaxCandidates(profile, ctx, anyCommuteOk, opts).map((c, i) => {
    const n = count({ fields: c.fields, money: profile.money });
    return { i, n, s: { id: c.id, count: n, sentence: c.sentence(n) } };
  });
  const up = tried.filter((t) => t.n > baseCount).sort((a, b) => b.n - a.n || a.i - b.i);
  if (!up.length) return { relax: [], relaxNote: NO_RELAX_NOTE };
  return { relax: up.slice(0, RELAX_TOP).map((t) => t.s) };
}
