import type { ScreenId } from '../screens';

/** "이어서 입력할 것"·"건너뛰는 단계"·진행 상황 체크리스트에 쓰는 짧은 이름과 설명 */
export const STEP_INFO: Partial<Record<ScreenId, { label: string; detail: string }>> = {
  S01: { label: '매물 조건 고르기', detail: '거래·매물 유형, 평형, 관심 지역' },
  S02: { label: '투자 가능 재산·대출 여부', detail: '자기자본과 대출을 함께 볼지' },
  S03: { label: '대출 공통 정보', detail: '연 소득 · 기존 대출 · 신용점수 구간' },
  S04: { label: '대출 없이 진행', detail: '자기자본과 다음 단계 비교 기준' },
  S05: { label: '신용대출 정보', detail: '직업 · 재직 기간' },
  S06: { label: '주택담보대출 정보', detail: '시세 · 소재지 · 주택 수' },
  S07: { label: '신용대출 상품 비교', detail: '금리 범위와 최대 한도를 나란히 보기' },
  S08: { label: '주택담보대출 상품 비교', detail: '금리 범위와 내 조건 한도를 나란히 보기' },
  S09: { label: '조달 가능 금액', detail: '자기자본 + 대출 한도 합계' },
  S10: { label: '기회비용 비교', detail: '예금·적금과 연 비용 비교' },
  S11: { label: '필요 수익률', detail: '연 비용을 메우는 집값 상승률' },
  S12: { label: '조건에 맞는 지역 목록', detail: '조건 필터와 사실 지표' },
};
