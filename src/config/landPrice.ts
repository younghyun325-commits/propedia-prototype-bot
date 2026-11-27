/**
 * P58 공시지가 추이 화면 상수.
 * LAND_PRICE_VERIFIED: 관문 H-60(공시지가 데이터 확인, 원칙 5 예외) 상태. 단지 카드 접힌 머리의 '확인 전' 배지가 자료 파일을 받기 전에도 보여야 해서
 * 여기 둔다. data-src/land-price/SOURCE.json `verified`와 같아야 한다(check:land-price가 검사 — 영현이 H-60을 확인하면 둘 다 true로).
 */
export const LAND_PRICE_VERIFIED = false;

/** 그래프 크기(인스펙터 폭 안, 화면 상수) */
export const LAND_PRICE_CHART = { width: 320, height: 120, pad: { top: 10, right: 8, bottom: 18, left: 8 } } as const;
