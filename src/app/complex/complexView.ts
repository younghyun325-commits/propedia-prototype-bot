/**
 * A07 단지 상세 화면 규칙(순수). 값은 단지 사실 파일(engine/facts — D283, 카드와 같은 파일)과 마스터 요약 칸 그대로 — 새로 계산하지 않는다.
 * 실거래 차트 자료는 사실 `trade.{band}.sales_36m`(해제·직거래 제외 36개월 매매, 리스트 가격 기준과 같은 기록)을 기존 차트 부품(AptChart)의 모양으로만 옮긴다
 * (월 중앙값 = engine/stats median — 기존 통계 함수).
 */
import type { Fact } from '../../engine/facts/types';
import type { MasterRow } from '../../data/complexMaster';
import { BAND_NAME } from '../../engine/shared/bandNames';
import { median } from '../../engine/stats';
import { COMPUTE_FNS } from '../../engine/explain/spec';
import { PRO_PREFIX } from '../../config/home';
import { haversineM } from '../../engine/geoDistance';
import { toFitColor, type ListupColor } from '../../engine/listup/color';
import type { ListupMoney, ListupResult } from '../../engine/listup/types';
import type { Trades } from '../../features/map/api/market';

export const factOf = (facts: readonly Fact[] | null, id: string): Fact | null => facts?.find((f) => f.id === id) ?? null;
export const okFact = (facts: readonly Fact[] | null, id: string): Fact | null => {
  const f = factOf(facts, id);
  return f && f.status === 'ok' && f.value !== null ? f : null;
};

const BAND_ORDER = Object.keys(BAND_NAME);

/** 이 단지의 평형대(추정·실거래·전월세·공시가격 사실 또는 마스터 요약에 있는 것), 평형대 표 순서 */
export function bandsOf(facts: readonly Fact[] | null, row: MasterRow): string[] {
  const set = new Set<string>();
  for (const b of Object.keys(row.summary.est ?? {})) set.add(b);
  for (const b of Object.keys(row.summary.trades_36m ?? {})) set.add(b);
  for (const f of facts ?? []) {
    const m = /^(?:price\.est|trade|rent|pub_price)\.([^.]+)(?:\.|$)/.exec(f.id);
    if (m && m[1] !== 'year' && BAND_NAME[m[1]!]) set.add(m[1]!);
  }
  return BAND_ORDER.filter((b) => set.has(b));
}

/** 기본 평형대: 맞는 평형대 첫 번째 → 공시가격 호 수(세대 수)가 가장 많은 평형대 → 첫 평형대 */
export function defaultArea(bands: readonly string[], fitAreas: readonly string[], facts: readonly Fact[] | null): string | null {
  const fit = fitAreas.find((a) => bands.includes(a));
  if (fit) return fit;
  let best: { b: string; n: number } | null = null;
  for (const b of bands) {
    const n = factOf(facts, `pub_price.${b}`)?.n ?? 0;
    if (n > 0 && (!best || n > best.n)) best = { b, n };
  }
  return best?.b ?? bands[0] ?? null;
}

type Sale = readonly [string, number];
export function salesOf(facts: readonly Fact[] | null, band: string): Sale[] {
  const f = okFact(facts, `trade.${band}.sales_36m`);
  return Array.isArray(f?.value) ? (f.value as unknown as Sale[]).filter((x) => Array.isArray(x) && typeof x[0] === 'string' && typeof x[1] === 'number') : [];
}

/** 기존 실거래 차트 부품(AptChart) 모양으로 — 월별 중앙값·건수(빈 달 포함은 차트가 만듦) + 점 */
export function chartData(sales: readonly Sale[], band: string, source: string): Trades | null {
  if (!sales.length) return null;
  const byMonth = new Map<string, number[]>();
  for (const [d, p] of sales) {
    const ym = d.slice(0, 7);
    byMonth.set(ym, [...(byMonth.get(ym) ?? []), p]);
  }
  const months = [...byMonth.keys()].sort();
  return {
    id: band,
    band,
    from: months[0] ?? null,
    as_of: null,
    monthly: months.map((ym) => ({ ym, median_amount: median(byMonth.get(ym)!), count: byMonth.get(ym)!.length })),
    points: [...sales].sort((a, b) => a[0].localeCompare(b[0])).map(([d, p]) => ({ contract_date: d, amount_10k_won: p, is_cancelled: 0, exclusive_area_m2: null, floor: null })),
    recent: [],
    source,
    fetched_on: null,
  };
}

/** 월별 표(표로 보기 — 그림과 같은 자료) */
export function monthTable(t: Trades): { ym: string; median: number | null; count: number }[] {
  return t.monthly.map((m) => ({ ym: m.ym, median: m.median_amount, count: m.count }));
}

/** 최근 5건: 계약일·금액은 36개월 기록, 층은 최근 거래 사실(recent.n)과 같은 줄일 때만 */
export function recentRows(facts: readonly Fact[] | null, band: string): { ym: string; floor: number | null; price: number }[] {
  const sales = [...salesOf(facts, band)].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 5);
  const rec = [1, 2, 3].map((i) => okFact(facts, `trade.${band}.recent.${i}`)?.value as { contract_date: string; floor: number | null; price_man: number } | undefined);
  return sales.map(([d, p], i) => {
    const r = rec[i];
    return { ym: d.slice(0, 7), floor: r && r.contract_date === d && r.price_man === p ? r.floor : null, price: p };
  });
}

export function rentOf(facts: readonly Fact[] | null, band: string): { jeonse: number | null; wolse: { deposit_man: number; monthly_man: number; contract_date: string } | null; asOf: string | null } {
  const j = okFact(facts, `rent.${band}.jeonse_median`);
  const w = okFact(facts, `rent.${band}.recent`);
  return {
    jeonse: typeof j?.value === 'number' ? j.value : null,
    wolse: w ? (w.value as unknown as { deposit_man: number; monthly_man: number; contract_date: string }) : null,
    asOf: j?.as_of ?? w?.as_of ?? null,
  };
}

/** 공시가격 평형대 중앙값(원) — 호 수 5 미만이면 값 없이(호 단위 값은 없음) */
export const PUB_MIN_N = 5;
export function pubRows(facts: readonly Fact[] | null, bands: readonly string[]): { band: string; won: number | null; n: number | null }[] {
  return bands
    .map((b) => ({ b, f: factOf(facts, `pub_price.${b}`) }))
    .filter((x) => x.f)
    .map(({ b, f }) => ({ band: b, won: f!.status === 'ok' && typeof f!.value === 'number' && (f!.n ?? 0) >= PUB_MIN_N ? f!.value : null, n: f!.n ?? null }));
}

/**
 * 기존 투자 지도(`/pro` 대시보드)에서 이 단지를 연 주소 — 대시보드가 받는 `d`(동)·`sel=cx:`(P39·P48 focusComplex 주소 규칙) 그대로.
 * 개인 값은 넣지 않는다.
 */
export function proHrefFor(row: Pick<MasterRow, 'cx_id' | 'bjd_code'>): string {
  const q: string[] = [];
  if (/^\d{10}$/.test(row.bjd_code)) q.push(`d=${row.bjd_code}`);
  if (/^[A-Za-z0-9:._-]{1,64}$/.test(row.cx_id)) q.push(`sel=cx:${row.cx_id}`);
  return `${PRO_PREFIX}${q.length ? `?${q.join('&')}` : ''}`;
}

/** A07-2 주변 중개사무소 최대 수 · 미니 지도 주변 반경(직선 m) */
export const BROKERS_MAX = 10;
export const NEARBY_M = 2000;

/** A07-2 미니 지도 점(이 단지 + 2km 안 **리스트에 있는** 단지, 새 흐름 색 toFitColor) */
export interface MiniPoint {
  urlId: string;
  name: string;
  lng: number;
  lat: number;
  color: ListupColor;
  self?: boolean;
}
export function miniPoints(row: MasterRow, rows: ReadonlyMap<string, MasterRow>, result: ListupResult | null, money: ListupMoney | null): MiniPoint[] {
  if (!row.center) return [];
  const self = result?.items.find((x) => x.cx_id === row.cx_id) ?? result?.excluded.find((x) => x.cx_id === row.cx_id) ?? null;
  const out: MiniPoint[] = [{ urlId: row.url_id, name: row.name, lng: row.center.lng, lat: row.center.lat, color: self ? toFitColor(self, money) : 'gray', self: true }];
  for (const it of result?.items ?? []) {
    if (it.cx_id === row.cx_id) continue;
    const c = rows.get(it.cx_id)?.center;
    if (!c || haversineM(row.center.lng, row.center.lat, c.lng, c.lat) > NEARBY_M) continue;
    out.push({ urlId: it.url_id, name: it.name, lng: c.lng, lat: c.lat, color: toFitColor(it, money) });
  }
  return out;
}

/** 준공 후 n년(지난 해 수 — 설명 문장 T09와 같은 셈, A07-0 D311) */
export function yearsSinceApproved(approvedYm: string | null, today: string): number | null {
  const n = COMPUTE_FNS.yearsSince(approvedYm, today);
  return n !== null && n >= 0 ? n : null;
}
