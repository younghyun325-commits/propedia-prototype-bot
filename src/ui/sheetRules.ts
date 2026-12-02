/** DS1 BottomSheet 자리 규칙(순수). */
export type SheetSnap = 'half' | 'full';

/** 끌기 문턱(px) — 이보다 짧으면 자리를 바꾸지 않음 */
export const SHEET_DRAG_PX = 40;

/** 끈 거리(아래로 +)로 다음 자리 */
export function nextSnap(cur: SheetSnap, dy: number): SheetSnap {
  if (dy <= -SHEET_DRAG_PX) return 'full';
  if (dy >= SHEET_DRAG_PX) return 'half';
  return cur;
}
