/**
 * DS5-2 A 상세 가격 흐름 — 순수 규칙(사실 `trade.{band}.points_36m`을 읽기만, D466).
 *  - 1년 비교(D471): 같은 평수의 최근 12개월 평균과 그 앞 12개월 평균(사실 기준 월 = 자료 끝 달). 직거래는 빼고, 두 기간 모두 2건 이상일 때만.
 *    ±2% 안(경계 포함)이면 "비슷해요", 그 밖은 "약 n% 올랐어요/내렸어요"(n = 반올림 정수).
 *  - 그래프(D472·D473): 기간 칩 1년·3년(자료가 36개월이라 '전체' = 3년 — 칩 하나로), 평수 칩. 점 = 거래 한 건(해제는 사실에서 이미 빠짐, 직거래는 회색 점),
 *    선 = 한 평수를 골랐을 때만 월 중앙값 하나(직거래 뺌). 고른 거래가 3건 미만이면 그래프 대신 거래 목록.
 * 사용자의 돈 값은 받지 않는다.
 */
import type { ComplexFactsFile } from '../../../engine/facts/types';
import { bandName } from '../../../engine/shared/bandNames';
import { wonFull, wonPin } from './priceView';

/** [계약일, 가격(만 원), 전용면적, 층, 직거래 1·0] */
export type RawPoint = [string, number, number, number | null, 0 | 1];

export interface FlowPoint {
  band: string;
  d: string;
  p: number;
  m2: number;
  floor: number | null;
  direct: boolean;
}

type Facts = Pick<ComplexFactsFile, 'facts'>;

const isRaw = (x: unknown): x is RawPoint =>
  Array.isArray(x) && typeof x[0] === 'string' && typeof x[1] === 'number' && typeof x[2] === 'number' && (x[3] === null || typeof x[3] === 'number') && (x[4] === 0 || x[4] === 1);

/** 사실 파일 → 평수별 점(계약일 늦은 순 그대로) + 자료 끝 달(YYYY-MM) */
export function flowPoints(facts: Facts | null): { byBand: Map<string, FlowPoint[]>; asOf: string | null } {
  const byBand = new Map<string, FlowPoint[]>();
  let asOf: string | null = null;
  if (!facts) return { byBand, asOf };
  for (const f of facts.facts) {
    const m = /^trade\.([^.]+)\.points_36m$/.exec(f.id);
    if (!m || !Array.isArray(f.value)) continue;
    const band = m[1]!;
    const list = (f.value as unknown[]).filter(isRaw).map(([d, p, m2, floor, dr]) => ({ band, d, p, m2, floor, direct: dr === 1 }));
    if (list.length) byBand.set(band, list);
    const a = (f as { as_of?: unknown }).as_of;
    if (typeof a === 'string' && /^\d{4}-\d{2}/.test(a) && (!asOf || a.slice(0, 7) > asOf)) asOf = a.slice(0, 7);
  }
  return { byBand, asOf };
}

/** "2026-11" 기준 n달 전 달 "YYYY-MM" */
export function monthsBefore(ym: string, n: number): string {
  const y = Number(ym.slice(0, 4));
  const m = Number(ym.slice(5, 7));
  const t = y * 12 + (m - 1) - n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
}

export const YEAR_SAME_PCT = 2;
export const YEAR_MIN_TRADES = 2;

export type YearCompare = { kind: 'up' | 'down'; pct: number } | { kind: 'same' } | { kind: 'unknown' };

const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** 1년 비교 — 최근 12개월(asOf−11 ~ asOf) 평균 vs 그 앞 12개월(asOf−23 ~ asOf−12) 평균, 직거래 뺌 */
export function yearCompare(points: readonly FlowPoint[], asOf: string | null): YearCompare {
  if (!asOf) return { kind: 'unknown' };
  const from1 = monthsBefore(asOf, 11);
  const from0 = monthsBefore(asOf, 23);
  const recent: number[] = [];
  const prior: number[] = [];
  for (const x of points) {
    if (x.direct) continue;
    const ym = x.d.slice(0, 7);
    if (ym >= from1 && ym <= asOf) recent.push(x.p);
    else if (ym >= from0 && ym < from1) prior.push(x.p);
  }
  if (recent.length < YEAR_MIN_TRADES || prior.length < YEAR_MIN_TRADES) return { kind: 'unknown' };
  // 소수 셋째 자리에서 맞춤(2.0000000001%처럼 계산 오차가 경계를 넘지 않게 — ±2% 경계 포함)
  const pct = Math.round((mean(recent) / mean(prior) - 1) * 100 * 1000) / 1000;
  if (Math.abs(pct) <= YEAR_SAME_PCT) return { kind: 'same' };
  return { kind: pct > 0 ? 'up' : 'down', pct: Math.round(Math.abs(pct)) };
}

export const FLOW_COPY = {
  // 카드 줄은 숫자 하나(copy:budget) — "1년"의 숫자를 피해 "한 해 전"
  up: (n: number) => `한 해 전보다 약 ${n}% 올랐어요`,
  down: (n: number) => `한 해 전보다 약 ${n}% 내렸어요`,
  same: '한 해 전과 비슷해요',
  unknown: '한 해 전과 견줄 거래가 모자라요',
  more: '가격 흐름 보기',
  close: '접기',
  loading: '그래프를 불러오고 있어요',
  periods: { y1: '1년', y3: '3년' } as Record<Period, string>,
  groupPeriod: '기간',
  groupBand: '평수',
  allBands: '모든 평수',
  direct: '직거래',
  median: '월 중앙값',
  asTable: '표로 보기',
  asChart: '그래프로 보기',
  listTitle: '거래 목록',
  few: '거래가 3건보다 적어 목록으로 보여 드려요',
  none: '이 기간에는 거래 기록이 없어요',
  /** 표 머리 */
  th: { month: '거래한 달', price: '가격', m2: '넓이', floor: '층', kind: '거래 방식' },
  kind: { direct: '직거래', broker: '중개' },
  tip: (x: FlowPoint) => `${wonFull(x.p)} · ${Math.round(x.m2)}㎡ · ${x.floor === null ? '층 모름' : `${x.floor}층`} · ${ymText(x.d)}`,
  chartLabel: (band: string, n: number) => `${band} 실거래 ${n}건 그래프`,
};

export const ymText = (d: string) => `${Number(d.slice(0, 4))}년 ${Number(d.slice(5, 7))}월`;

export function yearLine(c: YearCompare): string {
  return c.kind === 'up' ? FLOW_COPY.up(c.pct) : c.kind === 'down' ? FLOW_COPY.down(c.pct) : c.kind === 'same' ? FLOW_COPY.same : FLOW_COPY.unknown;
}

export type Period = 'y1' | 'y3';
export const PERIOD_MONTHS: Record<Period, number> = { y1: 12, y3: 36 };

/** 기간·평수로 거르기(band null = 모든 평수). 늦은 순 */
export function selectPoints(byBand: ReadonlyMap<string, readonly FlowPoint[]>, asOf: string | null, period: Period, band: string | null): FlowPoint[] {
  const from = asOf ? monthsBefore(asOf, PERIOD_MONTHS[period] - 1) : '0000-00';
  const src = band === null ? [...byBand.values()].flat() : [...(byBand.get(band) ?? [])];
  return src.filter((x) => x.d.slice(0, 7) >= from).sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : b.p - a.p));
}

/** 그래프 대신 목록으로 보일 기준 */
export const CHART_MIN_POINTS = 3;

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const h = s.length >> 1;
  return s.length % 2 ? s[h]! : (s[h - 1]! + s[h]!) / 2;
};

export interface ChartModel {
  w: number;
  h: number;
  dots: { x: number; y: number; pt: FlowPoint; color: number }[];
  /** 월 중앙값 선(한 평수를 골랐을 때만) — SVG points 글 */
  line: string | null;
  yTicks: { y: number; text: string }[];
  xTicks: { x: number; text: string }[];
  bands: string[];
}

/** 그래프 여백(왼쪽 = 세로 축 글 "43.1억" 13px 자리) — PriceFlowBody의 축 글 자리도 이 값을 씀 */
export const PAD = { l: 54, r: 8, t: 10, b: 24 };

/** SVG 좌표(viewBox w×h). 가로 = 거래 달(기간 첫 달 ~ 자료 끝 달), 세로 = 가격(억) */
export function chartModel(pts: readonly FlowPoint[], asOf: string, period: Period, oneBand: boolean, w = 320, h = 180): ChartModel {
  const months = PERIOD_MONTHS[period];
  const from = monthsBefore(asOf, months - 1);
  const mi = (ym: string) => {
    const a = Number(from.slice(0, 4)) * 12 + Number(from.slice(5, 7));
    return Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - a;
  };
  const dayFrac = (d: string) => (Number(d.slice(8, 10) || 15) - 1) / 31;
  const ps = pts.map((x) => x.p);
  let lo = Math.min(...ps);
  let hi = Math.max(...ps);
  if (hi - lo < 1000) {
    lo -= 500;
    hi += 500;
  }
  const pad = (hi - lo) * 0.08;
  lo = Math.max(0, lo - pad);
  hi += pad;
  const X = (m: number) => PAD.l + (m / months) * (w - PAD.l - PAD.r);
  const Y = (p: number) => PAD.t + (1 - (p - lo) / (hi - lo)) * (h - PAD.t - PAD.b);
  const bands = [...new Set(pts.map((x) => x.band))].sort();
  const dots = [...pts]
    .sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0))
    .map((pt) => ({ x: round1(X(mi(pt.d.slice(0, 7)) + dayFrac(pt.d))), y: round1(Y(pt.p)), pt, color: bands.indexOf(pt.band) }));
  let line: string | null = null;
  if (oneBand) {
    const byM = new Map<number, number[]>();
    for (const x of pts) if (!x.direct) byM.set(mi(x.d.slice(0, 7)), [...(byM.get(mi(x.d.slice(0, 7))) ?? []), x.p]);
    const seg = [...byM].sort((a, b) => a[0] - b[0]).map(([m, v]) => `${round1(X(m + 0.5))},${round1(Y(median(v)))}`);
    line = seg.length >= 2 ? seg.join(' ') : null;
  }
  const yTicks = [hi - pad, (lo + hi) / 2, lo + pad].map((p) => ({ y: round1(Y(p)), text: wonPin(p) }));
  const xTicks = [0, months - 1].map((m) => {
    const ym = monthsBefore(asOf, months - 1 - m);
    return { x: round1(X(m + 0.5)), text: `${ym.slice(2, 4)}.${Number(ym.slice(5, 7))}` };
  });
  return { w, h, dots, line, yTicks, xTicks, bands };
}

const round1 = (v: number) => Math.round(v * 10) / 10;

/** 평수 칩 이름 */
export const bandChip = (b: string) => bandName(b);
/** 목록 한 줄(그래프 대신) */
export const listLine = (x: FlowPoint) => `${ymText(x.d)} · ${Math.round(x.m2)}㎡ · ${x.floor === null ? '층 모름' : `${x.floor}층`} · ${wonFull(x.p)}${x.direct ? ` · ${FLOW_COPY.kind.direct}` : ''}`;
