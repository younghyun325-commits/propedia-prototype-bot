/**
 * P41 C-3 조건 링크(또는 AI 답)에서 읽은 조건의 미리보기 줄·적용(앱 쪽). 읽기·형식은 domain/conditionLink(서버와 같은 함수).
 *
 * 적용 방식(0-C, D68):
 *  - [빈 칸만 채우기](기본): 덮어쓰기 표(user > said > llm > derived > default, 잠긴 값은 user만) 그대로 — 내가 고른 값은 바뀌지 않는다.
 *  - [링크 조건으로 바꾸기]: 링크에 있는 항목을 링크 값으로 바꾼다(링크에 없는 항목은 그대로). 덮어쓰기 표로 덮을 수 없는 칸(내가 고른 값 등)은
 *    사용자가 이 단추를 직접 고른 것이므로 '내가 고름'(user)으로 넣는다. 그 밖은 링크 출처 그대로.
 *  - 어느 쪽이든 한 묶음(via 'link')으로 넣고 규칙표를 돌린 뒤, 판정에 필요한 빈 칸이 남으면 빈 칸 팝업(P40 0-C 2번과 같은 조건),
 *    10초 동안 [되돌리기](lib/conditionUiStore showUndo → revertConditionBatch).
 * 링크 글·붙여 넣은 글은 저장하지 않는다(읽은 조건 값만 프로필에 들어간다). 어디로도 보내지 않는다.
 */
import { CONDITION_DEFS, conditionDef, conditionLabel } from '../domain/conditionForm';
import { readConditionLink, type LinkEntry, type LinkSource, type ParsedLink } from '../domain/conditionLink';
import { dongNameOf } from '../domain/dongNames';
import { LINK_COPY } from './conditionCopy';
import { canOverwrite } from '../domain/conditionSources';
import { isEmptyField } from '../domain/deriveConditions';
import { pickQuestions } from '../domain/pickQuestions';
import { sameValue } from '../engine/conditions/fields';
import type { Change, ConditionProfile } from '../engine/conditions/types';
import { applyConditionChanges, ensureProfile } from './conditionProfileStore';
import { fieldValueText } from './conditionChips';
import { dropLinkHash, openLinkPreview, openQuestionPopup, showUndo, useConditionUi } from './conditionUiStore';

export type ApplyMode = 'fill' | 'replace';
export type RowOutcome = 'new' | 'changed' | 'kept';

export interface PreviewRow {
  key: string;
  label: string;
  currentText: string;
  linkText: string;
  source: LinkSource;
  /** [빈 칸만 채우기] 기준 결과 */
  outcome: RowOutcome;
  /** 지금 값이 내가 고른 값(잠김)이라 [빈 칸만 채우기]로는 바뀌지 않음 */
  locked: boolean;
}

function canTake(profile: ConditionProfile, key: string, s: LinkSource): boolean {
  const cur = profile.fields[key];
  if (!cur) return true;
  if (cur.locked) return s === 'user';
  return canOverwrite(cur.source, s);
}

/** 미리보기 줄(항목 순서 = conditionForm 순서) */
export function previewRows(link: ParsedLink, profile: ConditionProfile, dongName: (b: string) => string = (b) => dongNameOf(b) ?? b): PreviewRow[] {
  const rows: PreviewRow[] = [];
  for (const [key, e] of Object.entries(link.entries)) {
    const def = conditionDef(key);
    if (!def) continue;
    const cur = profile.fields[key];
    const take = canTake(profile, key, e.s);
    const empty = !cur || isEmptyField(cur) || cur.source === 'default';
    const same = !!cur && !cur.na && sameValue(cur.value, e.value);
    const outcome: RowOutcome = !take ? 'kept' : empty ? 'new' : same ? 'kept' : 'changed';
    rows.push({
      key,
      label: conditionLabel(key),
      currentText: fieldValueText(key, cur?.value ?? null, dongName, { na: !!cur?.na }),
      linkText: fieldValueText(key, e.value, dongName),
      source: e.s,
      outcome,
      locked: !!cur?.locked,
    });
  }
  return rows.sort((a, b) => (ORDER.get(a.key) ?? 9999) - (ORDER.get(b.key) ?? 9999));
}

/** 줄 순서 = conditionForm 항목 순서 */
const ORDER = new Map<string, number>(CONDITION_DEFS.map((d, i) => [d.key, i]));

export function previewCounts(rows: readonly PreviewRow[]): Record<RowOutcome, number> {
  const out: Record<RowOutcome, number> = { new: 0, changed: 0, kept: 0 };
  for (const r of rows) out[r.outcome]++;
  return out;
}

/** 적용할 변경(방식별) */
export function changesFor(link: ParsedLink, profile: ConditionProfile, mode: ApplyMode): Change[] {
  const out: Change[] = [];
  for (const [key, e] of Object.entries(link.entries) as [string, LinkEntry][]) {
    const cur = profile.fields[key];
    const take = canTake(profile, key, e.s);
    const same = !!cur && !cur.na && sameValue(cur.value, e.value);
    if (mode === 'fill') {
      if (!take) continue;
      if (same && cur && cur.source !== 'default') continue;
      out.push({ key, value: e.value, source: e.s });
    } else {
      if (same && cur && (cur.source === e.s || cur.locked)) continue;
      out.push({ key, value: e.value, source: take ? e.s : 'user' });
    }
  }
  return out;
}

export interface LinkApplyResult {
  batchId: string | null;
  applied: number;
  derived: number;
  remaining: number;
  popupOpened: boolean;
}

export const LINK_UNDO_MS = 10_000;
export const linkAppliedText = (n: number, derived: number): string =>
  n === 0 ? '바뀐 조건이 없어요' : derived > 0 ? `조건 ${n}개를 넣었어요 · 답에서 ${derived}개를 정했어요` : `조건 ${n}개를 넣었어요`;

/** 주소의 `#c=`를 읽는다: 읽으면 미리보기, 못 읽으면 안내 한 줄 + 주소에서 지움(지금 조건 그대로) */
export function readLinkFromHash(hash: string = typeof window === 'undefined' ? '' : window.location.hash): void {
  if (!/(^#|&)c=/.test(hash)) return;
  const r = readConditionLink(hash);
  if (r.ok) openLinkPreview(r.link);
  else {
    dropLinkHash();
    showUndo(LINK_COPY.bad, null);
  }
}

/** 링크 조건 적용 → 규칙표 → 빈 칸 팝업 → 10초 되돌리기 */
export function applyLinkConditions(link: ParsedLink, mode: ApplyMode): LinkApplyResult {
  const p0 = ensureProfile();
  const changes = changesFor(link, p0, mode);
  const out = changes.length ? applyConditionChanges(changes, 'link') : null;
  const derived = out ? out.derived.filter((x) => !x.clear).length : 0;
  const remaining = pickQuestions(ensureProfile(), 3, { auto: true, skipped: useConditionUi.getState().skipped }).length;
  const batchId = out?.batch?.id ?? null;
  showUndo(linkAppliedText(out?.appliedKeys.length ?? 0, derived), batchId);
  const popupOpened = remaining > 0;
  if (popupOpened) openQuestionPopup('paste', null);
  return { batchId, applied: out?.appliedKeys.length ?? 0, derived, remaining, popupOpened };
}
