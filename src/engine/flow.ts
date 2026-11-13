/**
 * 화면 흐름 분기. 사용자 선택에 따라 실제로 거치는 화면 경로를 계산하는 순수 함수.
 * - 대출 없음: S01 → S02 → S04 → S09 → S10 → S11 → S12
 * - 대출 함께 보기: S01 → S02 → S03 → (신용 S05) → (주담대 S06) → (신용 S07) → (주담대 S08)
 *   → S09 → S10 → S11 → S12. 종류 미선택·'아직 모르겠어요'는 둘 다로 본다.
 * - 대출 여부 선택 전(loanChoice 없음): S01 → S02까지만 확정하고 pendingAfter = 'S02'.
 *   S02의 "다음"은 막고, 이후 화면은 "선택 전"으로 표시한다.
 *   진행률만은 '대출 없음' 경로 길이로 계산한다(S01·S02 구간의 기존 표시 유지).
 */
import { SCREENS, type ScreenId } from '../screens';

export type LoanChoice = 'use' | 'none';
export type LoanType = 'mortgage' | 'credit' | 'unknown';

export interface FlowState {
  loanChoice?: LoanChoice;
  loanTypes?: readonly LoanType[];
}

export interface FlowPath {
  /** 확정된 경로(표시·이동 기준) */
  screens: ScreenId[];
  /** 이 화면 뒤는 사용자의 선택 전이라 정해지지 않았다. 확정이면 null */
  pendingAfter: ScreenId | null;
}

/** 표 순서(경로에 없는 화면의 앞뒤를 정할 때 쓴다) */
const ORDER: ScreenId[] = SCREENS.map((s) => s.id);

const NO_LOAN_PATH: ScreenId[] = ['S01', 'S02', 'S04', 'S09', 'S10', 'S11', 'S12'];

export function buildPath(state: FlowState): FlowPath {
  if (state.loanChoice === undefined) {
    return { screens: ['S01', 'S02'], pendingAfter: 'S02' };
  }
  if (state.loanChoice === 'none') {
    return { screens: [...NO_LOAN_PATH], pendingAfter: null };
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
  return { screens: path, pendingAfter: null };
}

/** 대출 여부 선택 전이라 이 화면에서 "다음"을 정할 수 없는지 */
export function isNextBlocked(state: FlowState, current: ScreenId): boolean {
  const { screens, pendingAfter } = buildPath(state);
  if (pendingAfter === null) return false;
  return current === pendingAfter || !screens.includes(current);
}

export function nextScreen(state: FlowState, current: ScreenId): ScreenId | undefined {
  if (isNextBlocked(state, current)) return undefined;
  const path = buildPath(state).screens;
  const i = path.indexOf(current);
  if (i >= 0) return path[i + 1];
  // 경로에 없는 화면: 표 순서에서 그 화면 뒤에 있는 첫 경로 화면
  const at = ORDER.indexOf(current);
  return ORDER.slice(at + 1).find((id) => path.includes(id));
}

function prevIn(path: readonly ScreenId[], current: ScreenId): ScreenId | undefined {
  const i = path.indexOf(current);
  if (i >= 0) return i > 0 ? path[i - 1] : undefined;
  const at = ORDER.indexOf(current);
  return ORDER.slice(0, at)
    .reverse()
    .find((id) => path.includes(id));
}

export function prevScreen(state: FlowState, current: ScreenId): ScreenId | undefined {
  return prevIn(buildPath(state).screens, current);
}

/** 경로에서 빠진 화면(사이드바 "건너뜀" 표시용). 표 순서. 선택 전이면 없음. */
export function skippedScreens(state: FlowState): ScreenId[] {
  const { screens, pendingAfter } = buildPath(state);
  if (pendingAfter !== null) return [];
  return ORDER.filter((id) => !screens.includes(id));
}

/** 선택 전이라 아직 경로에 들어갈지 모르는 화면(사이드바 "선택 전" 표시용). 표 순서. */
export function undecidedScreens(state: FlowState): ScreenId[] {
  const { screens, pendingAfter } = buildPath(state);
  if (pendingAfter === null) return [];
  return ORDER.filter((id) => !screens.includes(id));
}

/** 진행률 계산용 경로: 선택 전이면 '대출 없음' 경로(기존 S01·S02 구간 표시 유지) */
function progressPath(state: FlowState): ScreenId[] {
  const p = buildPath(state);
  return p.pendingAfter === null ? p.screens : NO_LOAN_PATH;
}

/** 진행 표시용 경로 길이 */
export function progressLength(state: FlowState): number {
  return progressPath(state).length;
}

/** 경로상 위치(0부터). 경로에 없는 화면이면 바로 앞 경로 화면 다음 자리로 본다. */
export function pathPosition(state: FlowState, current: ScreenId): number {
  const path = progressPath(state);
  const i = path.indexOf(current);
  if (i >= 0) return i;
  const prev = prevIn(path, current);
  return prev ? path.indexOf(prev) + 1 : 0;
}

/** (경로상 위치 + 1) ÷ 경로 길이. 0~1 */
export function progress(state: FlowState, current: ScreenId): number {
  const path = progressPath(state);
  return Math.min(1, (pathPosition(state, current) + 1) / path.length);
}
