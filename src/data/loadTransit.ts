/**
 * P62 가까운 역·걷는 시간(/data/gangnam/complex-transit.json) 한 번 받기 — 단지 카드를 열 때(첫 화면·지도 진입에서는 받지 않음).
 * 같은 출처 정적 파일 로더(createJsonLoader): 세션 동안 메모리, 실패하면 카드 줄 "자료를 불러오지 못했어요".
 */
import { createJsonLoader } from './loadJson';
import { COMPLEX_TRANSIT_URL, ComplexTransitFileSchema } from './transit';

export const transitLoader = createJsonLoader(COMPLEX_TRANSIT_URL, ComplexTransitFileSchema, 'complex-transit.json');
