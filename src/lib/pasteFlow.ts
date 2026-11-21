/**
 * P40 F AI 붙여넣기 흐름 잇기: 붙여 넣은 대화를 앱 안에서 읽은 결과(키·값·사용자가 말했는지)를 받아
 *  setCondition 규칙(said | llm, lib/conditionProfileStore applyPastedConditions) → 규칙표(C-3) → 빈 칸 고르기(C-4) →
 *  판정에 필요한 빈 칸이 남으면 빈 칸 팝업(0-C 저절로 열리는 때 2) + 결과 한 줄 "AI가 n개를 채웠어요 · 답에서 m개를 정했어요 · 남은 질문 k개".
 * 앱이 외부 AI를 부르지 않는다. 붙여넣기 화면·글 읽기는 P41에서 이 함수를 부른다(지금 화면에는 입구가 없다 — S01 '준비 중' 단추).
 */
import { applyPastedConditions, ensureProfile, type PastedCondition } from './conditionProfileStore';
import { pickQuestions } from '../domain/pickQuestions';
import { openQuestionPopup, showPasteNotice, useConditionUi } from './conditionUiStore';
import { pasteNoticeText } from './conditionCopy';

export interface PasteFlowResult {
  filled: number;
  inferred: number;
  derived: number;
  remaining: number;
  rejected: string[];
  notice: string;
  popupOpened: boolean;
  /** P41 넣은 묶음 id(10초 [되돌리기]) */
  batchId: string | null;
}

export function runPasteFlow(entries: readonly PastedCondition[]): PasteFlowResult {
  const out = applyPastedConditions(entries);
  const remaining = pickQuestions(ensureProfile(), 3, { auto: true, skipped: useConditionUi.getState().skipped }).length;
  const notice = pasteNoticeText(out.filled, out.derived, remaining, out.inferred);
  showPasteNotice(notice);
  const popupOpened = remaining > 0;
  if (popupOpened) openQuestionPopup('paste', null);
  return { ...out, remaining, notice, popupOpened };
}
