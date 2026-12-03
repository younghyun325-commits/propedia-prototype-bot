/**
 * P47 B-2 조건 맞춤순 목록: 처음·더 보기 줄 수, 탭을 바꿨다 돌아와도 보던 줄 수(화면 메모리만, 저장 안 함).
 * P48 D128: 가격 묶음마다 따로(묶음 접힘 상태는 기억하지 않음).
 */
import type { PriceGroup } from '../../../engine/fitCoverage'

export const COVERAGE_PAGE = 50
const fresh = (): Record<PriceGroup, number> => ({ met: COVERAGE_PAGE, check: COVERAGE_PAGE, unmet: COVERAGE_PAGE })
let lastShown = fresh()
export const coverageShown = (g: PriceGroup = 'met'): number => lastShown[g]
export function setCoverageShown(n: number, g: PriceGroup = 'met'): void {
  lastShown = { ...lastShown, [g]: n }
}
export function resetCoverageShown(): void {
  lastShown = fresh()
}
