/**
 * P58 공시지가 결과(/data/gangnam/complex-land-price.json) 한 번 받기. 단지 카드 '공시지가 추이'를 처음 펼칠 때만(첫 화면·지도 진입에서는 안 받음 —
 * 평면도와 같은 방식). 같은 출처 정적 파일 로더(createJsonLoader) — 세션 동안 메모리, 실패하면 섹션 안 "자료를 불러오지 못했어요" + [다시 시도].
 */
import { createJsonLoader } from './loadJson';
import { LAND_PRICE_URL, LandPriceFileSchema } from './landPrice';

export const landPriceLoader = createJsonLoader(LAND_PRICE_URL, LandPriceFileSchema, 'complex-land-price.json');
