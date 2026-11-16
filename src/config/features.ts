/**
 * 화면 기능 스위치(한 곳). 운영 배포 전에 사람이 정할 수 있게 둔다.
 * - bankLogos(P22): 상품 목록 은행 글자 원 자리에 각 사 로고를 보인다. false면 모든 곳이 글자 원으로 돌아간다.
 *   상표 사용 범위 확인 전(HUMAN_TODO H-14, release-gates.yaml)에는 배포 때 false도 선택지다.
 */
export const FEATURES = {
  bankLogos: true,
} as const;
