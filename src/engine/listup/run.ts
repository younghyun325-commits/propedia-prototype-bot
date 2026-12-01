/**
 * A04 I 실행 함수 `listupRun(profile, data, opts)` — 순수(파일을 읽지 않음, 마스터·조건 정의·통근 파일 맵·규제 자료를 받음).
 * 사라진 단지(retired)는 처음부터 넣지 않는다. 결과에 score·rank 칸 없음.
 */
import { buildContext, type ListupContext } from './context';
import { hardFilter, mustUnknownOf, pricePlan } from './hardFilter';
import { softJudge } from './softJudge';
import { describeSort, effectiveSecondary, sortItems, sortKeysOf, sortSpecOf, type SortKeys } from './sort';
import { relaxSuggestions } from './relax';
import { PRICE_GROUP_ORDER, type ExcludedItem, type ListupData, type ListupItem, type ListupOpts, type ListupProfile, type ListupResult, type SkipReason, type ListupCondId } from './types';

interface Evaluated {
  ctx: ListupContext;
  items: ListupItem[];
  excluded: ExcludedItem[];
  keys: Map<string, SortKeys>;
  anyCommuteOk: boolean;
}

function evaluate(profile: ListupProfile, data: ListupData, opts: ListupOpts): Evaluated {
  const ctx = buildContext(profile, data, opts);
  const items: ListupItem[] = [];
  const excluded: ExcludedItem[] = [];
  const keys = new Map<string, SortKeys>();
  let anyCommuteOk = false;
  const cap = data.master.est_grade_cap?.officetel ?? null;
  for (const cx of data.master.complexes) {
    if (cx.retired) continue;
    const plan = pricePlan(cx, ctx);
    const { conds, price } = softJudge(cx, ctx, plan);
    if (conds.some((c) => c.id === 'commute' && c.state !== 'unknown')) anyCommuteOk = true;
    const reasons = hardFilter(cx, ctx, plan, conds);
    if (reasons.length) {
      excluded.push({ cx_id: cx.cx_id, url_id: cx.url_id, name: cx.name, dong_name: cx.dong_name, type: cx.type, reasons });
      continue;
    }
    const counted = conds.filter((c) => c.state !== 'no_threshold');
    const at = cx.type === 'apt' ? 'apartment' : 'officetel';
    const lp = ctx.regulationOf?.(cx.cx_id, at)?.landPermit;
    const item: ListupItem = {
      cx_id: cx.cx_id,
      url_id: cx.url_id,
      name: cx.name,
      bjd: cx.bjd_code,
      dong_name: cx.dong_name,
      type: cx.type,
      fitAreas: plan.fitAreas,
      priceBasis: price.basis,
      ...(price.overlap ? { priceNote: 'range_overlap' as const } : {}),
      ...(plan.group === 'unknown_only' && plan.knownOver.length ? { priceNote: 'known_areas_over_budget' as const, unknownAreas: plan.unknownAreas } : {}),
      priceGroup: plan.group,
      ...(cx.type === 'officetel' && cap ? { gradeCap: cap } : {}),
      conds,
      metCount: counted.filter((c) => c.state === 'met').length,
      unmetCount: counted.filter((c) => c.state === 'unmet').length,
      unknownCount: counted.filter((c) => c.state === 'unknown').length,
      mustUnknown: mustUnknownOf(ctx, conds),
      ...(lp === 'applies' && ctx.landPermitVerified !== null ? { ruleStatus: ctx.landPermitVerified ? ('verified' as const) : ('unverified' as const) } : {}),
    };
    items.push(item);
    keys.set(cx.cx_id, sortKeysOf(item, cx.households, cx.approved_date ?? (cx.approved_year !== null ? String(cx.approved_year) : null), price.margin));
  }
  return { ctx, items, excluded, keys, anyCommuteOk };
}

/** 계산하지 않은 조건과 까닭 */
function skippedOf(ctx: ListupContext): ListupResult['skippedConditions'] {
  const out: { id: ListupCondId; reason: SkipReason }[] = [];
  for (const d of ctx.data.conditions.conditions) {
    if (d.threshold_from === 'yaml' && d.threshold === null) out.push({ id: d.id, reason: 'no_threshold' });
    else if (!ctx.active.has(d.id)) out.push({ id: d.id, reason: d.id === 'commute' ? 'no_profile_value' : 'off_by_default' });
  }
  return out;
}

function dataAsOfOf(data: ListupData, ctx: ListupContext): Record<string, string> {
  const a = data.master.data_as_of;
  const out: Record<string, string | null | undefined> = {
    master: data.master.built_at,
    estimates: a.estimates,
    officetel_estimates: a.officetel_estimates,
    trades: a.trades,
    pub_price: a.pub_price,
    fees: a.fees,
    buildings: a.buildings,
    transit: a.transit,
    education: a.education,
    regulations: a.regulations,
    commute: ctx.commute ? (data.commute[ctx.commute.hubId]?.computed_on ?? null) : null,
  };
  return Object.fromEntries(Object.entries(out).filter((e): e is [string, string] => typeof e[1] === 'string'));
}

export function listupRun(profile: ListupProfile, data: ListupData, opts: ListupOpts = {}): ListupResult {
  const ev = evaluate(profile, data, opts);
  const { secondary, note } = effectiveSecondary(opts.secondary ?? 'commute', ev.keys);
  const spec = sortSpecOf(secondary);
  // A05-0: 가격 묶음 순서(known_fit → unknown_only → no_budget)로 나눈 뒤 묶음 안에서만 정렬
  const sorted = sortItems(ev.items, ev.keys, secondary);
  const items = PRICE_GROUP_ORDER.flatMap((g) => sorted.filter((x) => x.priceGroup === g));
  // A06-0 A-3: relaxScope(탭 기준 — 유형을 고정)가 relaxBasis보다 먼저
  const scope = opts.relaxScope ?? (opts.relaxBasis === 'known_fit' ? { basis: 'known_fit' as const } : null);
  const relaxCount = (xs: readonly ListupItem[], p: ListupProfile) => {
    const ofType = scope?.type ? xs.filter((x) => x.type === scope.type) : xs;
    return scope && p.money ? ofType.filter((x) => x.priceGroup === 'known_fit').length : ofType.length;
  };
  const rel = relaxSuggestions(profile, ev.ctx, relaxCount(items, profile), ev.anyCommuteOk, (p) => relaxCount(evaluate(p, data, opts).items, p), { fixType: !!scope?.type });
  const total = data.master.complexes.filter((r) => !r.retired).length;
  return {
    items,
    excluded: ev.excluded,
    sortSpec: spec,
    sortSentence: describeSort(spec, note),
    ...(note ? { sortNote: note } : {}),
    relax: rel.relax,
    ...(rel.relaxNote ? { relaxNote: rel.relaxNote } : {}),
    skippedConditions: skippedOf(ev.ctx),
    usedProfile: ev.ctx.used,
    ignoredProfile: ev.ctx.ignored,
    dataAsOf: dataAsOfOf(data, ev.ctx),
    counts: {
      total,
      items: items.length,
      excluded: ev.excluded.length,
      knownFit: items.filter((x) => x.priceGroup === 'known_fit').length,
      unknownOnly: items.filter((x) => x.priceGroup === 'unknown_only').length,
    },
  };
}
