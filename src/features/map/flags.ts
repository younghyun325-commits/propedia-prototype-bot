/**
 * P13 지도 기능 플래그. 원본 코드는 옮겼지만 이번 단계에서 끈 기능(D-5)과 진짜 흐림(D-3, 기본 꺼짐).
 * MAP_FOCUS_BLUR는 빌드 환경 변수 VITE_MAP_FOCUS_BLUR=1일 때만 켠다(비밀 값 아님, 측정용).
 */
export const MAP_FLAGS = {
  /** 버스 노선 선택(정류장 인스펙터의 노선 버튼·노선 칩) */
  busRoute: false,
  /** 반경 보기 도구 */
  radius: false,
  /** 3D 기울기 버튼 */
  tilt3d: true,
} as const

export const MAP_FOCUS_BLUR: boolean = import.meta.env.VITE_MAP_FOCUS_BLUR === '1'
