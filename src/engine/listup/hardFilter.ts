/**
 * A04 D 하드 필터 — 빠짐 이유 코드 TYPE · NO_AREA · PRICE · REG · COMMUTE · MUST.
 *  - 확인된 프로필 값만 쓴다(context.ts). 칸이 확인 안 됐거나 비었으면 그 필터는 건너뛴다(빼지 않음).
 *  - 자료가 없으면 빼지 않는다(필수 조건이 확인 불가면 mustUnknown으로 남김).
 *  - 한 단지에 여러 이유가 걸리면 모두 적는다. 이유마다 근거 사실 id·비교 값·규칙 id.
 *  - REG는 기존 신호등 규제 판정(domain/countData regulationOfFor → P30 landPermitStatus·regulationImpact)을 불러 얻는다(새 판정 없음).
 *  - 규칙 숫자(기간·비율)는 결과에 넣지 않는다(D294).
 */
import type { MasterRow } from '../../data/complexMaster';
import { areaBand, officetelBand } from '../areaBand';
import { commuteFact } from '../facts/commute';
import { josa } from '../../lib/josa';
import { assetTypeOf, type ListupContext } from './context';
import { priceBasis, priceValue } from './priceBasis';
import type { CondResult, ExcludeReason, PriceBasis, PriceGroup } from './types';

/** 평형대 코드 → 전용면적 범위(㎡, 하한 포함·상한 미포함 — areaBand·officetelBand 경계) */
export const BAND_RANGE: Readonly<Record<string, { min: number; max: number | null }>> = {
  '10': { min: 0, max: 49.5 },
  '20': { min: 49.5, max: 82.5 },
  '30': { min: 82.5, max: 115.5 },
  '40p': { min: 115.5, max: null },
  O1: { min: 0, max: 25 },
  O2: { min: 25, max: 40 },
  O3: { min: 40, max: 60 },
  O4: { min: 60, max: null },
};
/** 평형대 코드 → 사실 id 자리(40+ → 40p, facts/build bandKey와 같음) */
const bandKey = (band: string): string => band.replace('+', 'p');
const ORDER =['10', '20', '30', '40p', 'O1', 'O2', 'O3', 'O4'];
const sortBands = (xs: Iterable<string>) => [...new Set(xs)].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));

export const bandOfM2 = (cx: Pick<MasterRow, 'type'>, m2: number): string => bandKey(cx.type === 'apt' ? areaBand(m2) : officetelBand(m2));
const inRange = (m2: number, r: { min: number; max: number | null }) => m2 >= r.min && (r.max === null || m2 < r.max);
const overlaps = (a: { min: number; max: number | null }, b: { min: number; max: number | null }) => (a.max === null || b.min < a.max) && (b.max === null || a.min < b.max);

/** 단지가 가진 평형대(거래된 전용면적 + 추정·실거래 기록이 있는 평형대) */
export function complexAreas(cx: MasterRow): string[] {
  return sortBands([...(cx.area_types_m2 ?? []).map((m) => bandOfM2(cx, m)), ...Object.keys(cx.summary.est ?? {}), ...Object.keys(cx.summary.trades_36m ?? {})]);
}

export interface PricePlan {
  /** 프로필 면적과 겹치는 평형대(면적이 확인 안 됐으면 단지의 모든 평형대) */
  targetAreas: string[];
  /** 가격 판정을 통과한 평형대(돈 구간이 없으면 targetAreas 그대로) */
  fitAreas: string[];
  bases: Map<string, PriceBasis>;
  noArea: { areas: number[] } | null;
  priceFail: { detail: string; fact_ids: string[] } | null;
  /** A05-0 가격 묶음(돈 구간이 없으면 no_budget) */
  group: PriceGroup;
  /** 가격을 아는데 구간 상한을 넘는 평형대 */
  knownOver: string[];
  /** 가격을 모르는 대상 평형대 */
  unknownAreas: string[];
}

export function pricePlan(cx: MasterRow, ctx: ListupContext): PricePlan {
  let targetAreas: string[];
  let noArea: PricePlan['noArea'] = null;
  if (!ctx.area) targetAreas = complexAreas(cx);
  else if (cx.area_types_m2 && cx.area_types_m2.length) {
    targetAreas = sortBands(cx.area_types_m2.filter((m) => inRange(m, ctx.area!)).map((m) => bandOfM2(cx, m)));
    if (!targetAreas.length) noArea = { areas: cx.area_types_m2 };
  } else targetAreas = complexAreas(cx).filter((b) => BAND_RANGE[b] && overlaps(BAND_RANGE[b]!, ctx.area!));
  const bases = new Map<string, PriceBasis>();
  for (const a of targetAreas) bases.set(a, priceBasis(cx, a, ctx.today, { estimates: cx.type === 'apt' ? ctx.data.master.data_as_of.estimates : ctx.data.master.data_as_of.officetel_estimates }));
  let fitAreas = targetAreas;
  let priceFail: PricePlan['priceFail'] = null;
  const m = ctx.money;
  const unknownAreas = targetAreas.filter((a) => bases.get(a)!.kind === 'unknown');
  let knownOver: string[] = [];
  if (m && targetAreas.length) {
    const over = (b: PriceBasis) => (b.kind === 'estimate' ? b.low80 > m.highMan : b.kind === 'trades' ? b.median > m.highMan : false);
    knownOver = targetAreas.filter((a) => over(bases.get(a)!));
    fitAreas = targetAreas.filter((a) => !over(bases.get(a)!));
    if (!fitAreas.length) {
      const parts = targetAreas.map((a) => {
        const b = bases.get(a)!;
        return b.kind === 'estimate' ? `${a} 추정 하한 ${b.low80}만 원` : b.kind === 'trades' ? `${a} 24개월 실거래 중앙값 ${b.median}만 원(${b.count}건)` : a;
      });
      priceFail = {
        detail: `${parts.join(' · ')} > 최대 매입가 구간 상한 ${m.highMan}만 원`,
        fact_ids: targetAreas.map((a) => (bases.get(a)!.kind === 'estimate' ? `price.est.${a}.range80` : `trade.${a}.sales_36m`)),
      };
    }
  }
  const group: PriceGroup = !m ? 'no_budget' : fitAreas.some((a) => bases.get(a)!.kind !== 'unknown') ? 'known_fit' : 'unknown_only';
  return { targetAreas, fitAreas, bases, noArea, priceFail, group, knownOver, unknownAreas };
}

const TYPE_NAME = { apartment: '아파트', officetel: '오피스텔' } as const;
/** REG 문장(규칙 숫자 없음 — D294) */
export const REG_DETAIL = '토지거래허가 대상 아파트라 바로 실거주하지 않으면(나중 입주·임대) 살 수 없는 경우예요.';

export function hardFilter(cx: MasterRow, ctx: ListupContext, plan: PricePlan, soft: readonly CondResult[]): ExcludeReason[] {
  const out: ExcludeReason[] = [];
  const at = assetTypeOf(cx);
  if (ctx.types && !ctx.types.includes(at))
    // 단지 유형은 사실 id가 아니라 마스터 칸(type)이라 근거 사실 id가 없다
    out.push({ code: 'TYPE', fact_ids: [], detail: `${TYPE_NAME[at]} — 고른 매물 유형(${ctx.types.map((t) => TYPE_NAME[t]).join('·')})에 없어요` });
  if (plan.noArea) {
    const r = ctx.area!;
    out.push({ code: 'NO_AREA', fact_ids: ['complex.area_types_m2'], detail: `거래된 전용면적 ${plan.noArea.areas.join('·')}㎡ — ${r.min}~${r.max ?? ''}㎡와 겹치는 평형이 없어요` });
  }
  if (plan.priceFail) out.push({ code: 'PRICE', ...plan.priceFail });
  if (ctx.use === 'later' || ctx.use === 'rent') {
    const reg = ctx.regulationRental?.(cx.cx_id, at) ?? null;
    if (reg?.severity === 'block')
      out.push({ code: 'REG', fact_ids: [`reg.${reg.regId}`], detail: REG_DETAIL, rule_id: reg.regId, rule_status: ctx.landPermitVerified === false ? 'unverified' : 'verified' });
  }
  if (ctx.commute) {
    const f = commuteFact(cx.cx_id, ctx.commute.hubId, ctx.data.commute[ctx.commute.hubId] ?? null);
    const v = f.status === 'ok' ? (f.value as { minutes: number }).minutes : null;
    const cut = ctx.commute.minutes + 10;
    if (v !== null && v > cut) out.push({ code: 'COMMUTE', fact_ids: [f.id], detail: `통근 ${v}분 > 허용 ${ctx.commute.minutes}분 + 10분` });
  }
  for (const id of ctx.must) {
    const r = soft.find((x) => x.id === id);
    if (r?.state === 'unmet') {
      const label = ctx.defs.get(id)?.label ?? id;
      out.push({ code: 'MUST', fact_ids: r.fact_ids, detail: `필수 조건 '${label}'${josa(label, '을/를')} 못 맞췄어요` });
    }
  }
  return out;
}

/** 필수 조건인데 자료가 없어 판정 못 한 것 */
export const mustUnknownOf = (ctx: ListupContext, soft: readonly CondResult[]): string[] =>
  ctx.must.filter((id) => soft.find((x) => x.id === id)?.state === 'unknown');

export { priceValue };
