/** 진행 상황 체크리스트 상태 계산(순수 함수) */
import { buildPath, skippedScreens, undecidedScreens } from '../engine/flow';
import type { ScreenId } from '../screens';
import type { AnalysisSections } from '../store/analysis';
import { SCREEN_SECTION, isComplete } from '../store/validation';

export type CheckState = 'done' | 'active' | 'todo' | 'skipped' | 'undecided';

export const STATE_TEXT: Record<CheckState, string> = {
  done: '완료',
  active: '진행 중',
  todo: '예정',
  skipped: '건너뜀',
  undecided: '선택 전',
};

/** 입력 단계(S01~S09)의 진행 상태 목록. 순수 계산. */
export function checklist(
  current: ScreenId,
  s: AnalysisSections,
): { id: ScreenId; state: CheckState }[] {
  const flow = { loanChoice: s.funding.loanChoice, loanTypes: s.funding.loanTypes };
  const path = buildPath(flow).screens;
  const skipped = new Set(skippedScreens(flow));
  const undecided = new Set(undecidedScreens(flow));
  const order: ScreenId[] = ['S01', 'S02', 'S03', 'S04', 'S05', 'S06', 'S07', 'S08', 'S09'];
  const curIdx = path.indexOf(current);
  const out: { id: ScreenId; state: CheckState }[] = [];
  for (const id of order) {
    if (id === current) out.push({ id, state: 'active' });
    else if (undecided.has(id)) {
      // 선택 전: S04(대출 없음 전용)는 표시하지 않는다
      if (id !== 'S04') out.push({ id, state: 'undecided' });
    } else if (skipped.has(id)) {
      // 대출 함께 보기 경로의 S04는 원래 없는 화면이라 표시하지 않는다
      if (id !== 'S04') out.push({ id, state: 'skipped' });
    } else {
      const i = path.indexOf(id);
      const section = SCREEN_SECTION[id];
      const complete = section ? isComplete(section, s) : true;
      out.push({ id, state: curIdx >= 0 && i < curIdx && complete ? 'done' : 'todo' });
    }
  }
  return out;
}
