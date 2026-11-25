/**
 * P51R D157 실행 때 판정: 같은 출처 /api/wms로 **시험 그림 1장**(은마 일대 용도지역)을 받아 보고 WMS 3종을 '준비됨'·'준비 중'으로 정한다.
 * - 부르는 때: 레이어 탭(공식 참고 묶음)을 처음 그릴 때, 또는 P48 자동 켜기가 단지를 고를 때 아직 시험 전이면.
 * - 세션당 한 번(실패해도 저절로 다시 하지 않음). [다시 시도]를 누를 때만 다시. 결과는 이 세션 메모리에만(저장하지 않음).
 * - 200 + image/png면 ready, 그 밖(400·502·네트워크)은 pending. 사유는 화면에 보이지 않는다(개발 모드에서만 콘솔 한 줄).
 *   (P51S D162) 서버 사유 foreign_blocked(브이월드 국외 접속 제한)도 같은 '준비 중' — 안내 문구는 그대로.
 * 그래서 영현이 브이월드 키에 운영 주소를 등록하면 다시 배포하지 않아도 다음 세션부터 저절로 켜진다.
 */
import { create } from 'zustand'
import { wmsLayersEnabled, wmsProbeUrl } from './wmsLayers'

export type WmsProbeState = 'idle' | 'checking' | 'ready' | 'pending'
export const WMS_CHECKING_TEXT = '확인 중…'
export const WMS_PENDING_TEXT = '브이월드 연결 확인 중이에요(준비 중)'

interface ProbeStore {
  state: WmsProbeState
  reason: string | null
}
export const useWmsProbe = create<ProbeStore>(() => ({ state: 'idle', reason: null }))

type ProbeFetch = (url: string) => Promise<{ status: number; headers: { get(n: string): string | null }; json?: () => Promise<unknown> }>
let fetcher: ProbeFetch = (url) => fetch(url, { cache: 'no-store' })
/** 테스트: 요청 함수 바꾸기 */
export function setWmsProbeFetch(f: ProbeFetch | null): void {
  fetcher = f ?? ((url) => fetch(url, { cache: 'no-store' }))
}
/** 테스트: 처음 상태로 */
export function resetWmsProbe(): void {
  inflight = null
  useWmsProbe.setState({ state: 'idle', reason: null })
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
  useWmsProbe.setState({ state, reason })
  return state
}

/** 아직 시험 전이면 한 번 시험(스위치가 꺼져 있으면 하지 않음). 진행 중이면 그 결과를 기다린다 */
export function ensureWmsProbe(enabled: boolean = wmsLayersEnabled()): Promise<WmsProbeState> {
  if (!enabled) return Promise.resolve(useWmsProbe.getState().state)
  const s = useWmsProbe.getState().state
  if (s === 'ready' || s === 'pending') return Promise.resolve(s)
  if (!inflight) inflight = run().finally(() => (inflight = null))
  return inflight
}

/** [다시 시도]: pending일 때만 다시 시험 */
export function retryWmsProbe(): Promise<WmsProbeState> {
  if (useWmsProbe.getState().state === 'pending') useWmsProbe.setState({ state: 'idle', reason: null })
  return ensureWmsProbe()
}
