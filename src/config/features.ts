/**
 * 화면 기능 스위치(한 곳). 운영 배포 전에 사람이 정할 수 있게 둔다.
 * - bankLogos(P22): 상품 목록 은행 글자 원 자리에 각 사 로고를 보인다. false면 모든 곳이 글자 원으로 돌아간다.
 *   상표 사용 범위 확인 전(HUMAN_TODO H-14, release-gates.yaml)에는 배포 때 false도 선택지다.
 * - refLayers(P26, H-06): S13 공식 참고 레이어 2종(서울플랜+ 도시계획사업 현황·의제처리구역, 공공누리 4유형 '변경금지').
 *   원본 빌드가 좌표 변환 말고도 강남구에 걸친 행만 고르기·같은 행 빼기·'_' 메타 필드 덧붙이기를 해서 "가공"으로 보고 끈다.
 *   false면 레이어 목록에서 '준비 중', 필지 조회의 참고 구역 판정을 하지 않고, 빌드가 dist에서 두 파일을 지운다
 *   (vite.config.ts `dropRefLayers`, check:dist가 검사).
 */
export const FEATURES = {
  bankLogos: true,
  refLayers: false,
} as const;

/** refLayers가 false일 때 dist에 없어야 하는 파일(dist 기준 경로, '/' 구분) */
export const REF_LAYER_DIST_FILES = [
  'data/map/layers/ref_seoulplan.geojson',
  'data/map/layers/ref_uije.geojson',
] as const;
