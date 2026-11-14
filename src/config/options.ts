/** 입력 화면 선택지(라벨 텍스트). 규제 숫자는 넣지 않는다(규칙 값은 rules.json). */
import type { ScoreBand } from '../data/types';
import type { Homes, Region } from '../engine/types';

export type DealType = 'sale' | 'jeonse';
export type PropertyType = 'apt' | 'officetel' | 'villa' | 'house' | 'redevelopment';
export type SizeBand = '10' | '20' | '30' | '40+';
export type Rooms = '1' | '2' | '3' | '4+';
export type Job = 'employee_large' | 'employee_general' | 'self_employed' | 'no_income';
export type Tenure = 'lt3m' | '3to6m' | '6to12m' | 'gte1y';
export type CompareWith = 'deposit' | 'savings' | 'bluechip';

export interface Choice<V extends string> {
  value: V;
  label: string;
  description?: string;
  ready?: boolean;
  /** 준비 중일 때 툴팁(이유) */
  notReadyHint?: string;
}

export const DEAL_TYPES: Choice<DealType>[] = [
  { value: 'sale', label: '매매', description: '소유권을 넘겨받는 거래', ready: true },
  { value: 'jeonse', label: '전세', description: '보증금을 맡기는 임대차', ready: false },
];

export const PROPERTY_TYPES: Choice<PropertyType>[] = [
  { value: 'apt', label: '아파트', ready: true },
  {
    value: 'officetel',
    label: '오피스텔',
    ready: false,
    notReadyHint: '오피스텔은 대출 규칙 확인과 가격 추정 방식 준비 후 열어요',
  },
  { value: 'villa', label: '빌라·다세대', ready: false },
  { value: 'house', label: '단독·다가구', ready: false },
  { value: 'redevelopment', label: '재건축·재개발', ready: false },
];

export const SIZE_BANDS: Choice<SizeBand>[] = [
  { value: '10', label: '10평대' },
  { value: '20', label: '20평대' },
  { value: '30', label: '30평대' },
  { value: '40+', label: '40평대+' },
];

export const ROOMS: Choice<Rooms>[] = [
  { value: '1', label: '방 1개' },
  { value: '2', label: '방 2개' },
  { value: '3', label: '방 3개' },
  { value: '4+', label: '방 4개+' },
];

/** 관심 지역(시군구 코드). 지금은 강남구 데이터만 연결돼 있다. */
export const REGIONS: Choice<string>[] = [
  { value: '11680', label: '강남구', ready: true },
  { value: '11650', label: '서초구', ready: false },
  { value: '11710', label: '송파구', ready: false },
  { value: '11200', label: '성동구', ready: false },
  { value: '11440', label: '마포구', ready: false },
];

export const SCORE_BAND_OPTIONS: Choice<ScoreBand>[] = [
  { value: '900+', label: '900점 이상' },
  { value: '800-899', label: '800~899점' },
  { value: '700-799', label: '700~799점' },
  { value: '<700', label: '700점 미만' },
];

export const JOBS: Choice<Job>[] = [
  {
    value: 'employee_large',
    label: '직장인 (대기업·공무원·금융·전문직)',
    description: '근로소득 원천징수 기준',
  },
  {
    value: 'employee_general',
    label: '직장인 (중소·일반기업)',
    description: '근로소득 원천징수 기준',
  },
  {
    value: 'self_employed',
    label: '개인사업자 · 프리랜서',
    description: '종합소득세 신고 소득 기준',
  },
  { value: 'no_income', label: '무직 · 주부 · 학생', description: '소득 증빙이 없는 경우' },
];

export const TENURES: Choice<Tenure>[] = [
  { value: 'lt3m', label: '3개월 미만' },
  { value: '3to6m', label: '3~6개월' },
  { value: '6to12m', label: '6개월~1년' },
  { value: 'gte1y', label: '1년 이상' },
];

/** 규제지역 설명은 region.regulated 규칙의 note를 쓴다(화면에서 채운다) */
export const REGION_OPTIONS: Choice<Region>[] = [
  { value: 'regulated', label: '규제지역' },
  {
    value: 'capital_nonregulated',
    label: '수도권 비규제지역',
    description: '규제지역이 아닌 경기·인천',
  },
  { value: 'non_capital', label: '비수도권', description: '서울·경기·인천 밖' },
];

export const HOMES_OPTIONS: Choice<Homes>[] = [
  { value: 'first_buyer', label: '생애 최초 무주택' },
  { value: 'none_or_disposal', label: '무주택·처분조건부' },
  { value: 'keep_one_or_more', label: '1주택 이상 유지' },
];

export const COMPARE_WITH: Choice<CompareWith>[] = [
  { value: 'deposit', label: '정기예금' },
  { value: 'savings', label: '적금' },
  { value: 'bluechip', label: '우량주(직접 입력)' },
];

export function labelOf<V extends string>(
  list: readonly Choice<V>[],
  v: V | undefined | null,
): string | undefined {
  if (v === undefined || v === null) return undefined;
  return list.find((x) => x.value === v)?.label;
}
