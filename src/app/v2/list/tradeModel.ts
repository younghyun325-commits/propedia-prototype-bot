/**
 * DS14-A A2(D618~D621) 단지 사이드바 실거래가 탭 — 순수 규칙(화면·불러오기 없음, 사용자 돈 값 없음).
 *  - 자료(D618): 원본 지도 단지 실거래(2016년부터 · 해제 표시)가 연결된 단지는 그것 + 사실 파일 36개월 점(직거래 표시)을 같은 거래끼리 맞춰 합침.
 *    원본 끝 날짜보다 늦은 사실 파일 거래는 뒤에 더함. 연결이 없는 단지(오피스텔 · 일부 아파트)는 사실 파일 36개월만(해제 기록 없음).
 *  - 평형 구간(D618): 옛 `/pro`와 같은 전용면적 경계 ~60 · 60~85 · 85~102 · 102~135 · 135~(아래 포함 · 위 미포함).
 *  - 중위값(D619): 해제 · 직거래를 뺀 거래의 월별 가운데 값(목록 가격 규칙과 같음 — 직거래 뺌).
 *  - 요약(D621): 자료 기준 달 포함 최근 3개월 중위값 + 그 앞 3개월 대비 변화(두 구간 모두 거래가 있을 때만).
 */
import { pyeongOf } from '../../../engine/shared/pyeong';
import { wonFull } from './priceView';

export type DealKind = 'direct' | 'broker' | null;

export interface TradePt {
  /** 계약일 YYYY-MM-DD */
  d: string;
  /** 가격(만 원) */
  p: number;
  m2: number;
  floor: number | null;
  cancelled: boolean;
  /** 거래 방식 — 모르면 null(원본 3년 전 거래) */
  deal: DealKind;
}

export const TRADE_BANDS = [
  { key: '~60', lo: 0, hi: 60 },
  { key: '60~85', lo: 60, hi: 85 },
  { key: '85~102', lo: 85, hi: 102 },
  { key: '102~135', lo: 102, hi: 135 },
  { key: '135~', lo: 135, hi: Infinity },
] as const;
export type TradeBand = (typeof TRADE_BANDS)[number]['key'];

export function bandOfM2(m2: number): TradeBand {
  for (const b of TRADE_BANDS) if (m2 >= b.lo && m2 < b.hi) return b.key;
  return '~60';
}

/** 칩 글 "85~102㎡ (25~30평)" — 평은 상세 머리줄과 같은 함수(pyeongOf, 버림) */
export function bandLabel(key: TradeBand): string {
  const b = TRADE_BANDS.find((x) => x.key === key)!;
  const pl = pyeongOf(b.lo);
  const ph = Number.isFinite(b.hi) ? pyeongOf(b.hi) : null;
  if (b.lo === 0) return `~${b.hi}㎡ (~${ph}평)`;
  if (ph === null) return `${b.lo}㎡~ (${pl}평~)`;
  return `${b.lo}~${b.hi}㎡ (${pl}~${ph}평)`;
}

// ── 원본·사실 파일 읽기(모양이 틀린 줄은 버림) ──

interface OriginPoint {
  contract_date: string;
  amount_10k_won: number;
  exclusive_area_m2: number;
  floor: number | null;
  is_cancelled: number;
}
interface OriginRecent extends OriginPoint {
  deal_type: string | null;
}
export interface OriginFile {
  by_band: Record<string, { as_of?: string; points?: OriginPoint[]; recent?: OriginRecent[] }>;
}
/** 사실 파일 trade.{평형대}.points_36m 한 줄 [계약일, 가격, 전용면적, 층, 직거래 1·0] */
export type FactPoint = [string, number, number, number | null, 0 | 1];

const keyOf = (d: string, p: number, m2: number, floor: number | null) => `${d}|${p}|${m2}|${floor ?? ''}`;
const isOrigin = (x: unknown): x is OriginPoint => {
  const o = x as OriginPoint;
  return !!o && typeof o.contract_date === 'string' && typeof o.amount_10k_won === 'number' && typeof o.exclusive_area_m2 === 'number';
};

/** 사실 파일 → 36개월 점(모든 평형대) */
export function factPoints(facts: { facts: readonly { id: string; value: unknown }[] } | null): FactPoint[] {
  const out: FactPoint[] = [];
  for (const f of facts?.facts ?? []) {
    if (!/^trade\.[^.]+\.points_36m$/.test(f.id) || !Array.isArray(f.value)) continue;
    for (const x of f.value as unknown[]) {
      if (Array.isArray(x) && typeof x[0] === 'string' && typeof x[1] === 'number' && typeof x[2] === 'number') out.push([x[0], x[1], x[2], typeof x[3] === 'number' ? x[3] : null, x[4] === 1 ? 1 : 0]);
    }
  }
  return out;
}

/** 원본(있으면) + 사실 파일 점 → 거래 목록(계약일 늦은 순) */
export function mergeTrades(origin: OriginFile | null, facts: readonly FactPoint[]): TradePt[] {
  const fromFacts = (x: FactPoint): TradePt => ({ d: x[0], p: x[1], m2: x[2], floor: x[3], cancelled: false, deal: x[4] === 1 ? 'direct' : 'broker' });
  if (!origin) return facts.map(fromFacts).sort((a, b) => b.d.localeCompare(a.d));
  // 같은 거래의 직거래 표시: 사실 파일(36개월) → 원본 최근 거래(deal_type) — 같은 열쇠가 여럿이면 하나씩 짝지음
  const factDeal = new Map<string, DealKind[]>();
  for (const x of facts) {
    const k = keyOf(x[0], x[1], x[2], x[3]);
    const l = factDeal.get(k) ?? [];
    l.push(x[4] === 1 ? 'direct' : 'broker');
    factDeal.set(k, l);
  }
  const recentDeal = new Map<string, DealKind[]>();
  const out: TradePt[] = [];
  let last = '';
  for (const b of Object.values(origin.by_band ?? {})) {
    for (const r of b.recent ?? []) {
      if (!isOrigin(r) || r.is_cancelled) continue;
      const k = keyOf(r.contract_date, r.amount_10k_won, r.exclusive_area_m2, r.floor ?? null);
      const l = recentDeal.get(k) ?? [];
      l.push(r.deal_type === '직거래' ? 'direct' : r.deal_type ? 'broker' : null);
      recentDeal.set(k, l);
    }
    for (const x of b.points ?? []) {
      if (!isOrigin(x)) continue;
      const floor = typeof x.floor === 'number' ? x.floor : null;
      const cancelled = x.is_cancelled === 1;
      let deal: DealKind = null;
      if (!cancelled) {
        const k = keyOf(x.contract_date, x.amount_10k_won, x.exclusive_area_m2, floor);
        deal = factDeal.get(k)?.shift() ?? recentDeal.get(k)?.shift() ?? null;
      }
      out.push({ d: x.contract_date, p: x.amount_10k_won, m2: x.exclusive_area_m2, floor, cancelled, deal });
      if (x.contract_date > last) last = x.contract_date;
    }
  }
  // 원본 끝 날짜보다 늦은 사실 파일 거래(사실 파일이 더 늦게 받은 자료일 때)
  for (const x of facts) if (x[0] > last) out.push(fromFacts(x));
  return out.sort((a, b) => b.d.localeCompare(a.d) || b.p - a.p);
}

// ── 구간·기간 ──

export function bandCounts(list: readonly TradePt[]): Map<TradeBand, number> {
  const m = new Map<TradeBand, number>();
  for (const t of list) if (!t.cancelled) m.set(bandOfM2(t.m2), (m.get(bandOfM2(t.m2)) ?? 0) + 1);
  return m;
}

/** 처음 고를 구간 = 해제 아닌 거래가 가장 많은 구간(같으면 작은 구간) */
export function firstBand(list: readonly TradePt[]): TradeBand | null {
  const c = bandCounts(list);
  let best: TradeBand | null = null;
  for (const b of TRADE_BANDS) if ((c.get(b.key) ?? 0) > 0 && (!best || (c.get(b.key) ?? 0) > (c.get(best) ?? 0))) best = b.key;
  return best;
}

export type Period = '1y' | '3y' | 'all';
export const PERIODS: readonly Period[] = ['1y', '3y', 'all'];

/** YYYY-MM에서 n개월 뺀 달 */
export function addMonths(ym: string, n: number): string {
  const [y, m] = ym.split('-').map(Number) as [number, number];
  const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
}

/** 기간 안 거래(기준 달 포함 12 · 36개월, 전체) */
export function inPeriod(list: readonly TradePt[], period: Period, asOfYm: string): TradePt[] {
  if (period === 'all') return [...list];
  const from = addMonths(asOfYm, period === '1y' ? -11 : -35);
  return list.filter((t) => t.d.slice(0, 7) >= from);
}

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const h = s.length >> 1;
  return s.length % 2 ? s[h]! : (s[h - 1]! + s[h]!) / 2;
};

/** 중위값에 들어가는 거래 = 해제·직거래 뺌(D619) */
export const countsForMedian = (t: TradePt): boolean => !t.cancelled && t.deal !== 'direct';

export interface MonthRow {
  ym: string;
  /** 해제 아닌 거래 건수(막대) */
  n: number;
  /** 월 중위값(만 원) — 중위값에 넣을 거래가 없으면 null */
  med: number | null;
}

/** 첫 달 ~ 끝 달(asOf)까지 빈 달 포함 월별 줄 */
export function monthRows(list: readonly TradePt[], asOfYm: string, fromYm?: string): MonthRow[] {
  const start = fromYm ?? list.reduce((a, t) => (t.d.slice(0, 7) < a ? t.d.slice(0, 7) : a), asOfYm);
  const by = new Map<string, TradePt[]>();
  for (const t of list) {
    const ym = t.d.slice(0, 7);
    by.set(ym, [...(by.get(ym) ?? []), t]);
  }
  const rows: MonthRow[] = [];
  for (let ym = start; ym <= asOfYm; ym = addMonths(ym, 1)) {
    const l = by.get(ym) ?? [];
    const use = l.filter(countsForMedian).map((t) => t.p);
    rows.push({ ym, n: l.filter((t) => !t.cancelled).length, med: use.length ? median(use) : null });
  }
  return rows;
}

export type Summary =
  | { kind: 'ok'; med: number; n: number; change: number | null }
  | { kind: 'none'; last: TradePt | null };

/** 최근 3개월(기준 달 포함) 중위값 · 건수 · 그 앞 3개월 대비 변화(%, 소수 한 자리) */
export function summaryOf(list: readonly TradePt[], asOfYm: string): Summary {
  const from = addMonths(asOfYm, -2);
  const prevFrom = addMonths(asOfYm, -5);
  const cur = list.filter((t) => countsForMedian(t) && t.d.slice(0, 7) >= from && t.d.slice(0, 7) <= asOfYm).map((t) => t.p);
  const prev = list.filter((t) => countsForMedian(t) && t.d.slice(0, 7) >= prevFrom && t.d.slice(0, 7) < from).map((t) => t.p);
  if (!cur.length) return { kind: 'none', last: list.find((t) => !t.cancelled) ?? null };
  const med = median(cur);
  const change = prev.length ? Math.round((med / median(prev) - 1) * 1000) / 10 : null;
  return { kind: 'ok', med, n: cur.length, change };
}

// ── 문구 ──

export const TRADE_COPY = {
  loading: '실거래 자료를 불러오고 있어요.',
  loadFail: '실거래 자료를 불러오지 못했어요.',
  none: '이 단지의 실거래 기록이 없어요.',
  bandsLabel: '전용면적 구간',
  periodsLabel: '기간',
  period: { '1y': '1년', '3y': '3년', all: '전체' } satisfies Record<Period, string>,
  summary: (won: string) => `최근 3개월 중위 거래가 ${won}`,
  summaryMeta: (n: number, change: number | null) => `거래 ${n}건${change === null ? '' : ` · 전 3개월보다 ${change > 0 ? '+' : ''}${change}%`}`,
  noRecent: '최근 3개월 거래가 없어요.',
  lastTrade: (d: string, won: string) => `마지막 거래 ${d.replace(/-/g, '.')} · ${won}`,
  meta: (asOf: string, fetched: string) => `기준 ${asOf.replace('-', '.')} · 자료일 ${fetched.replace(/-/g, '.')}`,
  source: '국토교통부 실거래가 신고 자료(계약일 기준)예요. 해제·정정될 수 있어요.',
  sourceLabel: '실거래 자료 출처',
  legendTitle: '그래프 보는 법',
  legend: (hasCancel: boolean, onlyRecent: boolean) => [
    '선은 달마다 거래가의 가운데 값이에요. 해제·직거래는 빼고 셌어요.',
    '점 하나가 거래 한 건이에요. 세모는 직거래예요.',
    hasCancel ? '빈 원은 해제된 거래예요.' : '이 단지는 해제된 거래 기록이 자료에 없어요.',
    onlyRecent ? '이 단지는 최근 3년 자료만 있어요.' : '직거래 표시는 최근 3년 거래에만 있어요.',
    '막대는 달마다 거래 건수예요.',
  ],
  chartLabel: (summary: string) => `실거래가 그래프 · ${summary}`,
  tableTitle: '최근 거래',
  cols: ['계약일', '면적', '층', '금액', '거래 방식'] as const,
  /** DS14-B B-pre(D629) '면적' 옆 ⓘ — 평 표시가 전용 기준이라는 DS12-C0 규칙(plainGroups.pyeongNote)과 같은 말 */
  areaHelpTitle: '면적 기준',
  areaHelp: ['전용면적이에요.', '평수는 전용면적 기준이에요.'],
  deal: { direct: '직거래', broker: '중개거래', unknown: '확인 불가 ?' },
  cancelled: '해제',
  more: (n: number) => `더보기 (${n}건 더)`,
  floor: (f: number | null) => (f === null ? '확인 불가 ?' : `${f}층`),
  tip: (t: TradePt, deal: string) => `${t.d.replace(/-/g, '.')} · ${t.m2}㎡ · ${t.floor === null ? '층 확인 불가' : `${t.floor}층`} · ${wonFull(t.p)} · ${t.cancelled ? '해제' : deal}`,
  head: (dong: string, type: string, year: number | null) => [dong, type, year ? `${year}년 지음` : null].filter(Boolean).join(' · '),
} as const;

export const dealText = (t: TradePt): string => (t.deal === 'direct' ? TRADE_COPY.deal.direct : t.deal === 'broker' ? TRADE_COPY.deal.broker : TRADE_COPY.deal.unknown);
