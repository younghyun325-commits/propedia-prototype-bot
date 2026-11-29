/**
 * P63-2b 결정 B 창 900px 미만(휴대폰·작은 태블릿). 대시보드 지도 버튼을 지도 맨 위 한 줄로 펴고(MapControls),
 * 색 기준 줄은 그 아래에서 시작한다(FitLegend). 900px 이상은 지금 그대로.
 */
import { useSyncExternalStore } from 'react'

export const NARROW_WINDOW_QUERY = '(max-width: 899px)'

const subscribe = (cb: () => void) => {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {}
  const mq = window.matchMedia(NARROW_WINDOW_QUERY)
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}
const now = () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(NARROW_WINDOW_QUERY).matches

export function useNarrowWindow(): boolean {
  return useSyncExternalStore(subscribe, now, () => false)
}

/** 좁은 창의 지도 버튼 한 줄 높이(44px 칸 + 안쪽 여백 4px × 2) */
export const NARROW_CTRL_ROW_H = 52
/** 접힌 색 기준 칩 한 줄(44px 칩 + 안쪽 여백 8 + 위 여백 8) — 지도 버튼 아래 안내 상자는 이만큼 더 내려 시작 */
export const NARROW_LEGEND_CHIP_H = 60
