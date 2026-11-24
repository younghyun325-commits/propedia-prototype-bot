/**
 * P43 C-2 관심 단지 줄을 누르면: 범위(지금 다른 동 범위면 그 단지의 동으로 — P39 동 들어가기) → 선택(인스펙터 흐름 카드) → 지도 이동.
 * P48 D130: 단지를 고르는 다른 길과 같은 함수(focusComplex) — 줌 17(지금 더 크면 그대로), 보이는 지도 영역 가운데.
 * 강남구 전체 범위면 범위는 그대로. 지도에 위치가 없는 단지는 false.
 */
import { focusComplex } from '../map/state/focusComplex';

export function openInterest(complexId: string): boolean {
  return focusComplex(complexId, { from: 'interest' });
}
