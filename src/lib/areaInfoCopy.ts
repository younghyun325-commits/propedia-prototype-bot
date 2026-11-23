/**
 * P44 단지 카드 '평형 정보' 문구 한 곳(D100~D103). 사실만 쓴다 — 순위·추천·"많이 팔린" 같은 말, 평 환산 숫자(㎡ ÷ 3.3)를 쓰지 않는다.
 * 평형대 이름은 AREA_BAND_LABEL, K-apt 구간 이름은 config/areaInfo.ts KAPT_BUCKETS.
 */
import { AREA_BAND_LABEL, type AreaBand } from '../engine/areaBand';
import { sortBands } from '../engine/areaInfo';
import type { AreaRow } from '../data/complexAreas';
import { FILLED_SOURCES } from './dashCopy';

export const AREA_INFO_COPY = {
  title: '평형 정보',
  loading: '불러오는 중이에요.',
  loadFail: '평형 자료를 불러오지 못했어요.',
  retry: '다시 시도',
  empty: '이 단지는 최근 3년 거래와 세대 구성 자료가 없어요.',
  tradedHead: '거래된 전용면적',
  noTrades: '최근 3년 거래된 면적이 없어요.',
  more: '더 보기',
  less: '접기',
  myBand: '내 평형대',
  kaptHead: '전용면적별 세대수',
  /** D101 구간 경계·기준이 평형대와 다르고 원문 대조 전(자료 이름은 바로 아래 출처 줄) */
  kaptNote: '이 구간은 평형대와 경계가 달라요(원문 확인 전).',
  kaptMismatch: '네 구간 합이 세대수와 달라요(자료 그대로).',
  /** P44R D104 네 칸 합 0(empty) — 0세대 네 줄은 보이지 않는다 */
  kaptEmpty: '세대 구성 값이 비어 있어요(자료 그대로).',
  /** D104 unchecked: 네 줄 + 이 한 줄 */
  kaptUnchecked: '거래 자료가 없어 면적 기준을 맞춰 보지 못했어요.',
  /** D104 mismatch: 네 줄은 기본으로 접고 이 한 줄 + [자료 그대로 보기] */
  kaptBucketMismatch: '세대 구성 자료의 면적 구간이 거래된 전용면적과 맞지 않아요.',
  kaptShowRaw: '자료 그대로 보기',
  /** 지시 문장 "자료에 적힌 값 그대로예요."는 은마 펼친 상태가 121자(예산 120)라 줄였다(P44R 보고) */
  kaptRawNote: '자료 값 그대로예요.',
  supplyPending: '공급면적은 건축물대장 자료가 들어오면 보여 드려요.',
  /** 맨 아래 안내: "평형대는 {전용면적} 기준이에요." — 가운데 말은 <Term> */
  basisBefore: '평형대는 ',
  basisTerm: '전용면적',
  basisAfter: ' 기준이에요.',
} as const;

/** 'YYYY-MM' → 'YYYY.MM' */
export const dotMonth = (m: string): string => m.replace('-', '.');

/** 접힌 머리 한 줄(complexes.json area_bands = 매매가 있었던 평형대). 자료 파일을 받기 전에도 만든다 */
export function areaSummary(head: { bands: readonly string[]; kapt: boolean } | null): string | undefined {
  if (!head) return undefined;
  const bands = sortBands(head.bands);
  if (bands.length) {
    const names = bands.map((b) => AREA_BAND_LABEL[b]);
    return `매매된 평형대 ${names.length >= 3 ? `${names[0]}~${names[names.length - 1]}` : names.join('·')}`;
  }
  return head.kapt ? '최근 3년 매매 없음' : undefined;
}

export const areaRowName = (r: AreaRow): string => `전용 ${r.m2}㎡`;
export const areaRowCounts = (r: AreaRow): string => `매매 ${r.sale.toLocaleString('ko-KR')} · 전월세 ${r.rent.toLocaleString('ko-KR')}`;
export function areaRowLast(r: AreaRow): string | null {
  const m = [r.last_sale, r.last_rent].filter((x): x is string => !!x).sort().pop();
  return m ? `마지막 ${dotMonth(m)}` : null;
}

export const tradeSourceLine = (period: { from: string; to: string }) => ({
  before: '국토교통부 실거래가 · ',
  data: `${dotMonth(period.from)}~${dotMonth(period.to)}`,
  after: ' · 해제 거래 제외',
});
export const kaptSourceLine = (fetchedAt: string | null) => ({
  before: '공동주택 기본 정보 · 받은 날 ',
  data: fetchedAt ? fetchedAt.slice(0, 10).replace(/-/g, '.') : '—',
});

export const householdsText = (n: number): string => `${n.toLocaleString('ko-KR')}세대`;

/**
 * D103 '내 평형대': 조건 프로필의 평형대 칸이 사람·AI가 채운 값(기본값·해당 없음이 아님)이고 집 종류에 아파트가 있을 때만.
 * 판정은 바꾸지 않는다(표시만).
 */
export function myAreaBands(
  field: { value: unknown; source: string; na?: boolean } | undefined,
  assetTypes: readonly string[],
): AreaBand[] {
  if (!field || field.na || !FILLED_SOURCES.includes(field.source)) return [];
  if (!assetTypes.includes('apartment')) return [];
  const v = field.value;
  const list = Array.isArray(v) ? v : typeof v === 'string' ? [v] : [];
  return sortBands(list.filter((x): x is string => typeof x === 'string'));
}
