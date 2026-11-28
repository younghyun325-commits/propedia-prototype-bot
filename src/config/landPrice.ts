/**
 * P58 공시지가 추이 화면 상수.
 * LAND_PRICE_VERIFIED: 관문 H-60(공시지가 데이터 확인, 원칙 5 예외) 상태. 단지 카드 접힌 머리의 '확인 전' 배지가 자료 파일을 받기 전에도 보여야 해서
 * 여기 둔다. (P63-1 결정 H) **값은 빌드 때 data-src/land-price/SOURCE.json `verified`에서 읽는다** — 영현이 고칠 곳은 SOURCE.json 한 곳
 * (D215 "두 곳을 함께 바꿈"을 바꿈). check:land-price가 verified: true면 checked_on(오늘 이후 불가)·checked_by: 영현을 검사한다.
 */
import landPriceSource from '../../data-src/land-price/SOURCE.json';

export const LAND_PRICE_VERIFIED: boolean = (landPriceSource as { verified?: unknown }).verified === true;

/** 그래프 크기(인스펙터 폭 안, 화면 상수) */
export const LAND_PRICE_CHART = { width: 320, height: 120, pad: { top: 10, right: 8, bottom: 18, left: 8 } } as const;
