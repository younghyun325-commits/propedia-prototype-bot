import { SCREENS, type ScreenId } from '../screens';

/** 화면별 한 줄 설명("이어서 입력할 것"·"건너뛰는 단계"에 쓴다). 이름은 screens.ts의 navLabel. */
const DETAIL: Partial<Record<ScreenId, string>> = {
  S01: '거래·매물 유형, 평형, 관심 지역',
  S02: '자기자본과 대출을 함께 볼지',
  S03: '연 소득 · 기존 대출 · 신용점수 구간',
  S04: '자기자본과 다음 단계 비교 기준',
  S05: '직업 · 재직 기간',
  S06: '시세 · 소재지 · 주택 수',
  S07: '금리 범위와 최대 한도를 나란히 보기',
  S08: '금리 범위와 내 조건 한도를 나란히 보기',
  S09: '자기자본 + 대출 한도 합계',
  S10: '예금·적금과 연 비용 비교',
  S11: '연 비용을 메우는 집값 상승률',
  S12: '조건 필터와 사실 지표',
};

export const STEP_INFO: Partial<Record<ScreenId, { label: string; detail: string }>> =
  Object.fromEntries(SCREENS.map((s) => [s.id, { label: s.navLabel, detail: DETAIL[s.id] ?? '' }]));
