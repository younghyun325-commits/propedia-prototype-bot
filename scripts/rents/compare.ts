/**
 * P7 B-4 전월세 비교 행 만들기. 순수 함수.
 *   - 최근 12개월 아파트 전월세, 단지 × 평형대(전용면적 기준).
 *   - 계약구분(신규/갱신) 필드가 있으면 신규만 쓰고 갱신은 세기만 한다. 빈 값은 구분을 몰라 쓰지 않고 센다.
 *     필드가 어느 거래에도 없으면 전체를 쓰고 renewal_split false.
 *   - 전월세 전환율: 같은 키 월세 거래마다 (월세×12) ÷ (전세 중앙값 − 보증금), 그 중앙값.
 *     전세 3건 이상 + (보증금 < 전세 중앙값 × 90%)인 월세 3건 이상일 때만. 안 되면 같은 법정동·평형대(dong), 그래도 안 되면 null.
 */
import { areaBand, type AreaBand } from '../../src/engine/areaBand';
import { addMonths } from '../../src/engine/estimate';
import { median } from '../../src/engine/stats';
import type { RentCompareRow, WolseTrade } from '../../src/data/rentCompare';

export const RENT_PARAMS = {
  min_jeonse: 3,
  min_wolse: 3,
  max_deposit_ratio: 0.9,
  recent_months: 12,
} as const;

export interface RentRecord {
  complex_id: string | null;
  bjd_code: string;
  area_m2: number;
  floor: number;
  deposit_man: number;
  monthly_man: number;
  contract_date: string;
  /** 신규·갱신 원문, 빈 값 null. 필드 자체가 없으면 undefined */
  contract_kind?: string | null;
}

export interface RentBuild {
  period: { from: string; to: string };
  renewal_split: boolean;
  rows: RentCompareRow[];
  counts: { used_new: number; renewal: number; kind_unknown: number };
}

const r4 = (x: number) => Math.round(x * 10000) / 10000;

/** 전환율: 전세 중앙값 J, 월세 거래 → 조건 맞는 건의 (월세×12)/(J − 보증금) 목록 */
export function conversionRates(J: number, wolse: readonly WolseTrade[]): number[] {
  return wolse
    .filter((w) => w.deposit_man < J * RENT_PARAMS.max_deposit_ratio)
    .map((w) => (w.monthly_man * 12) / (J - w.deposit_man));
}

function convOf(
  jeonse: readonly number[],
  wolse: readonly WolseTrade[],
): { rate: number; n: number } | null {
  if (jeonse.length < RENT_PARAMS.min_jeonse) return null;
  const J = median(jeonse);
  const rs = conversionRates(J, wolse);
  if (rs.length < RENT_PARAMS.min_wolse) return null;
  return { rate: median(rs), n: rs.length };
}

export function buildRentRows(
  records: readonly RentRecord[],
  complexes: ReadonlyMap<string, { bjd_code: string }>,
): RentBuild {
  const months = records.map((r) => r.contract_date.slice(0, 7)).sort();
  const to = months.at(-1) ?? '1970-01';
  const from = addMonths(to, -(RENT_PARAMS.recent_months - 1));
  const recent = records.filter(
    (r) => r.complex_id && complexes.has(r.complex_id) && r.contract_date.slice(0, 7) >= from,
  );
  const split = records.some((r) => r.contract_kind !== undefined);
  let renewal = 0;
  let unknown = 0;
  const used = recent.filter((r) => {
    if (!split) return true;
    if (r.contract_kind === '신규') return true;
    if (r.contract_kind === '갱신') renewal++;
    else unknown++;
    return false;
  });
  const renewalByKey = new Map<string, number>();
  if (split)
    for (const r of recent)
      if (r.contract_kind === '갱신') {
        const k = `${r.complex_id}|${areaBand(r.area_m2)}`;
        renewalByKey.set(k, (renewalByKey.get(k) ?? 0) + 1);
      }

  type G = { jeonse: number[]; wolse: WolseTrade[] };
  const byKey = new Map<string, G>();
  const byDong = new Map<string, G>();
  const push = (m: Map<string, G>, k: string, r: RentRecord) => {
    const g = m.get(k) ?? { jeonse: [], wolse: [] };
    if (r.monthly_man > 0)
      g.wolse.push({
        contract_date: r.contract_date,
        deposit_man: r.deposit_man,
        monthly_man: r.monthly_man,
        floor: r.floor,
        area_m2: r.area_m2,
      });
    else if (r.deposit_man > 0) g.jeonse.push(r.deposit_man);
    m.set(k, g);
  };
  for (const r of used) {
    const band = areaBand(r.area_m2);
    const bjd = complexes.get(r.complex_id!)!.bjd_code;
    push(byKey, `${r.complex_id}|${band}`, r);
    push(byDong, `${bjd}|${band}`, r);
  }

  const rows: RentCompareRow[] = [];
  for (const [k, g] of [...byKey].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const [cid, band] = k.split('|') as [string, AreaBand];
    const bjd = complexes.get(cid)!.bjd_code;
    let conv = convOf(g.jeonse, g.wolse);
    let scope: RentCompareRow['conv_scope'] = conv ? 'complex' : null;
    if (!conv) {
      const d = byDong.get(`${bjd}|${band}`);
      conv = d ? convOf(d.jeonse, d.wolse) : null;
      scope = conv ? 'dong' : null;
    }
    const sorted = [...g.wolse].sort((a, b) =>
      a.contract_date === b.contract_date
        ? b.monthly_man - a.monthly_man
        : a.contract_date < b.contract_date
          ? 1
          : -1,
    );
    rows.push({
      complex_id: cid,
      area_band: band,
      bjd_code: bjd,
      jeonse_median_man: g.jeonse.length ? Math.round(median(g.jeonse)) : null,
      jeonse_n: g.jeonse.length,
      wolse_recent: sorted.slice(0, 5),
      wolse_n: g.wolse.length,
      renewal_n: renewalByKey.get(k) ?? 0,
      conv_rate: conv ? r4(conv.rate) : null,
      conv_scope: scope,
      conv_n: conv?.n ?? 0,
    });
  }
  return {
    period: { from, to },
    renewal_split: split,
    rows,
    counts: { used_new: used.length, renewal, kind_unknown: unknown },
  };
}
