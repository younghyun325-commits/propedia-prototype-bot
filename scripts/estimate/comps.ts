/**
 * P6 B-2 비교 사례 준비. 순수 함수.
 *   - 해제·직거래·분양권/입주권은 사례에 넣지 않는다(직거래·해제는 건수만).
 *   - 시점 보정가 = 가격 × τ(계약월), ㎡당 보정가.
 *   - 이상치: 같은 셀(단지 × ±1.5㎡ 묶음) 안에서 ㎡당 보정가가 셀 중앙값 대비 ±35% 밖이면 제외(사유 기록).
 *   - 공시가격 확정 시: B_j(같은 층 → ±2층 → 없음), r_j = 시점 보정가 ÷ B_j.
 */
import { PARAMS, median, type OfficialLookup, type PreparedComp } from '../../src/engine/estimate';
import { areaBand, type AreaBand } from '../../src/engine/areaBand';
import { cellOf } from './index';

export interface SaleTrade {
  trade_id: string;
  complex_id: string | null;
  bjd_code: string;
  area_m2: number;
  floor: number;
  price_man: number;
  contract_date: string;
  /** 중개거래·직거래 원문 */
  deal_type: string;
  cancelled: boolean;
  /** sale 이외(분양권·입주권)는 사례에 넣지 않는다 */
  trade_kind?: string;
}

export type ExcludeReason =
  'cancelled' | 'direct_deal' | 'not_sale' | 'no_complex' | 'no_index' | 'outlier';

export interface Excluded {
  trade_id: string;
  complex_id: string | null;
  band: AreaBand;
  reason: ExcludeReason;
  detail?: string;
}

export interface PreparedCompX extends PreparedComp {
  band: AreaBand;
  b: number | null;
  b_basis: 'floor' | 'floor_pm2' | null;
}

export const isDirectDeal = (t: Pick<SaleTrade, 'deal_type'>) => t.deal_type.trim() === '직거래';

/** 사례에 넣을 수 있는 거래인지(시점 보정 전 단계). 아니면 사유 */
export function baseExclusion(t: SaleTrade): ExcludeReason | null {
  if (t.trade_kind !== undefined && t.trade_kind !== 'sale') return 'not_sale';
  if (t.cancelled) return 'cancelled';
  if (isDirectDeal(t)) return 'direct_deal';
  if (!t.complex_id) return 'no_complex';
  return null;
}

export function prepareComps(
  trades: readonly SaleTrade[],
  tau: (month: string) => number | null,
  official: OfficialLookup | null,
): { comps: PreparedCompX[]; excluded: Excluded[] } {
  const excluded: Excluded[] = [];
  const staged: PreparedCompX[] = [];
  for (const t of trades) {
    const band = areaBand(t.area_m2);
    const why = baseExclusion(t);
    if (why) {
      excluded.push({ trade_id: t.trade_id, complex_id: t.complex_id, band, reason: why });
      continue;
    }
    const month = t.contract_date.slice(0, 7);
    const k = tau(month);
    if (k === null) {
      excluded.push({ trade_id: t.trade_id, complex_id: t.complex_id, band, reason: 'no_index' });
      continue;
    }
    const adj = t.price_man * k;
    const b = official ? official.unit(t.complex_id!, t.area_m2, t.floor) : null;
    staged.push({
      trade_id: t.trade_id,
      complex_id: t.complex_id!,
      contract_date: t.contract_date,
      month,
      area_m2: t.area_m2,
      floor: t.floor,
      price_man: t.price_man,
      adj_price_man: adj,
      adj_per_m2: adj / t.area_m2,
      r: b ? adj / b.b : null,
      band,
      b: b?.b ?? null,
      b_basis: b?.basis ?? null,
    });
  }
  // 이상치(셀 중앙값 대비 ±35%)
  const byCell = new Map<string, PreparedCompX[]>();
  for (const c of staged) {
    const k = cellOf(c);
    byCell.set(k, [...(byCell.get(k) ?? []), c]);
  }
  const comps: PreparedCompX[] = [];
  for (const list of byCell.values()) {
    const med = median(list.map((c) => c.adj_per_m2));
    for (const c of list) {
      const dev = c.adj_per_m2 / med - 1;
      if (Math.abs(dev) > PARAMS.OUTLIER_BAND) {
        excluded.push({
          trade_id: c.trade_id,
          complex_id: c.complex_id,
          band: c.band,
          reason: 'outlier',
          detail: `셀 중앙값 대비 ${dev > 0 ? '+' : ''}${(dev * 100).toFixed(1)}%`,
        });
      } else comps.push(c);
    }
  }
  return { comps, excluded };
}
