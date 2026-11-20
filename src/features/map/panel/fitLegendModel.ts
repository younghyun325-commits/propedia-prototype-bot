/** P32 C-3 범례 계산(순수 함수): 고른 동의 색별 단지 수, 필터 토글 */
import { FIT_STATUSES, type FitStatus } from '../../../engine/fit'
import type { AppPoint } from '../state/appLayer'

export function fitCountsOf(points: readonly AppPoint[], bjd: string | null): Record<FitStatus, number> {
  const out: Record<FitStatus, number> = { green: 0, yellow: 0, red: 0, gray: 0 }
  for (const p of points) if (!bjd || p.bjd === bjd) out[p.status]++
  return out
}

/** 범례 필터 토글(여러 개, 다시 누르면 해제) */
export function toggleFitFilter(cur: readonly FitStatus[], s: FitStatus): FitStatus[] {
  return cur.includes(s) ? cur.filter((x) => x !== s) : FIT_STATUSES.filter((x) => x === s || cur.includes(x))
}
