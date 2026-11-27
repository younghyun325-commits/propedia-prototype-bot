/**
 * P58 단지 카드 '공시지가 추이' 문구·보기 도우미 한 곳(순수). 숫자는 원/㎡만(D208 — 평 환산·시세 비교·비율 없음),
 * 변동률은 숫자만(해석하는 말 없음), 목적별로 바꾸지 않는다(D209). 금지어 검사는 tests/p58-land-price-words.
 */
import type { LandPriceFile, LandPricePoint } from '../data/landPrice';

export const LAND_PRICE_COPY = {
  title: '공시지가 추이',
  unverified: '확인 전',
  unverifiedLabel: '공시지가 자료 확인 전',
  loading: '공시지가 자료를 불러오는 중이에요',
  loadFail: '자료를 불러오지 못했어요',
  retry: '다시 시도',
  noData: '자료 없음',
  noDataLine: '이 단지 필지의 공시지가 자료가 없어요.',
  noRepLine: '이 단지는 대표 지번이 없어 공시지가를 연결하지 않았어요.',
  /** 지시 3-5 고정 문장 */
  fixed: '공시지가는 세금·부담금 계산에 쓰는 정부 기준값이에요. 실제 거래 가격과는 달라요.',
  /** v3 5-5 아파트 필지 주의 */
  wholeLand: '단지 전체 땅 1㎡의 값이라 집 한 채 값과 달라요.',
  multi: '단지 안 필지마다 값이 다를 수 있어요.',
  latest: '최근 값',
  table: '연도별 값',
  colYear: '연도',
  colPrice: '원/㎡',
  colChange: '전년 대비',
  chartLabel: '연도별 공시지가 선 그래프(아래 표와 같은 값)',
  sourceFetched: '받은 날',
} as const;

/** '2026-01-01' → '2026년 1월 1일 기준' */
export function baseDateText(base: string): string {
  const [y, m, d] = base.split('-').map(Number);
  return `${y}년 ${m}월 ${d}일 기준`;
}

/** 원/㎡ 표기(예: 63,500,000원/㎡) */
export function wonPerM2(n: number): string {
  return `${n.toLocaleString('ko-KR')}원/㎡`;
}

/** 전년 대비 변동률(%) — 전년 값이 없으면(그 해 빠짐 포함) null. 소수 한 자리 반올림은 표시할 때만 */
export function changePct(prev: LandPricePoint | undefined, cur: LandPricePoint): number | null {
  if (!prev || prev.year !== cur.year - 1) return null;
  return (cur.price_per_m2 / prev.price_per_m2 - 1) * 100;
}

/** 변동률 글(숫자만): +3.2% · −1.0% · 0.0% · 값 없으면 '—' */
export function changeText(pct: number | null): string {
  if (pct === null) return '—';
  const r = Math.round(pct * 10) / 10;
  if (r === 0) return '0.0%';
  return `${r > 0 ? '+' : '−'}${Math.abs(r).toFixed(1)}%`;
}

export interface LandPriceView {
  status: 'no_rep' | 'no_data' | 'ok';
  repPnu: string | null;
  /** 단지 필지 수(대표 포함) */
  parcelCount: number;
  points: readonly LandPricePoint[];
  latest: LandPricePoint | null;
}

/** 단지 하나의 보기(대표 필지만 — 평균 내지 않음) */
export function landPriceViewOf(file: LandPriceFile, complexId: string): LandPriceView {
  const c = file.complexes[complexId];
  if (!c || !c.rep_pnu) return { status: 'no_rep', repPnu: null, parcelCount: c?.pnus.length ?? 0, points: [], latest: null };
  const points = file.parcels[c.rep_pnu] ?? [];
  if (!points.length) return { status: 'no_data', repPnu: c.rep_pnu, parcelCount: c.pnus.length, points: [], latest: null };
  return { status: 'ok', repPnu: c.rep_pnu, parcelCount: c.pnus.length, points, latest: points[points.length - 1]! };
}

/** 대표 필지 자료가 받은 마지막 해보다 일찍 끝나면 한 줄(D217 — 다른 필지로 바꾸지 않고 사실만) */
export function endedEarlyText(view: LandPriceView, yearTo: number): string | null {
  if (view.status !== 'ok' || !view.latest || view.latest.year >= yearTo) return null;
  return `이 필지 번호의 자료는 ${view.latest.year}년까지예요. 그 뒤 해 파일에는 이 필지 번호가 없어요.`;
}

/** 출처 줄(기관 · 데이터셋 · 이용 조건 · 받은 날) */
export function landPriceSourceLine(src: LandPriceFile['source']): string {
  return `${src.publisher} ${src.dataset_id} '${src.title}' · ${src.license} · ${LAND_PRICE_COPY.sourceFetched} ${src.fetched_on}`;
}
