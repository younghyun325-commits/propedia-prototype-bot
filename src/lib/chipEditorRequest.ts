/**
 * P32 C-3 다른 곳(지도 범례 "예산을 넣으면 가격도 비교해요 [넣기]")에서 조건 칩 편집 창을 열어 달라는 요청(메모리만).
 * 조건 칩 바가 요청을 받아 그 칩의 편집 창을 열고 요청을 지운다.
 */
import { create } from 'zustand';
import type { ChipKey } from './conditionChips';

export const useChipEditorRequest = create<{ key: ChipKey | null }>()(() => ({ key: null }));

export function requestChipEditor(key: ChipKey): void {
  useChipEditorRequest.setState({ key });
}
