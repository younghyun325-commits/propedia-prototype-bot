/**
 * A06-2 D-4 설명 문장 고르기(순수). 1번째 = price 묶음에서 처음 맞는 틀, 2번째 = strength(필수 조건 먼저, 그다음 통근 > 역 > 배정 초등 > 대단지 > 새 아파트 > 학원 > 정비사업 > 공시가격)
 * — 없으면 T02(여유 금액) → 채우기(세대수·준공 연도), 3번째(있을 때만) = caution > weakness > unknown. 같은 사실을 두 문장이 쓰지 않는다.
 * 결과는 늘 숫자 가드를 통과해야 한다(`explainCard`가 가드를 불러 실패면 빈 목록 — 화면은 설명 자리를 비움).
 */
import { josa } from '../../lib/josa';
import { bandName } from '../shared/bandNames';
import { MUST_CHIP_TO_COND } from '../listup/context';
import type { CondResult, ListupCondId, ListupItem, ListupProfile } from '../listup/types';
import conditionsJson from '../../data/listup/listupConditions.json';
import { guardSentences, type ExplainSentence, type FactLookup, type GuardResult } from './guard';
import { renderTemplate, TEMPLATE_BY_ID, WHEN, type ExplainEnv } from './templates';

import { PRICE_ORDER } from './order';

export { PRICE_ORDER };
/** 조건 → 강점 틀(우선순위 순) */
export const STRENGTH_BY_COND: readonly [ListupCondId, string][] = [
  ['commute', 'T13_commute'],
  ['station_near', 'T10_station'],
  ['school_near', 'T11_school'],
  ['large_complex', 'T08_large_complex'],
  ['newish', 'T09_newish'],
  ['academy', 'T12_academy'],
  ['redevelopment', 'T14_redevelopment'],
];
export const STRENGTH_LAST = ['T21_pub_price'] as const;
export const FILLERS = ['T23_households', 'T24_approved'] as const;
export const CAUTION_ORDER = ['T17_land_permit_live', 'T18_grade_cap'] as const;
export const UNKNOWN_ORDER = ['T19_unknown_many', 'T20_commute_unknown'] as const;

const DEFS = (conditionsJson as { conditions: { id: ListupCondId; label: string }[] }).conditions;
const LABEL = new Map(DEFS.map((d) => [d.id, d.label]));
const COND_ORDER = DEFS.map((d) => d.id);

/**
 * A07-0 A-2 주의 줄 → 같은 뜻이라 고르지 않는 문장 틀. 카드·상세가 주의 줄을 이미 보이면 그 틀은 건너뛰고 다음 후보로.
 * (주의 줄 종류 이름은 화면 listView `cautionsOf`의 kind와 같다)
 */
export const SUPPRESS_BY_CAUTION: Readonly<Record<string, string>> = {
  over_budget: 'T04_known_over_budget',
  range_overlap: 'T03_range_overlap',
  grade_cap: 'T18_grade_cap',
  land_permit_live: 'T17_land_permit_live',
};
export const suppressForCautions = (kinds: readonly string[]): string[] => kinds.map((k) => SUPPRESS_BY_CAUTION[k]).filter((x): x is string => !!x);

export interface PickOptions {
  /** 오늘(YYYY-MM-DD — 마스터 built_at) */
  today: string;
  /** 통근 목적지(확인된 값)와 이름 */
  hub?: { id: string; name: string } | null;
  /** A07-0 고르지 않을 틀 id(주의 줄과 겹치는 문장 — suppressForCautions) */
  suppress?: readonly string[];
}

const fmtInt = (n: number) => Math.round(n).toLocaleString('ko-KR');

/** T15 조건 값·기준 글(숫자는 근거 사실·조건 기준값 그대로) */
function condTexts(c: CondResult): { threshold: string; value: string } | null {
  const t = c.threshold;
  const v = c.value;
  switch (c.id) {
    case 'station_near':
    case 'school_near':
      if (t == null) return null;
      if (c.note === 'beyond_2km') return { threshold: `${fmtInt(t)}m 이내`, value: '가까운 역이 2km 밖' };
      return typeof v === 'number' ? { threshold: `${fmtInt(t)}m 이내`, value: `직선거리 ${fmtInt(v)}m` } : null;
    case 'large_complex':
      return t != null && typeof v === 'number' ? { threshold: `${fmtInt(t)}세대 이상`, value: `${fmtInt(v)}세대` } : null;
    case 'newish':
      return t != null && typeof v === 'string' && /^\d{4}/.test(v) ? { threshold: `준공 ${t}년 이내`, value: `${v.slice(0, 4)}년 준공` } : null;
    case 'academy':
      return t != null && typeof v === 'number' ? { threshold: `${fmtInt(t)}곳 이상`, value: `${fmtInt(v)}곳` } : null;
    case 'commute':
      return t != null && typeof v === 'number' ? { threshold: `${fmtInt(t)}분 이내`, value: `${fmtInt(v)}분` } : null;
    default:
      return null;
  }
}

/** 조건의 근거 사실 id(틀 자리가 남은 id는 고시 수집 여부로) */
const condFact = (c: CondResult) => {
  const id = c.fact_ids[0] ?? 'gosi.coverage';
  return /\{/.test(id) ? 'gosi.coverage' : id;
};

/** 고르기 — 2~3문장(못 만들면 1문장 이하가 나올 수 있고, 그러면 explainCard가 비움) */
export function pickSentences(item: ListupItem, facts: FactLookup & { ids?: () => string[] }, profile: ListupProfile, opts: PickOptions): ExplainSentence[] {
  const f = profile.fields;
  const use = f.use?.confirmed ? (f.use.value as string) : null;
  const mustChips = f.must?.confirmed ? ((f.must.value as string[]) ?? []) : [];
  const must = mustChips.map((c) => MUST_CHIP_TO_COND[c]).filter((x): x is ListupCondId => !!x);
  const area = item.priceBasis?.area ?? item.fitAreas[0] ?? '';
  const uarea = item.unknownAreas?.[0] ?? '';
  const project = (facts.ids?.() ?? []).map((id) => /^gosi\.([^.]+)\.stage$/.exec(id)?.[1]).find((p) => p && facts.get(`gosi.${p}.stage`)?.status === 'ok') ?? '';
  const baseVars: Record<string, string> = {
    ...(area ? { area } : {}),
    ...(uarea ? { uarea, uband_josa: `${bandName(uarea)}${josa(bandName(uarea), '은/는')}` } : {}),
    ...(project ? { project } : {}),
    ...(opts.hub ? { hub: opts.hub.id, hub_name: opts.hub.name } : {}),
  };
  const env = (extra: Partial<ExplainEnv> = {}): ExplainEnv => ({ item, facts, money: profile.money, today: opts.today, use, vars: { ...baseVars, ...(extra.vars ?? {}) }, ...(extra.cond ? { cond: extra.cond } : {}) });
  const used = new Set<string>();
  const out: ExplainSentence[] = [];
  const suppressed = new Set(opts.suppress ?? []);
  const tryAdd = (id: string, e: ExplainEnv = env()): boolean => {
    if (suppressed.has(id)) return false;
    const t = TEMPLATE_BY_ID.get(id);
    if (!t || !WHEN[id]?.(e)) return false;
    const s = renderTemplate(t, e);
    if (!s || s.fact_ids.some((x) => used.has(x))) return false;
    s.fact_ids.forEach((x) => used.add(x));
    out.push(s);
    return true;
  };

  // 1 price
  const priceUsed = PRICE_ORDER.find((id) => tryAdd(id));
  // 2 strength — 필수 조건 먼저
  const strengths = [...STRENGTH_BY_COND.filter(([c]) => must.includes(c)), ...STRENGTH_BY_COND.filter(([c]) => !must.includes(c))].map(([, t]) => t);
  const second = [...strengths, ...STRENGTH_LAST].some((id) => tryAdd(id)) || (priceUsed !== 'T02_price_margin' && tryAdd('T02_price_margin'));
  // 3 caution > weakness > unknown
  const unmet = item.conds
    .filter((c) => c.state === 'unmet' && c.id !== 'price_margin')
    .sort((a, b) => Number(must.includes(b.id)) - Number(must.includes(a.id)) || COND_ORDER.indexOf(a.id) - COND_ORDER.indexOf(b.id));
  const third = (): boolean => {
    if (CAUTION_ORDER.some((id) => tryAdd(id))) return true;
    for (const c of unmet) {
      const tx = condTexts(c);
      if (tx && tryAdd('T15_unmet', env({ cond: c, vars: { cond_label: LABEL.get(c.id) ?? c.id, cond_threshold: tx.threshold, cond_value: tx.value, cond_fact: condFact(c) } }))) return true;
    }
    for (const id of item.mustUnknown) {
      const c = item.conds.find((x) => x.id === id);
      if (c && tryAdd('T16_must_unknown', env({ cond: c, vars: { cond_label: LABEL.get(c.id) ?? c.id, cond_fact: condFact(c) } }))) return true;
    }
    return UNKNOWN_ORDER.some((id) => tryAdd(id));
  };
  if (!second) {
    // 강점·여유가 없으면 3번째 후보를 2번째로 당기고, 그래도 없으면 사실 채우기
    if (!third()) FILLERS.some((id) => tryAdd(id));
    else if (out.length < 2) FILLERS.some((id) => tryAdd(id));
  } else third();
  // 2문장이 안 되면 채우기 틀로(주의 줄과 겹쳐 뺀 뒤에도 — A07-0)
  for (const id of FILLERS) if (out.length < 2) tryAdd(id);
  return out.slice(0, 3);
}

/** 고르고 가드까지 — 가드가 실패하면 빈 목록(화면은 설명 자리를 비움) */
export function explainCard(item: ListupItem, facts: FactLookup & { ids?: () => string[] }, profile: ListupProfile, opts: PickOptions): { sentences: ExplainSentence[]; guard: GuardResult } {
  const sentences = pickSentences(item, facts, profile, opts);
  const guard = guardSentences({
    sentences,
    facts,
    listupItem: item,
    ...(profile.money ? { budgetBand: { low: profile.money.lowMan, high: profile.money.highMan } } : {}),
    today: opts.today,
  });
  return { sentences: guard.ok ? sentences : [], guard };
}
