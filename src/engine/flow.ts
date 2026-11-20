/**
 * 화면 흐름 분기. 사용자 선택에 따라 실제로 거치는 화면 경로를 계산하는 순수 함수.
 * - 대출 없음: S01 → S02 → S04 → S09 → S10 → S11 → S12 → S13 → S14 → S15 → S16 → S17
 * - 대출 함께 보기: S01 → S02 → S03 → (신용 S05) → (주담대 S06) → (신용 S07) → (주담대 S08)
 *   → S09 → S10 → S11 → S12 → S13. 종류 미선택·'아직 모르겠어요'는 둘 다로 본다.
 * - 대출 여부 선택 전(loanChoice 없음): S01 → S02까지만 확정하고 pendingAfter = 'S02'.
 *   S02의 "다음"은 막고, 이후 화면은 "선택 전"으로 표시한다.
 *   진행률만은 '대출 없음' 경로 길이로 계산한다(S01·S02 구간의 기존 표시 유지).
 * - P7: S10·S11(기회비용)은 S09 계산(매입가와 고른 대출)이 끝나야 들어간다(fundingReady).
 * - P8: S12(지역 목록)는 S09 미완료여도 들어간다(화면 위에 "자금 계획을 먼저 해 주세요" 안내, 표는 조건 필터 없이).
 * - P11: S13(P13부터 동네 지도)은 S09 미완료여도 들어간다(장소 탐색만 하는 경우).
 * - P14: S13 → S14(즐겨찾기 정리) → S15~S17(준비 중, NOT_READY). S14 완료 조건은 즐겨찾기 1개 이상(favoritesDone).
 *   S13의 '다음'은 지도 아래 바("다음 · 즐겨찾기 정리 (n개)", 0개면 비활성, P15 A-1). 마지막 화면은 S17.
 * - P31: 질문 3개로 시작(quickStart)하면 S01을 완료로 보고 S02~S11 없이 S12~S14에 들어간다(QUICK_START_OPEN). 경로·진행률 계산은 그대로.
 * - P18: S15 중개사무소 찾기 → S16 통화 준비 → S17 통화 기록을 연다(준비 중 없음). 완료 조건:
 *   S15 담은 사무소 1곳 이상(contactsDone), S16 준비 화면을 연 적 있음(callPrepDone), S17 기록 1건 이상(callLogsDone).
 *   S15·S16은 완료 조건을 채워야 "다음"으로 간다. S17이 마지막 화면이고 progress 100%.
 */
import { SCREENS, type ScreenId } from '../screens';

export type LoanChoice = 'use' | 'none';
export type LoanType = 'mortgage' | 'credit' | 'unknown';

export interface FlowState {
  loanChoice?: LoanChoice;
  loanTypes?: readonly LoanType[];
  /** S09 계산(매입가·대출)이 끝났는지. undefined면 판단하지 않는다(막지 않음) */
  fundingReady?: boolean;
  /** P14 즐겨찾기 개수(S13 다음 바·S14 완료). undefined면 판단하지 않는다 */
  favorites?: number;
  /** P18 S15에서 담은 사무소 수. undefined면 판단하지 않는다 */
  contacts?: number;
  /** P18 S16 준비 화면을 연 적 있는지 */
  callPrepOpened?: boolean;
  /** P18 S17 통화 기록 수 */
  callLogs?: number;
  /** P31 질문 3개로 시작했는지(S01 완료로 보고 S02~S11 없이 S12~S14에 들어간다) */
  quickStart?: boolean;
}

/** P31 F-4 질문 3개로 시작하면 자세한 자금 조달(S02~S11) 없이 들어가는 화면 */
export const QUICK_START_OPEN: readonly ScreenId[] = ['S12', 'S13', 'S14'];

/** 아직 만들지 않은 화면(다음 버튼을 "준비 중"으로 막는다). P18: 없음(S15~S17을 열었다) */
export const NOT_READY_SCREENS: readonly ScreenId[] = [];
/** P14 다음 화면으로 가려면 즐겨찾기가 1개 이상 있어야 하는 화면(S13 다음 바, S14 완료 조건) */
export const NEEDS_FAVORITES: readonly ScreenId[] = ['S13', 'S14'];

/** 화면 완료 조건: S14는 즐겨찾기 1개 이상 */
export function favoritesDone(state: FlowState): boolean {
  return (state.favorites ?? 0) >= 1;
}
/** P18 S15 완료: 담은 사무소 1곳 이상 */
export function contactsDone(state: FlowState): boolean {
  return (state.contacts ?? 0) >= 1;
}
/** P18 S16 완료: 사무소 하나를 골라 준비 화면을 연 적 있음 */
export function callPrepDone(state: FlowState): boolean {
  return state.callPrepOpened === true;
}
/** P18 S17 완료: 기록 1건 이상 */
export function callLogsDone(state: FlowState): boolean {
  return (state.callLogs ?? 0) >= 1;
}

/** S09 계산이 끝나야 들어가는 화면 */
export const NEEDS_FUNDING: readonly ScreenId[] = ['S10', 'S11'];

export type EntryBlock = 'funding_incomplete' | 'not_ready';

/** target 화면에 들어갈 수 없는 이유(없으면 null) */
export function entryBlock(state: FlowState, target: ScreenId): EntryBlock | null {
  if (NOT_READY_SCREENS.includes(target)) return 'not_ready';
  if (state.quickStart && QUICK_START_OPEN.includes(target)) return null;
  if (NEEDS_FUNDING.includes(target) && state.fundingReady === false) return 'funding_incomplete';
  return null;
}

/** S11 카드: 실거주면 월세 카드를 숨긴다 */
export function s11Cards(use: 'live' | 'jeonse' | 'wolse'): { rent: boolean } {
  return { rent: use !== 'live' };
}

export interface FlowPath {
  /** 확정된 경로(표시·이동 기준) */
  screens: ScreenId[];
  /** 이 화면 뒤는 사용자의 선택 전이라 정해지지 않았다. 확정이면 null */
  pendingAfter: ScreenId | null;
}

/** 표 순서(경로에 없는 화면의 앞뒤를 정할 때 쓴다) */
const ORDER: ScreenId[] = SCREENS.map((s) => s.id);

const TAIL: ScreenId[] = ['S10', 'S11', 'S12', 'S13', 'S14', 'S15', 'S16', 'S17'];
const NO_LOAN_PATH: ScreenId[] = ['S01', 'S02', 'S04', 'S09', ...TAIL];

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
  path.push('S09', ...TAIL);
  return { screens: path, pendingAfter: null };
}

/** 대출 여부 선택 전이라 이 화면에서 "다음"을 정할 수 없는지 */
export function isNextBlocked(state: FlowState, current: ScreenId): boolean {
  // 마지막 화면(S17)은 다음이 없을 뿐 막힌 것이 아니다
  if (current === ORDER[ORDER.length - 1]) return false;
  // P14: S13·S14는 즐겨찾기가 1개 이상이어야 다음으로(개수를 모르면 막지 않음). 대출 선택 전이어도 뒤 경로는 같다
  if (NEEDS_FAVORITES.includes(current)) return state.favorites !== undefined && !favoritesDone(state);
  // P18: S15는 담은 사무소, S16은 준비 화면을 연 적이 있어야 다음으로(모르면 막지 않음)
  if (current === 'S15') return state.contacts !== undefined && !contactsDone(state);
  if (current === 'S16') return state.callPrepOpened !== undefined && !callPrepDone(state);
  const { screens, pendingAfter } = buildPath(state);
  if (pendingAfter === null) return false;
  return current === pendingAfter || !screens.includes(current);
}

export function nextScreen(state: FlowState, current: ScreenId): ScreenId | undefined {
  if (isNextBlocked(state, current)) return undefined;
  // S13 뒤(S14~S17)는 대출 선택과 상관없이 같은 순서
  const t = TAIL.indexOf(current);
  if (t >= TAIL.indexOf('S13')) return TAIL[t + 1];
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
  // S14~S17의 앞은 대출 선택과 상관없이 TAIL 순서
  const t = TAIL.indexOf(current);
  if (t > TAIL.indexOf('S13')) return TAIL[t - 1];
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
