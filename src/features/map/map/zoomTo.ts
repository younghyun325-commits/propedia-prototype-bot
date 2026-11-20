/** P29 G [여기까지 확대]: 지금 줌이 목표보다 작을 때만 그 줌으로 부드럽게 확대(중심은 그대로). 순수 함수 */
export function zoomEaseTarget(current: number, target: number): { zoom: number } | null {
  return current < target ? { zoom: target } : null
}
