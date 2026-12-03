/**
 * DS5-1 A 가격 표기 한 곳(D448) — 카드·찜·고른 카드·지도 핀·상세가 모두 이 함수만 쓴다.
 * 첫 줄 = 최근 실거래가(마스터 summary.trade_recent — 사실 trade.{band}.recent.1·count_12m·range_12m 그대로, 화면은 다시 계산하지 않음).
 *  - 평형대: 사용자가 고른 평형(엔진 fitAreas) 중 거래가 있는 첫 평형 → 없으면 가장 최근 거래 평형.
 *  - 최근 1년 2건 이상이면 범위("11억 8천 ~ 12억 5천" + "최근 1년 n건"), 1건이면 그 값("12억 3,000만 원" + "84㎡ · 2026년 10월 거래").
 *  - 거래가 없으면 "거래 기록이 없어요" + 확인 불가 ?.
 * 둘째 줄 = 추정 시세(이미 계산·허용된 summary.est p50만 — 새 추정 계산 없음). 공공 가격 단위값은 쓰지 않는다(H-67).
 * 사용자의 예산 값은 받지 않는다(화면 정렬·표시만).
 */
import type { MasterRow } from '../../../data/complexMaster';
import { bandName } from '../../../engine/shared/bandNames';
import { PRICE_GAP_TEXT } from '../../../domain/priceGap';

export interface RecentTrade {
  band: string;
  /** 가장 최근 계약일(YYYY-MM-DD) */
  d: string;
  /** 그 가격(만 원) */
  p: number;
  m2: number;
  /** 최근 12개월 건수 */
  n: number;
  lo?: number;
  hi?: number;
  /** DS5-3 A(D486) 최근 1년이 아니라 1~3년 전 거래(마스터 trade_last) — 몇 년 전 */
  ago?: number;
}

/** DS5-3 A 최근 1년 거래가 없을 때 1~3년 안 가장 최근 매매(마스터 trade_last 그대로). 고른 평형 → 없으면 가장 최근 */
export function lastTrade(row: MasterRow | undefined, prefer: readonly string[] = []): RecentTrade | null {
  const tl = row?.summary.trade_last;
  if (!tl) return null;
  const of = (b: string, t: { d: string; p: number; m2: number; y: number }): RecentTrade => ({ band: b, d: t.d, p: t.p, m2: t.m2, n: 1, ago: t.y });
  for (const b of prefer) {
    const t = tl[b];
    if (t) return of(b, t);
  }
  let best: RecentTrade | null = null;
  for (const [b, t] of Object.entries(tl)) if (!best || t.d > best.d || (t.d === best.d && t.p > best.p)) best = of(b, t);
  return best;
}

/** 카드 첫 줄 거래 = 최근 1년 → 없으면 1~3년 안(DS5-3) */
export const cardTrade = (row: MasterRow | undefined, prefer: readonly string[] = []): RecentTrade | null => recentTrade(row, prefer) ?? lastTrade(row, prefer);

/** 고른 평형(fitAreas) 중 거래가 있는 첫 평형 → 없으면 가장 최근 거래 */
export function recentTrade(row: MasterRow | undefined, prefer: readonly string[] = []): RecentTrade | null {
  const tr = row?.summary.trade_recent;
  if (!tr) return null;
  for (const b of prefer) {
    const t = tr[b];
    if (t) return { band: b, ...t };
  }
  let best: RecentTrade | null = null;
  for (const [b, t] of Object.entries(tr)) if (!best || t.d > best.d || (t.d === best.d && t.p > best.p)) best = { band: b, ...t };
  return best;
}

const fmt = (n: number) => n.toLocaleString('ko-KR');

/** 만 원 → "12억 3,000만 원"·"12억 원"·"9,500만 원" */
export function wonFull(man: number): string {
  if (!Number.isFinite(man) || man <= 0) return '';
  const m = Math.round(man);
  const eok = Math.floor(m / 10000);
  const rest = m % 10000;
  if (eok === 0) return `${fmt(rest)}만 원`;
  return rest ? `${fmt(eok)}억 ${fmt(rest)}만 원` : `${fmt(eok)}억 원`;
}

/** 만 원 → 천만 단위 "11억 8천"·"12억"·"9천만" (범위 표기) */
export function wonShort(man: number): string {
  if (!Number.isFinite(man) || man <= 0) return '';
  const chun = Math.round(man / 1000);
  const eok = Math.floor(chun / 10);
  const c = chun % 10;
  if (eok === 0) return `${c}천만`;
  return c ? `${fmt(eok)}억 ${c}천` : `${fmt(eok)}억`;
}

/** 지도 핀 "12.3억"·"9,500만" */
export function wonPin(man: number): string {
  if (!Number.isFinite(man) || man <= 0) return '';
  if (man < 10000) return `${fmt(Math.round(man))}만`;
  const t = Math.round(man / 1000) / 10;
  return `${Number.isInteger(t) ? fmt(t) : t.toFixed(1)}억`;
}

export interface PriceView {
  /** 큰 글씨 첫 줄 — 없으면 null("거래 기록이 없어요") */
  main: string | null;
  /** 작은 글씨 보조 줄 */
  meta: string | null;
  /** 둘째 줄 추정 시세(이미 있는 값만) */
  estimate: string | null;
  trade: RecentTrade | null;
  /** DS5-3 첫 줄이 1~3년 전 거래(연한 글씨) */
  old: boolean;
  /** DS5-3 거래가 하나도 없을 때 까닭 문장(마스터 price_gap) — 있으면 "거래 기록이 없어요" 대신 */
  gap: string | null;
}

export const PRICE_COPY = {
  none: '거래 기록이 없어요',
  meta1: (m2: number, d: string) => `${Math.round(m2)}㎡ · ${Number(d.slice(0, 4))}년 ${Number(d.slice(5, 7))}월 거래`,
  /** DS5-3 A 1~3년 전 거래 보조 줄 "84㎡ · 2024년 3월 거래 · 2년 전" */
  metaOld: (m2: number, d: string, y: number) => `${Math.round(m2)}㎡ · ${Number(d.slice(0, 4))}년 ${Number(d.slice(5, 7))}월 거래 · ${y}년 전`,
  metaN: (n: number) => `최근 1년 ${fmt(n)}건`,
  range: (a: string, b: string) => `${a} ~ ${b}`,
  /** DS5-2 P0-4: 배지 "추정"과 글 "추정"이 겹쳐 보여 배지를 빼고 글 하나로 */
  estimate: (a: string) => `추정 시세 약 ${a}`,
};

export function priceView(row: MasterRow | undefined, prefer: readonly string[] = []): PriceView {
  const trade = cardTrade(row, prefer);
  let main: string | null = null;
  let meta: string | null = null;
  if (trade?.ago !== undefined) {
    main = wonFull(trade.p);
    meta = PRICE_COPY.metaOld(trade.m2, trade.d, trade.ago);
  } else if (trade) {
    if (trade.n >= 2 && trade.lo !== undefined && trade.hi !== undefined && wonShort(trade.lo) !== wonShort(trade.hi)) {
      main = PRICE_COPY.range(wonShort(trade.lo), wonShort(trade.hi));
      meta = PRICE_COPY.metaN(trade.n);
    } else {
      main = wonFull(trade.p);
      meta = PRICE_COPY.meta1(trade.m2, trade.d);
    }
  }
  const band = trade?.band ?? prefer.find((b) => row?.summary.est?.[b]?.p50) ?? null;
  const p50 = band ? row?.summary.est?.[band]?.p50 : null;
  const gapKey = trade ? null : (row?.summary.price_gap ?? null);
  return { main, meta, estimate: p50 ? PRICE_COPY.estimate(wonPin(p50)) : null, trade, old: trade?.ago !== undefined, gap: gapKey ? PRICE_GAP_TEXT[gapKey] : null };
}

/** 지도 핀 글(최근 실거래가 짧게) — 없으면 null */
export function pinPriceOf(row: MasterRow | undefined, prefer: readonly string[] = []): string | null {
  const t = recentTrade(row, prefer);
  return t ? wonPin(t.p) || null : null;
}

/** 정렬용 대표 가격(만 원) — 없으면 null */
export const sortPriceOf = (row: MasterRow | undefined, prefer: readonly string[] = []): number | null => cardTrade(row, prefer)?.p ?? null;

/** 평수별 최근 거래 줄(상세 — 개조식 3줄까지) */
export function tradeLines(row: MasterRow | undefined): { band: string; label: string; text: string }[] {
  const tr = row?.summary.trade_recent;
  if (!tr) return [];
  return Object.entries(tr)
    .sort((a, b) => (a[1].d < b[1].d ? 1 : -1))
    .map(([b, t]) => ({ band: b, label: bandName(b), text: `${wonFull(t.p)} · ${PRICE_COPY.meta1(t.m2, t.d)}` }));
}

/**
 * 상세 "자세히"의 최근 거래(사실 trade.{band}.recent.N 그대로 — 계약일이 늦은 순, 최대 n건).
 * 한 줄 "2026.10.31 · 77㎡ · 31억 9,000만 원"(더보기 줄 한도 안 — 층은 넣지 않음).
 */
export function recentTrades(facts: { facts: readonly { id: string; value: unknown }[] } | null, n: number): string[] {
  if (!facts) return [];
  const rows: { d: string; m2: number; p: number }[] = [];
  for (const f of facts.facts) {
    if (!/^trade\.[^.]+\.recent\.\d+$/.test(f.id)) continue;
    const v = f.value as { contract_date?: unknown; area_m2?: unknown; price_man?: unknown } | null;
    if (v && typeof v.contract_date === 'string' && typeof v.area_m2 === 'number' && typeof v.price_man === 'number') rows.push({ d: v.contract_date, m2: v.area_m2, p: v.price_man });
  }
  return rows
    .sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : b.p - a.p))
    .slice(0, n)
    .map((r) => `${r.d.replace(/-/g, '.')} · ${Math.round(r.m2)}㎡ · ${wonFull(r.p)}`);
}
