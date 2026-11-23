/**
 * P44 평형 자료(/data/gangnam/complex-areas.json) 한 번 받기(D102). 단지 카드 '평형 정보'를 처음 펼칠 때만 쓴다(첫 화면·지도 진입에서는 안 받음).
 * 같은 출처 정적 파일 로더(createJsonLoader)를 그대로 쓴다 — 성공하면 세션 동안 메모리(두 번 펼쳐도 요청 1번), 실패하면 공용 안내(P20 C-5)와
 * 섹션 안 [다시 시도](reset 후 다시 받기).
 */
import { createJsonLoader } from './loadJson';
import { COMPLEX_AREAS_URL, ComplexAreasFileSchema } from './complexAreas';

export const complexAreasLoader = createJsonLoader(COMPLEX_AREAS_URL, ComplexAreasFileSchema, 'complex-areas.json');

/** 테스트용 */
export function resetComplexAreasCache(): void {
  complexAreasLoader.reset();
}
