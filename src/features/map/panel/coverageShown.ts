/** P47 B-2 조건 맞춤순 목록: 처음·더 보기 줄 수, 탭을 바꿨다 돌아와도 보던 줄 수(화면 메모리만, 저장 안 함) */
export const COVERAGE_PAGE = 50
let lastShown = COVERAGE_PAGE
export const coverageShown = (): number => lastShown
export function setCoverageShown(n: number): void {
  lastShown = n
}
export function resetCoverageShown(): void {
  lastShown = COVERAGE_PAGE
}
