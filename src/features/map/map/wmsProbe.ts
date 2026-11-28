/**
 * P51R D157 실행 때 판정: 같은 출처 /api/wms로 **시험 그림 1장**(은마 일대 용도지역)을 받아 보고 WMS 3종을 '준비됨'·'준비 중'으로 정한다.
 * - 부르는 때: 레이어 탭(공식 참고 묶음)을 그릴 때, P48 자동 켜기가 단지를 고를 때, WMS 레이어가 이미 켜져 있을 때.
 * - (P63-1 결정 D) 결과는 **5분 동안 기억**한다(WMS_PROBE_TTL_MS). 5분이 지나면 다음에 패널을 열 때 한 번 더 시험한다.
 *   [다시 시도]를 누르면 바로 한 번 시험한다. 저절로 다시 시험하는 타이머는 없다(P56 D193의 60초 재시험을 바꿈).
 * - 200 + image/png면 ready, 그 밖(400·502·네트워크)은 pending. 사유는 화면에 보이지 않는다(개발 모드에서만 콘솔 한 줄).
 * 그래서 서버 요청이 고쳐지면 다시 배포하지 않아도 5분 안에(또는 [다시 시도]로) 저절로 켜진다. 결과는 이 세션 메모리에만(저장하지 않음).
 */
import { create } from 'zustand'
import { wmsLayersEnabled, wmsProbeUrl } from './wmsLayers'

export type WmsProbeState = 'idle' | 'checking' | 'ready' | 'pending'
/** P63-1 결정 D 문구 */
export const WMS_CHECKING_TEXT = '확인하고 있어요'
export const WMS_PENDING_TEXT = '지금은 브이월드에서 이 지도를 받지 못하고 있어요'
/** 결과를 기억하는 시간 */
export const WMS_PROBE_TTL_MS = 5 * 60_000

interface ProbeStore {
  state: WmsProbeState
  reason: string | null
  /** 마지막 시험이 끝난 시각(ms) */
  checkedAt: number | null
}
export const useWmsProbe = create<ProbeStore>(() => ({ state: 'idle', reason: null, checkedAt: null }))

type ProbeFetch = (url: string) => Promise<{ status: number; headers: { get(n: string): string | null }; json?: () => Promise<unknown> }>
let fetcher: ProbeFetch = (url) => fetch(url, { cache: 'no-store' })
let now: () => number = () => Date.now()
/** 테스트: 요청 함수 바꾸기 */
export function setWmsProbeFetch(f: ProbeFetch | null): void {
  fetcher = f ?? ((url) => fetch(url, { cache: 'no-store' }))
}
/** 테스트: 시계 바꾸기 */
export function setWmsProbeClock(f: (() => number) | null): void {
  now = f ?? (() => Date.now())
}
/** 테스트: 처음 상태로 */
export function resetWmsProbe(): void {
  inflight = null
  useWmsProbe.setState({ state: 'idle', reason: null, checkedAt: null })
}

let inflight: Promise<WmsProbeState> | null = null

async function run(): Promise<WmsProbeState> {
  useWmsProbe.setState({ state: 'checking', reason: null })
  let state: WmsProbeState = 'pending'
  let reason: string | null = null
  try {
    const r = await fetcher(wmsProbeUrl())
    const ct = (r.headers.get('content-type') ?? '').toLowerCase()
    if (r.status === 200 && ct.startsWith('image/png')) state = 'ready'
    else {
      const body = r.json ? ((await r.json().catch(() => null)) as { reason?: string } | null) : null
      reason = body?.reason ?? `http_${r.status}`
    }
  } catch {
    reason = 'network'
  }
  if (state === 'pending' && reason && import.meta.env?.DEV) console.info(`[wms] 시험 그림 실패 reason=${reason}`)
  useWmsProbe.setState({ state, reason, checkedAt: now() })
  return state
}

/** 기억한 결과가 아직 5분 안인가 */
export function wmsProbeFresh(): boolean {
  const s = useWmsProbe.getState()
  return (s.state === 'ready' || s.state === 'pending') && s.checkedAt !== null && now() - s.checkedAt < WMS_PROBE_TTL_MS
}

/** 기억한 결과가 없거나 5분이 지났으면 한 번 시험(스위치가 꺼져 있으면 하지 않음). 진행 중이면 그 결과를 기다린다 */
export function ensureWmsProbe(enabled: boolean = wmsLayersEnabled()): Promise<WmsProbeState> {
  if (!enabled) return Promise.resolve(useWmsProbe.getState().state)
  if (inflight) return inflight
  if (wmsProbeFresh()) return Promise.resolve(useWmsProbe.getState().state)
  inflight = run().finally(() => (inflight = null))
  return inflight
}

/** [다시 시도](실패했을 때만 보임): 기억과 상관없이 바로 한 번 시험. 이미 켜졌으면(ready) 부르지 않음 */
export function retryWmsProbe(enabled: boolean = wmsLayersEnabled()): Promise<WmsProbeState> {
  if (!enabled) return Promise.resolve(useWmsProbe.getState().state)
  if (inflight) return inflight
  if (useWmsProbe.getState().state === 'ready') return Promise.resolve('ready')
  useWmsProbe.setState({ state: 'idle', reason: null, checkedAt: null })
  return ensureWmsProbe(enabled)
}
