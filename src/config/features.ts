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
   * wmsLayers(P51 D150 → P51R D155·D157): 공식 참고 WMS 3종(용도지역·지구단위계획구역·지적도).
   * P51은 false였다(브이월드 WMS CORS 없음·운영 도메인 미등록). P51R: 같은 출처 그림 전달 함수 /api/wms(api/wms.ts)로 CORS를 풀고 true.
   * 실제로 '준비됨'인지는 실행 때 시험 그림 1장으로 정한다(src/features/map/map/wmsProbe.ts) — 운영 도메인이 키에 없으면 '준비 중'으로 남고,
   * 영현이 브이월드에서 도메인을 등록하면 다시 배포하지 않아도 다음 세션부터 켜진다. false면 시험도 하지 않고 늘 '준비 중'.
   */
  wmsLayers: true,
  /**
   * uiV2(DS1-3, D388): 새 디자인(src/ui 부품·src/copy/plain 문구)을 화면마다 켠다. 기본 모두 false — 켜면 그 화면 최상위에 data-ui="v2"(src/ui/uiV2.ts).
   * 개발 모드에서만 주소 쿼리 `?ui=v2`로 그 화면을 켜 볼 수 있다(운영 빌드는 쿼리를 보지 않음). 화면 교체는 DS3부터 한 화면씩.
   */
  uiV2: {
    // DS3: 홈·로그인·조건 넣기 3가지를 켬(옛 화면은 개발 모드 ?ui=v1로 볼 수 있음 — D398)
    '/': true,
    '/start': false,
    '/import': false,
    '/profile': false,
    '/list': false,
    '/complex': false,
    '/check/new': false,
    '/report': false,
    '/me': false,
    '/login': false,
  },
} as const;

/** buildingFiles가 false일 때 dist에 없어야 하는 폴더(dist 기준 경로) */
export const BUILDING_FILES_DIST_DIR = 'data/gangnam/buildings';

/** refLayers가 false일 때 dist에 없어야 하는 파일(dist 기준 경로, '/' 구분) */
export const REF_LAYER_DIST_FILES = [
  'data/map/layers/ref_seoulplan.geojson',
  'data/map/layers/ref_uije.geojson',
] as const;
