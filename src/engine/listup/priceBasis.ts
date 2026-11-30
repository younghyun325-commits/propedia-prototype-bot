/**
 * A04 D-3 가격 기준(D293). 마스터 요약 칸만 읽는다(단지별 사실 파일을 열지 않음).
 *  1. 그 평형대 추정 범위(p50·80% 하한·상한)가 다 있으면 estimate — /pro가 읽는 estimates.json 값 그대로(사실 묶음 → 마스터).
 *  2. 없으면 오늘 기준 최근 24개월 같은 평형대 매매(해제·직거래 제외) 3건 이상의 중앙값 → trades.
 *  3. 그 밖 unknown(빼지 않고 '가격 확인 불가').
 * 금액은 만 원 그대로(반올림·단위 변환은 화면 몫). 시계를 읽지 않는다 — today를 받는다.
 */
import type { MasterRow } from '../../data/complexMaster';
import type { PriceBasis } from './types';

export const TRADES_WINDOW_MONTHS = 24;
export const TRADES_MIN_COUNT = 3;

/** 'YYYY-MM-DD'에서 n개월 전(같은 날, 없는 날이면 그 달 마지막 날) */
export function monthsBefore(today: string, n: number): string {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  const d = Number(today.slice(8, 10)) || 1;
  const idx = y * 12 + (m - 1) - n;
  const yy = Math.floor(idx / 12);
  const mm = (idx % 12) + 1;
  const leap = (yy % 4 === 0 && yy % 100 !== 0) || yy % 400 === 0;
  const last = mm === 2 ? (leap ? 29 : 28) : [4, 6, 9, 11].includes(mm) ? 30 : 31;
  return `${yy}-${String(mm).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}

export function median(xs: readonly number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const h = Math.floor(s.length / 2);
  return s.length % 2 ? s[h]! : (s[h - 1]! + s[h]!) / 2;
}

export function priceBasis(cx: MasterRow, area: string, today: string, asOf: { estimates?: string | null } = {}): PriceBasis {
  const e = cx.summary.est?.[area];
  if (e && e.p50 !== null && e.low !== null && e.high !== null)
    return { kind: 'estimate', area, p50: e.p50, low80: e.low, high80: e.high, asOf: asOf.estimates ?? null, grade: e.grade ?? null };
  const from = monthsBefore(today, TRADES_WINDOW_MONTHS);
  const list = (cx.summary.trades_36m?.[area] ?? []).filter(([d]) => d > from && d <= today);
  if (list.length >= TRADES_MIN_COUNT) return { kind: 'trades', area, median: median(list.map(([, p]) => p)), count: list.length, from, to: today };
  return { kind: 'unknown', area, reason: list.length ? 'too_few_trades' : 'no_estimate_no_trades' };
}

/** 가격 기준을 최대 매입가와 견줄 값: 추정은 80% 상한(범위가 다 들어가야 여유), 실거래는 중앙값. 모르면 null */
export function priceValue(b: PriceBasis | null): number | null {
  if (!b) return null;
  return b.kind === 'estimate' ? b.high80 : b.kind === 'trades' ? b.median : null;
}
