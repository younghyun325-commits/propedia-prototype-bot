/**
 * A12a J 확인 수준(L0~L3) — 단지 하나의 통화 결과를 리포트용으로 정리한다(계획서 6.5). 순수(시계는 now로 받음). 서버(A08)·리포트 화면이 같은 함수를 쓴다.
 * 규칙 표는 docs/pivot/VERIFICATION_LEVELS.md.
 *  - 같은 사무소가 여러 번 답하면 **가장 최근 것만**(called_at 비교)
 *  - L1 = '있음' 1곳 이상 · L2 = 같은 평형대에서 '있음' 2곳 이상, 그중 두 곳의 호가 차이 10% 이내((큰 값 − 작은 값) ÷ 작은 값, 경계 포함) ·
 *    L3 = L2 + 그 단지 '있음' 응답 중 방문 가능 시간 1곳 이상(L1에서 방문 시간만 있으면 L1 그대로, notes에 이유)
 *  - 불일치: 있음·없음이 섞이면 mixed_availability, '있음' 호가가 같은 평형대에서 10% 넘게 벌어지면 price_gap — 수준은 '있음' 응답 기준
 *  - 오래됨: 가장 최근 응답(응답 통화)이 72시간을 넘음(정각 72시간은 fresh)
 *  - 가격 위치: '있음' 호가 대표값(각 응답 범위 가운데)의 중앙값 vs 가격 기준 — 추정 하한보다 15% 넘게 낮으면 below_15, 상한보다 높으면 above,
 *    그 밖(범위 안이거나 하한보다 15% 이내로 낮음)은 in_range, 가격 기준 unknown·호가 없음은 unknown. 실거래 기준(trades)은 중앙값 하나를 하한·상한으로 본다
 *  - 모두 없음 → L0 + 2주 뒤 다시 확인 · 응답 0곳 → L0 + refund
 * 금액: 통화 결과는 원, 가격 기준(PriceBasis)은 만 원 — 여기서 원으로 맞춘다.
 */
import type { CallResult } from '../calls/resultSchema';
import type { PriceBasis } from '../listup/types';

export type VerifyLevel = 'L0' | 'L1' | 'L2' | 'L3';
export type Consistency = 'consistent' | 'mixed_availability' | 'price_gap' | 'single' | 'none';
export type PricePositionKind = 'below_15' | 'in_range' | 'above' | 'unknown';
export type NextAction = 'call_directly' | 'visit_memo' | 'recheck_condition' | 'recheck_2w' | 'refund';

/** 통화 결과 + 어느 사무소인지(같은 사무소 두 번 답함을 가리려고) */
export type VerifyCall = CallResult & { reg_no: string };

export const VERIFY_RULES = {
  priceGapRatio: 0.1,
  staleHours: 72,
  /** 하한보다 이 % 넘게 낮으면 below_15 */
  belowPct: 15,
  l2MinYes: 2,
} as const;

export interface VerifyResult {
  level: VerifyLevel;
  consistency: Consistency;
  freshness: 'fresh' | 'stale';
  price_position: PricePositionKind;
  next_actions: NextAction[];
  refund: boolean;
  counts: { attempted: number; answered: number; yes: number; no: number };
  /** '있음' 호가 대표값의 중앙값(원) */
  median_asking: number | null;
  /** 가장 최근 응답 시각(called_at 그대로) */
  latest_answer_at: string | null;
  /** 규칙이 고른 까닭(설명·테스트용) */
  notes: ('visit_without_l2' | 'yes_without_asking')[];
}

const ms = (iso: string) => Date.parse(iso);
const rep = (c: VerifyCall) => (c.asking_min !== null && c.asking_max !== null ? Math.round((c.asking_min + c.asking_max) / 2) : null);
/** (큰 − 작은) ÷ 작은 ≤ 10% — 소수 오차 없이 정수로 비교 */
const within = (a: number, b: number) => (Math.max(a, b) - Math.min(a, b)) * 10 <= Math.min(a, b);

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : Math.round((s[m - 1]! + s[m]!) / 2);
}

/** 사무소마다 가장 최근 결과 */
export function latestPerBroker(calls: readonly VerifyCall[]): VerifyCall[] {
  const by = new Map<string, VerifyCall>();
  for (const c of calls) {
    const p = by.get(c.reg_no);
    if (!p || ms(c.called_at) > ms(p.called_at)) by.set(c.reg_no, c);
  }
  return [...by.values()];
}

export function priceBandOf(estimate: PriceBasis | null): { low: number; high: number } | null {
  if (!estimate) return null;
  if (estimate.kind === 'estimate') return { low: estimate.low80 * 10_000, high: estimate.high80 * 10_000 };
  if (estimate.kind === 'trades') return { low: estimate.median * 10_000, high: estimate.median * 10_000 };
  return null;
}

export function verifyItem(input: { results: readonly VerifyCall[]; estimate: PriceBasis | null; now: Date }): VerifyResult {
  const latest = latestPerBroker(input.results);
  const answered = latest.filter((c) => c.outcome === 'answered');
  const yes = answered.filter((c) => c.listing_exists === 'yes');
  const no = answered.filter((c) => c.listing_exists === 'no');
  const counts = { attempted: latest.length, answered: answered.length, yes: yes.length, no: no.length };
  const notes: VerifyResult['notes'] = [];

  // L2: 같은 평형대 안에서 호가가 10% 안인 '있음' 두 곳
  const byBand = new Map<string, number[]>();
  for (const c of yes) {
    const r = rep(c);
    if (r === null) continue;
    const arr = byBand.get(c.area_band) ?? [];
    arr.push(r);
    byBand.set(c.area_band, arr);
  }
  let pair = false;
  let gap = false;
  for (const reps of byBand.values()) {
    const s = [...reps].sort((a, b) => a - b);
    for (let i = 1; i < s.length; i++) if (within(s[i - 1]!, s[i]!)) pair = true;
    if (s.length >= VERIFY_RULES.l2MinYes && !within(s[0]!, s[s.length - 1]!)) gap = true;
  }
  if (yes.some((c) => rep(c) === null)) notes.push('yes_without_asking');
  const visit = yes.some((c) => !!c.visit_slots?.trim());

  let level: VerifyLevel = 'L0';
  if (yes.length >= 1) level = 'L1';
  if (pair) level = visit ? 'L3' : 'L2';
  if (level === 'L1' && visit) notes.push('visit_without_l2');

  let consistency: Consistency;
  if (answered.length === 0) consistency = 'none';
  else if (yes.length && no.length) consistency = 'mixed_availability';
  else if (gap) consistency = 'price_gap';
  else if (yes.length + no.length <= 1) consistency = 'single';
  else consistency = 'consistent';

  const latestAt = answered.reduce<string | null>((m, c) => (m === null || ms(c.called_at) > ms(m) ? c.called_at : m), null);
  const freshness = latestAt !== null && input.now.getTime() - ms(latestAt) > VERIFY_RULES.staleHours * 3600_000 ? 'stale' : 'fresh';

  const med = median(yes.map(rep).filter((x): x is number => x !== null));
  const band = priceBandOf(input.estimate);
  let price_position: PricePositionKind = 'unknown';
  if (med !== null && band) {
    if (med > band.high) price_position = 'above';
    // 하한보다 15% 넘게 낮음: (하한 − 값) ÷ 하한 > 15% — 정수 비교
    else if ((band.low - med) * 100 > band.low * VERIFY_RULES.belowPct) price_position = 'below_15';
    else price_position = 'in_range';
  }

  const refund = answered.length === 0;
  const next: NextAction[] = [];
  if (refund) next.push('refund');
  if (yes.length) next.push('call_directly');
  if (visit) next.push('visit_memo');
  if (price_position === 'below_15') next.push('recheck_condition');
  if ((answered.length > 0 && yes.length === 0) || freshness === 'stale' || price_position === 'below_15') next.push('recheck_2w');

  return { level, consistency, freshness, price_position, next_actions: next, refund, counts, median_asking: med, latest_answer_at: latestAt, notes };
}
