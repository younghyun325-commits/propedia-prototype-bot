/**
 * 상세 구역 순서 — 이 배열 하나로 관리(DS5-2 "화면 배치 최종"). ListDetail(머리·가격·비교)과 DetailLower(늦게 받는 아래쪽)가 같이 읽는다.
 * 가격(최근 실거래 → 1년 비교 → 가격 흐름 → 전세·월세 → 살 수 있나) → 내 조건과 비교 → 구역·규제 → 개발 계획(DS5-4) → 교육 → 생활(DS5-3) → 교통 →
 * 단지 정보(평수별 정보) → 근처 중개사무소(DS5-5) → 지도에 같이 보기 → 확인을 요청하면 → 내 AI에게 묻기(DS5-5, 작은 링크).
 */
// DS10 S9(D537) 'mine' 나에게 중요한 것 — 내 조건과 비교 바로 아래(아래쪽 덩어리 맨 앞)
// DS10 S12(D545) 'official' 공시 가격 — 단지 정보 바로 아래 · 'where' 위치(미니 지도·로드뷰, D547) — 지도에 같이 보기 바로 위
export const DETAIL_SECTIONS = ['price', 'cmp', 'mine', 'zoning', 'redev', 'edu', 'life', 'transit', 'info', 'official', 'brokers', 'where', 'layers', 'check', 'ai'] as const;
export type DetailSection = (typeof DETAIL_SECTIONS)[number];

/**
 * DS5-5 C(D507) 상세가 열리는 순간 바로 그리는 구역 — 나머지는 따로 받는 덩어리(DetailLower)가 그린다(상세가 열릴 때 미리 받기 시작).
 * 늘 DETAIL_SECTIONS의 앞쪽 연속 구간이어야 한다(순서가 바뀌지 않게 — 시험).
 */
export const DETAIL_FIRST: readonly DetailSection[] = ['price', 'cmp'];
export const DETAIL_LOWER: readonly DetailSection[] = DETAIL_SECTIONS.filter((s) => !DETAIL_FIRST.includes(s));
