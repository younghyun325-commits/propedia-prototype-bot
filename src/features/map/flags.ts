/**
 * P13 지도 기능 플래그. 원본 코드는 옮겼지만 이번 단계에서 끈 기능(D-5)과 진짜 흐림(D-3, 기본 꺼짐).
 * P14 A-2: 진짜 흐림은 개발 화면 /dev/map의 스위치(localStorage 개발 키)로 켜고 세기(2·4·6px)를 고른다.
 * **운영 빌드에서는 늘 꺼짐**(import.meta.env.DEV가 false면 저장값·환경 변수를 읽지 않는다).
 * 개발 서버에서는 저장값 → 없으면 VITE_MAP_FOCUS_BLUR=1(측정용, 세기 4px).
 */
export const MAP_FLAGS = {
  /** 버스 노선 선택(정류장 인스펙터의 노선 버튼·노선 칩). P33 F: 켬 — 고른 노선을 정류장 순서대로 직선으로 잇는다(infra/routeLine.ts) */
  busRoute: true,
  /** 반경 보기 도구 */
  radius: false,
  /** P35 [2D | 3D] 건물 보기 버튼(자료·WebGL2가 없으면 이 값과 상관없이 숨김) */
  tilt3d: true,
} as const

export const BLUR_PX_CHOICES = [2, 4, 6] as const
export type BlurPx = (typeof BLUR_PX_CHOICES)[number]
export type FocusBlurSetting = { on: boolean; px: BlurPx }
/** 개발 전용 localStorage 키(운영 빌드에서는 읽지도 쓰지도 않는다) */
export const DEV_BLUR_KEY = 'propedia-dev-map-blur'
export const BLUR_OFF: FocusBlurSetting = { on: false, px: 4 }

/** 저장값 해석(순수 함수). 형식이 다르면 null */
export function parseBlurSetting(raw: string | null): FocusBlurSetting | null {
  if (!raw) return null
  try {
    const v = JSON.parse(raw) as { on?: unknown; px?: unknown }
    const px = BLUR_PX_CHOICES.find((p) => p === v.px) ?? 4
    return typeof v.on === 'boolean' ? { on: v.on, px } : null
  } catch {
    return null
  }
}

/** 지금 흐림 설정. 운영 빌드는 이 줄에서 끝나 아래 코드(개발 키 포함)가 번들에서 빠진다 */
export function focusBlurSetting(): FocusBlurSetting {
  if (!import.meta.env.DEV) return BLUR_OFF
  return readDevBlurSetting(safeStorage(), import.meta.env.VITE_MAP_FOCUS_BLUR === '1')
}

/** 개발 서버 설정 읽기(순수 함수): 저장값 → 없으면 환경 변수(세기 4px) → 꺼짐 */
export function readDevBlurSetting(storage: Pick<Storage, 'getItem'> | null, envOn: boolean): FocusBlurSetting {
  let saved: FocusBlurSetting | null
  try {
    saved = parseBlurSetting(storage?.getItem(DEV_BLUR_KEY) ?? null)
  } catch {
    saved = null
  }
  if (saved) return saved
  return envOn ? { on: true, px: 4 } : BLUR_OFF
}

export function saveBlurSetting(v: FocusBlurSetting): void {
  if (!import.meta.env.DEV) return
  try {
    localStorage.setItem(DEV_BLUR_KEY, JSON.stringify(v))
  } catch {
    /* 저장하지 못해도 화면은 그대로 */
  }
}

function safeStorage(): Pick<Storage, 'getItem'> | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}
