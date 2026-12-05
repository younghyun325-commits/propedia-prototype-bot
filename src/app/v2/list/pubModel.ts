/**
 * DS14-B 사이드바 '공시가격' 탭 순수 규칙(D630~D633) — 화면·시험이 같이 씀.
 *  - 공동주택 공시가격: complex-pubprice-trend.json(build:pubprice-trend) — 평형 칩별 최근 10년 **중위값**(원)만. 호 단위·㎡당·평당 값은 자료에도 화면에도 없음(H-67 기본값 D630).
 *  - 땅 공시지가: complex-land-price.json(P58, 서울 열린데이터광장 OA-1180 개별공시지가) 단지 대표 필지 하나의 ㎡당 값(공개 열람 자료라 허용).
 *  - 변동률은 이 파일 한 곳(전년 값이 있을 때만, 소수 첫째 자리).
 */
import type { TradeBand } from './tradeModel';
import { wonFull } from './priceView';

/** 공시가격 추이 파일 모양 */
export interface PubTrendFile {
  version: 1;
  unit: '원';
  source: string;
  basis: 'median_by_band_min5';
  /** 칸 순서(오래된 해 → 최근 해) */
  years: number[];
  /** 실제로 받은 해 */
  fetched_years: number[];
  /** cx_id → 칩 → 해마다 중위값(원, 없으면 null) */
  complexes: Record<string, Partial<Record<TradeBand, (number | null)[]>>>;
}

/** 땅 공시지가 파일에서 쓰는 부분(P58 complex-land-price.json) */
export interface LandFileLite {
  complexes: Record<string, { rep_pnu: string | null; pnus: string[] }>;
  parcels: Record<string, { year: number; price_per_m2: number }[]>;
}

export interface YearPoint {
  year: number;
  /** 원 */
  value: number | null;
}

/** 전년보다 몇 % — 둘 다 있을 때만(소수 첫째 자리) */
export function changePct(cur: number | null | undefined, prev: number | null | undefined): number | null {
  if (!cur || !prev) return null;
  return Math.round(((cur - prev) / prev) * 1000) / 10;
}

/** 가장 최근 값이 있는 해와 그 전년 대비 변동률 */
export function latestOf(points: readonly YearPoint[]): { year: number; value: number; change: number | null } | null {
  for (let i = points.length - 1; i >= 0; i--) {
    const p = points[i]!;
    if (p.value === null) continue;
    const prev = points[i - 1];
    return { year: p.year, value: p.value, change: prev && prev.year === p.year - 1 ? changePct(p.value, prev.value) : null };
  }
  return null;
}

/** 단지 한 칩의 연도별 중위값 */
export function pubPoints(file: PubTrendFile | null, cxId: string, band: TradeBand | null): YearPoint[] {
  const row = band ? file?.complexes[cxId]?.[band] : undefined;
  return (file?.years ?? []).map((year, i) => ({ year, value: row?.[i] ?? null }));
}

/** 공시가격 자료가 있는 칩(값이 한 해라도 있는 칩) */
export function pubBands(file: PubTrendFile | null, cxId: string): TradeBand[] {
  const c = file?.complexes[cxId];
  return c ? (Object.keys(c) as TradeBand[]).filter((k) => c[k]!.some((v) => v !== null)) : [];
}

/** 땅 공시지가 최근 n년(대표 필지 하나) */
export function landPoints(file: LandFileLite | null, cxId: string, lastYear: number, n = 10): { pnu: string | null; points: YearPoint[] } {
  const pnu = file?.complexes[cxId]?.rep_pnu ?? null;
  const rows = pnu ? (file?.parcels[pnu] ?? []) : [];
  const by = new Map(rows.map((r) => [r.year, r.price_per_m2]));
  return { pnu, points: Array.from({ length: n }, (_, i) => lastYear - n + 1 + i).map((year) => ({ year, value: by.get(year) ?? null })) };
}

/** 원 → "24억 1,000만 원" */
export const wonOf = (won: number): string => wonFull(won / 10000);

export const PUB_COPY = {
  basis: '매년 1월 1일 기준',
  sourceTitle: '공시가격 자료 출처',
  sourceBullets: (pubSource: string) => [`공동주택 공시가격: ${pubSource}이에요.`, '땅 공시지가: 서울 열린데이터광장 개별공시지가(OA-1180)예요.', '같은 평형 호들의 가운데 값(중위)이에요. 5호보다 적으면 비워요.'],
  meaningTitle: '공시가격이란',
  meaning: ['공시가격은 세금을 매기는 기준 가격이에요.', '거래 가격과 달라요.'],
  bandHead: (band: string) => `${band} 공시가격(중위)`,
  yearValue: (year: number, won: string) => `${year}년 ${won}`,
  change: (pct: number) => `전년보다 ${pct > 0 ? '+' : ''}${pct}%`,
  noChange: '전년 값이 없어요',
  bandNone: '이 평형은 공시가격 자료가 없어요.',
  tradeMedian: (won: string) => `같은 평형 최근 거래 중위값 ${won}`,
  landHead: (lot: string | null) => (lot ? `땅 공시지가 (${lot})` : '땅 공시지가'),
  landValue: (year: number, won: string) => `${year}년 ㎡당 ${won}`,
  /** 머리 "땅 공시지가"가 바로 위라 짧게 */
  landNone: '이 땅의 자료가 없어요.',
  none: '공시가격 자료를 찾지 못했어요.',
  /** 공시가격 열람 사이트(국토교통부 부동산 공시가격 알리미 — .go.kr 주소가 없어 공식 열람 사이트 주소, D632) */
  openSite: '공시가격 알리미에서 보기',
  openSiteUrl: 'https://www.realtyprice.kr',
  officetel: '오피스텔은 국세청 기준시가가 적용돼요.',
  officetelLink: '홈택스에서 보기',
  officetelUrl: 'https://www.hometax.go.kr',
  loading: '자료를 불러오고 있어요.',
  loadFail: '자료를 불러오지 못했어요.',
  chartLabel: (what: string, line: string) => `${what} 연도별 그래프 · ${line}`,
  chartPub: '공시가격 중위값',
  chartLand: '땅 공시지가',
} as const;
