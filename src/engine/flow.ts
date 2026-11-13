/**
 * 화면 흐름 분기. 사용자 선택에 따라 실제로 거치는 화면 경로를 계산하는 순수 함수.
 * - 대출 없음: S01 → S02 → S04 → S09 → S10 → S11 → S12
 * - 대출 함께 보기: S01 → S02 → S03 → (신용 S05) → (주담대 S06) → (신용 S07) → (주담대 S08)
 *   → S09 → S10 → S11 → S12. 종류 미선택·'아직 모르겠어요'는 둘 다로 본다.
 * - 대출 선택 전(loanChoice 없음)은 '대출 없음'과 같은 경로로 본다.
 */
import { SCREENS, type ScreenId } from '../screens';

export type LoanChoice = 'use' | 'none';
export type LoanType = 'mortgage' | 'credit' | 'unknown';

export interface FlowState {
  loanChoice?: LoanChoice;
  loanTypes?: readonly LoanType[];
}

/** 표 순서(경로에 없는 화면의 앞뒤를 정할 때 쓴다) */
const ORDER: ScreenId[] = SCREENS.map((s) => s.id);

export function buildPath(state: FlowState): ScreenId[] {
  if (state.loanChoice !== 'use') {
    return ['S01', 'S02', 'S04', 'S09', 'S10', 'S11', 'S12'];
  }
  const types = state.loanTypes ?? [];
  const both = types.length === 0 || types.includes('unknown');
  const credit = both || types.includes('credit');
  const mortgage = both || types.includes('mortgage');
  const path: ScreenId[] = ['S01', 'S02', 'S03'];
  if (credit) path.push('S05');
  if (mortgage) path.push('S06');
  if (credit) path.push('S07');
  if (mortgage) path.push('S08');
  path.push('S09', 'S10', 'S11', 'S12');
  return path;
}

export function nextScreen(state: FlowState, current: ScreenId): ScreenId | undefined {
  const path = buildPath(state);
  const i = path.indexOf(current);
  if (i >= 0) return path[i + 1];
  // 경로에 없는 화면: 표 순서에서 그 화면 뒤에 있는 첫 경로 화면
  const at = ORDER.indexOf(current);
  return ORDER.slice(at + 1).find((id) => path.includes(id));
}

export function prevScreen(state: FlowState, current: ScreenId): ScreenId | undefined {
  const path = buildPath(state);
  const i = path.indexOf(current);
  if (i >= 0) return i > 0 ? path[i - 1] : undefined;
  const at = ORDER.indexOf(current);
  return ORDER.slice(0, at)
    .reverse()
    .find((id) => path.includes(id));
}

/** 경로에서 빠진 화면(사이드바 "건너뜀" 표시용). 표 순서. */
export function skippedScreens(state: FlowState): ScreenId[] {
  const path = buildPath(state);
  return ORDER.filter((id) => !path.includes(id));
}

/** 경로상 위치(0부터). 경로에 없는 화면이면 바로 앞 경로 화면 다음 자리로 본다. */
export function pathPosition(state: FlowState, current: ScreenId): number {
  const path = buildPath(state);
  const i = path.indexOf(current);
  if (i >= 0) return i;
  const prev = prevScreen(state, current);
  return prev ? path.indexOf(prev) + 1 : 0;
}

/** (경로상 위치 + 1) ÷ 경로 길이. 0~1 */
export function progress(state: FlowState, current: ScreenId): number {
  const path = buildPath(state);
  return Math.min(1, (pathPosition(state, current) + 1) / path.length);
}
