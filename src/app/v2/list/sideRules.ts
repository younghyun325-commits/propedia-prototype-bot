/**
 * DS14-A(D620·D624) 단지 사이드바 규칙 한 곳 — 처음 여는 탭 · 확인 요청 1단계 머리줄이 같은 자료 함수(마스터 trade_recent · priceView)를 읽는다.
 * "최근 3개월" = 실거래 자료 기준 달(마스터 data_as_of.trades · officetel_trades)을 포함한 3개월. 사용자 돈 값은 받지 않는다.
 */
import type { MasterRow } from '../../../data/complexMaster';
import { priceView } from './priceView';

export type SideTab = 'sum' | 'trade' | 'pub';
export const SIDE_TABS: readonly SideTab[] = ['sum', 'trade', 'pub'];
/** 주소 칸 이름(`?t=trade`) — 요약은 칸 없음 */
export const SIDE_TAB_PARAM = 't';

/** 실거래 자료 기준 달(YYYY-MM) — 단지 종류별 */
export function tradesAsOf(asOf: Record<string, string | null> | undefined, type: MasterRow['type'] | undefined): string | null {
  const v = asOf?.[type === 'officetel' ? 'officetel_trades' : 'trades'];
  return v && /^\d{4}-\d{2}/.test(v) ? v.slice(0, 7) : null;
}

const minus2 = (ym: string): string => {
  const [y, m] = ym.split('-').map(Number) as [number, number];
  const t = y * 12 + (m - 1) - 2;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
};

/** 기준 달 포함 최근 3개월 안 매매가 있는지(마스터 trade_recent — 평형대 모두) */
export function hasTradeIn3m(row: MasterRow | undefined, asOfYm: string | null): boolean {
  if (!row || !asOfYm) return false;
  const from = minus2(asOfYm);
  return Object.values(row.summary.trade_recent ?? {}).some((t) => t.d.slice(0, 7) >= from && t.d.slice(0, 7) <= asOfYm);
}

/** D620 → DS14-B B2(D631) 처음 탭: 최근 3개월 거래(해제 제외 — 마스터 trade_recent)가 있으면 요약, 없으면 공시가격 */
export function initialSideTab(row: MasterRow | undefined, asOfYm: string | null): SideTab {
  // 자료 기준 달을 모르면(자료를 받기 전 등) 요약부터
  if (!row || !asOfYm) return 'sum';
  return hasTradeIn3m(row, asOfYm) ? 'sum' : 'pub';
}

export function parseSideTab(v: string | null): SideTab | null {
  return v === 'trade' || v === 'pub' || v === 'sum' ? v : null;
}

export const NO_RECENT_TRADE = '최근 거래 없음';

/** 사이드바 틀 문구(탭 · 닫기 · 시트 손잡이) — 실거래가 탭 문구는 tradeModel(탭을 열 때 받음) */
export const SIDE_COPY = {
  tabs: { sum: '요약', trade: '실거래가', pub: '공시가격' } satisfies Record<SideTab, string>,
  tabsLabel: '단지 정보 보기',
  close: '단지 정보 닫기',
  grow: '크게 보기',
  shrink: '작게 보기',
  loading: '자료를 불러오고 있어요.',
  /** B2(D631) 거래가 없어 공시가격 탭을 먼저 열었을 때 탭 위 한 줄(DS14-C 전까지) */
  firstPub: '최근 3개월 거래가 없어서 공시가격을 먼저 보여 드려요.',
} as const;

/** D624 확인 요청 1단계 머리줄 = 동 · 가격(요약 탭 머리와 같은 priceView 첫 줄), 최근 3개월 거래가 없으면 "최근 거래 없음" */
export function complexHeadLine(row: MasterRow | undefined, prefer: readonly string[], asOfYm: string | null): { dong: string | null; price: string } {
  const main = hasTradeIn3m(row, asOfYm) ? priceView(row, prefer).main : null;
  return { dong: row?.dong_name ?? null, price: main ?? NO_RECENT_TRADE };
}
