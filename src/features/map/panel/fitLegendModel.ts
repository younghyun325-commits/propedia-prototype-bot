/** P32 C-3 범례 계산(순수 함수): 고른 동의 색별 단지 수, 필터 토글 */
import { FIT_STATUSES, type FitStatus } from '../../../engine/fit'
import type { AppPoint, NoLocation } from '../state/appLayer'

export function fitCountsOf(points: readonly AppPoint[], bjd: string | null): Record<FitStatus, number> {
  const out: Record<FitStatus, number> = { green: 0, yellow: 0, red: 0, gray: 0 }
  for (const p of points) if (!bjd || p.bjd === bjd) out[p.status]++
  return out
}

/** P33 A-4 이 동에서 위치가 없어 지도에 그리지 않은 단지 수(범례 개수에는 없고 '이 동' 탭 숫자에는 있음) */
export function noLocationCountOf(noLocation: readonly NoLocation[], bjd: string | null): number {
  return noLocation.filter((n) => !bjd || n.bjd === bjd).length
}

/** 범례 필터 토글(여러 개, 다시 누르면 해제) */
export function toggleFitFilter(cur: readonly FitStatus[], s: FitStatus): FitStatus[] {
  return cur.includes(s) ? cur.filter((x) => x !== s) : FIT_STATUSES.filter((x) => x === s || cur.includes(x))
}
