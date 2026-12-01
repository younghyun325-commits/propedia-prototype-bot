/**
 * A06-2 D 설명 문장 틀 채우기(순수). 틀 글·자리·계산 정의는 data-src/explain-templates.yaml(→ explainSpec.json),
 * **언제 쓰는지(WHEN)는 이 파일의 함수 표** — 기존 P54 '나에게 중요한 것' 한 줄 요약(domain/purposeView summaryTemplateOf)처럼
 * 정해 둔 틀을 코드가 위에서부터 골라 쓰고 금지어는 lib/wording forbiddenIn으로 본다. 그 장치는 자리·계산 값이 없는 고정 문장이라
 * 여기서는 그 방식 위에 {자리} 채우기와 계산 자리만 얇게 더했다(docs/pivot/EXPLAIN.md 1절). 글을 실행하지 않는다(eval 없음).
 */
import { formatEokApprox, formatKrw } from '../shared/krw';
import { bandName } from '../shared/bandNames';
import { COMPUTE_FNS, type ExplainSpec, type SlotDef, type TemplateDef } from './spec';
import type { ExplainSentence, FactLookup } from './guard';
import { USABLE_STATUS } from './guard';
import type { CondResult, ListupItem, ListupMoney } from '../listup/types';
import specJson from '../../data/explain/explainSpec.json';

export const TEMPLATES: readonly TemplateDef[] = (specJson as ExplainSpec).templates;
export const TEMPLATE_BY_ID: ReadonlyMap<string, TemplateDef> = new Map(TEMPLATES.map((t) => [t.id, t]));

/** 문장 틀을 고르고 채울 때 쓰는 것 */
export interface ExplainEnv {
  item: ListupItem;
  facts: FactLookup;
  money: ListupMoney | null;
  /** 오늘(YYYY-MM-DD — 엔진 today와 같게 마스터 built_at) */
  today: string;
  /** 확인된 활용 방식 */
  use: string | null;
  /** 변수(area·uarea·uband_josa·project·hub·hub_name·cond_*) */
  vars: Record<string, string>;
  /** T15·T16이 가리키는 조건 */
  cond?: CondResult;
}

const condOf = (item: ListupItem, id: string) => item.conds.find((c) => c.id === id);
const met = (e: ExplainEnv, id: string) => condOf(e.item, id)?.state === 'met';
const usable = (e: ExplainEnv, id: string) => {
  const f = e.facts.get(id);
  return !!f && USABLE_STATUS.includes(f.status) && f.value !== null && f.value !== undefined;
};

/** WHEN 표 — 틀 id → 조건(설명은 yaml when) */
export const WHEN: Readonly<Record<string, (e: ExplainEnv) => boolean>> = {
  T01_price_in_band: (e) => e.item.priceGroup === 'known_fit' && e.item.priceBasis?.kind === 'estimate' && !!e.money && e.item.priceBasis.p50 <= e.money.highMan,
  T02_price_margin: (e) => {
    const v = condOf(e.item, 'price_margin')?.value;
    return e.item.priceGroup === 'known_fit' && !!e.money && typeof v === 'number' && e.money.lowMan - v >= 0;
  },
  T03_range_overlap: (e) => e.item.priceNote === 'range_overlap' && !!e.vars.area,
  T04_known_over_budget: (e) => e.item.priceNote === 'known_areas_over_budget' && !!e.vars.uarea,
  T05_trades: (e) => e.item.priceBasis?.kind === 'trades',
  T06_price_unknown: (e) => !e.item.priceBasis || e.item.priceBasis.kind === 'unknown',
  T07_no_budget: (e) => e.item.priceGroup === 'no_budget',
  T22_price_estimate: (e) => e.item.priceBasis?.kind === 'estimate',
  T13_commute: (e) => met(e, 'commute') && !!e.vars.hub && !!e.vars.hub_name,
  T10_station: (e) => met(e, 'station_near'),
  T11_school: (e) => met(e, 'school_near'),
  T08_large_complex: (e) => met(e, 'large_complex'),
  T09_newish: (e) => met(e, 'newish'),
  T12_academy: (e) => met(e, 'academy'),
  T14_redevelopment: (e) => met(e, 'redevelopment') && !!e.vars.project,
  T21_pub_price: (e) => !!e.vars.area && usable(e, `pub_price.${e.vars.area}`),
  T23_households: (e) => usable(e, 'complex.households'),
  T24_approved: (e) => usable(e, 'complex.approved_ym'),
  // 카드 주의 줄(listView cautionsOf)과 같은 규칙: 엔진이 이 단지에 토지거래허가가 걸린다고 본 것(ruleStatus) + 실거주
  T17_land_permit_live: (e) => !!e.item.ruleStatus && e.use === 'live' && e.facts.get('reg.land-permit-seoul-apt')?.value === true,
  T18_grade_cap: (e) => e.item.gradeCap === 'B' && !!e.vars.area,
  T15_unmet: (e) => !!e.cond && !!e.vars.cond_value,
  T16_must_unknown: (e) => !!e.cond,
  T19_unknown_many: (e) => e.item.conds.filter((c) => c.state === 'unknown').length >= 3,
  T20_commute_unknown: (e) => condOf(e.item, 'commute')?.state === 'unknown' && !!e.vars.hub,
};

/** 사실 id 틀의 {변수}를 채움(모르는 변수가 남으면 null) */
export function fillId(id: string, vars: Record<string, string>): string | null {
  const out = id.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? `{${k}}`);
  return /\{\w+\}/.test(out) ? null : out;
}

const fmt = (v: unknown, s: SlotDef): string | null => {
  switch (s.format) {
    case 'krw_man':
      return typeof v === 'number' && v >= 0 ? formatEokApprox(v) : null;
    case 'krw':
      return typeof v === 'number' && v >= 0 ? formatKrw(v) : null;
    case 'int':
      return typeof v === 'number' ? Math.round(v).toLocaleString('ko-KR') : null;
    case 'm':
      return typeof v === 'number' ? `${Math.round(v).toLocaleString('ko-KR')}m` : null;
    case 'band':
      return typeof v === 'string' ? bandName(v) : null;
    case 'year':
      return typeof v === 'number' ? String(v) : typeof v === 'string' && /^\d{4}/.test(v) ? v.slice(0, 4) : null;
    case 'text':
      return typeof v === 'string' && v ? v : null;
  }
};

/** 틀 하나 채우기. 자리 값을 못 구하면 null(그 틀을 쓰지 않음) */
export function renderTemplate(t: TemplateDef, e: ExplainEnv): ExplainSentence | null {
  const computed: Record<string, number> = {};
  const values: Record<string, string> = {};
  for (const [k, c] of Object.entries(t.compute ?? {})) {
    const args = c.args.map((a) => {
      if (a === 'today') return e.today;
      if (a === 'budget.low') return e.money?.lowMan ?? null;
      if (a === 'budget.high') return e.money?.highMan ?? null;
      const id = fillId(a, e.vars);
      return id ? (e.facts.get(id)?.value ?? null) : null;
    });
    const r = COMPUTE_FNS[c.fn](...args);
    if (r === null) return null;
    computed[k] = r;
  }
  for (const [k, s] of Object.entries(t.slots)) {
    let v: unknown;
    if (s.var !== undefined) v = e.vars[s.var];
    else if (s.compute !== undefined) v = computed[s.compute];
    else {
      const id = fillId(s.fact!, e.vars);
      const f = id ? e.facts.get(id) : undefined;
      if (!f || !USABLE_STATUS.includes(f.status)) return null;
      v = s.key && f.value && typeof f.value === 'object' ? (f.value as Record<string, unknown>)[s.key] : f.value;
    }
    const text = fmt(v, s);
    if (text === null) return null;
    values[k] = text;
  }
  const ids = t.fact_ids.map((id) => fillId(id, e.vars));
  if (ids.some((x) => x === null)) return null;
  return {
    text: t.text.replace(/\{(\w+)\}/g, (_, k: string) => values[k]!),
    fact_ids: ids as string[],
    template_id: t.id,
    ...(Object.keys(computed).length ? { computed } : {}),
  };
}
