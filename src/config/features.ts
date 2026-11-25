/**
 * 화면 기능 스위치(한 곳). 운영 배포 전에 사람이 정할 수 있게 둔다.
 * - bankLogos(P22): 상품 목록 은행 글자 원 자리에 각 사 로고를 보인다. false면 모든 곳이 글자 원으로 돌아간다.
 *   상표 사용 범위 확인 전(HUMAN_TODO H-14, release-gates.yaml)에는 배포 때 false도 선택지다.
 * - refLayers(P26, H-06): S13 공식 참고 레이어 2종(서울플랜+ 도시계획사업 현황·의제처리구역, 공공누리 4유형 '변경금지').
 *   원본 빌드가 좌표 변환 말고도 강남구에 걸친 행만 고르기·같은 행 빼기·'_' 메타 필드 덧붙이기를 해서 "가공"으로 보고 끈다.
 *   false면 레이어 목록에서 '준비 중', 필지 조회의 참고 구역 판정을 하지 않고, 빌드가 dist에서 두 파일을 지운다
 *   (vite.config.ts `dropRefLayers`, check:dist가 검사).
 * - buildingFiles(P34, H-54): 강남구 동별 건물 도형 public/data/gangnam/buildings/(GIS건물통합정보, npm run build:buildings).
 *   P42h-2(2026-11-23 H-54 확정, 영현 결정): 파일을 git에 넣고 true — 배포본에도 들어가 3D가 켜진다.
 *   false로 되돌리면 빌드가 dist에서 폴더째 지우고(check:dist가 검사) 3D 버튼은 비활성 + "입체 건물 자료를 준비 중이에요."(P42h).
 */
export const FEATURES = {
  bankLogos: true,
  refLayers: false,
  buildingFiles: true,
  /**
   * wmsLayers(P51, D150): 공식 참고 WMS 3종(용도지역·지구단위계획구역·지적도)을 브라우저가 브이월드에서 직접 받는다.
   * false — P51 조사(docs/plan/P51-wms-survey.md): 키는 맞지만 ① 브이월드 WMS 응답에 CORS 헤더가 없어(WMTS는 *) MapLibre가 그림을 쓸 수 없고
   * ② 운영 도메인이 키 서비스 주소에 없어 INCORRECT_KEY가 섞여 온다. 둘이 풀리면(영현 할 일) true로 바꾼다. false면 세 레이어는 '준비 중'.
   */
  wmsLayers: false,
} as const;

/** buildingFiles가 false일 때 dist에 없어야 하는 폴더(dist 기준 경로) */
export const BUILDING_FILES_DIST_DIR = 'data/gangnam/buildings';

/** refLayers가 false일 때 dist에 없어야 하는 파일(dist 기준 경로, '/' 구분) */
export const REF_LAYER_DIST_FILES = [
  'data/map/layers/ref_seoulplan.geojson',
  'data/map/layers/ref_uije.geojson',
] as const;
