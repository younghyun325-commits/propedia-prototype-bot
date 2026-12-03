/**
 * P51 D153 WMS 그림 실패 처리: 한 레이어의 그림이 연속으로 실패하면(배경 지도와 같은 BASEMAP_FAIL_THRESHOLD = 5장) 그 레이어만 끈다.
 * 다른 WMS 레이어·배경 지도는 그대로. 레이어 탭 그 줄에 "지금 불러올 수 없어요 [다시 시도]". 다시 시도하면 세던 수를 지우고 다시 받는다(retryKey).
 * 순수 셈(wmsFailureStep) + 작은 store. 세션 메모리만(저장 안 함).
 */
import { create } from 'zustand'
import { BASEMAP_FAIL_THRESHOLD } from '../map/basemapStatus'
import { WMS_IDS, isWmsId, type WmsId } from '../map/wmsLayers'

export const WMS_FAIL_THRESHOLD = BASEMAP_FAIL_THRESHOLD
export const WMS_FAILED_TEXT = '지금 불러올 수 없어요'
export const WMS_RETRY_TEXT = '다시 시도'

export interface WmsFailState {
  /** 연속 실패 수 */
  streak: Record<WmsId, number>
  /** 끈 레이어 */
  failed: Record<WmsId, boolean>
  /** 다시 시도 때마다 늘림(소스 주소를 바꿔 다시 받게) */
  retryKey: Record<WmsId, number>
}

const zero = <T,>(v: T): Record<WmsId, T> => Object.fromEntries(WMS_IDS.map((id) => [id, v])) as Record<WmsId, T>
export const initialWmsFail = (): WmsFailState => ({ streak: zero(0), failed: zero(false), retryKey: zero(0) })

/** 순수: 그림 하나의 결과 → 다음 상태(이미 끈 레이어는 그대로) */
export function wmsFailureStep(s: WmsFailState, id: WmsId, ok: boolean, threshold = WMS_FAIL_THRESHOLD): WmsFailState {
  if (s.failed[id]) return s
  const streak = ok ? 0 : s.streak[id] + 1
  return { ...s, streak: { ...s.streak, [id]: streak }, failed: { ...s.failed, [id]: streak >= threshold } }
}

/** 순수: 다시 시도 */
export function wmsRetry(s: WmsFailState, id: WmsId): WmsFailState {
  return { streak: { ...s.streak, [id]: 0 }, failed: { ...s.failed, [id]: false }, retryKey: { ...s.retryKey, [id]: s.retryKey[id] + 1 } }
}

export const useWmsStatus = create<WmsFailState & { tile: (sourceId: string | null | undefined, ok: boolean) => void; retry: (id: WmsId) => void; reset: () => void }>((set) => ({
  ...initialWmsFail(),
  tile: (sourceId, ok) => {
    if (!sourceId || !isWmsId(sourceId)) return
    set((s) => wmsFailureStep(s, sourceId, ok))
  },
  retry: (id) => set((s) => wmsRetry(s, id)),
  reset: () => set(initialWmsFail()),
}))

// 화면 검사 빌드만: 실행기가 실패 셈을 읽는다(운영 빌드에는 없음 — check:dist가 이름을 막음)
if (import.meta.env?.VITE_WMS_REVIEW === '1' && typeof window !== 'undefined')
  (window as unknown as { __propediaWms?: () => WmsFailState }).__propediaWms = () => {
    const { streak, failed, retryKey } = useWmsStatus.getState()
    return { streak, failed, retryKey }
  }
