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
import { readPurposeParam } from '../domain/purpose';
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
import { useAnalysisStore } from '../store/analysis';
import { useUiPrefs } from '../store/uiPrefs';
import { setPurposeWithPreselect } from './purposeStore';

export type ApplyMode = 'fill' | 'replace';
export type RowOutcome = 'new' | 'changed' | 'kept';

export interface PreviewRow {
  key: string;
  label: string;
  currentText: string;
  linkText: string;
  source: LinkSource;
  /** P42d AI가 추론한 까닭(있을 때만) */
  why?: string;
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
      ...(e.why ? { why: e.why } : {}),
      outcome,
      locked: !!cur?.locked,
    });
  }
  return rows.sort((a, b) => (ORDER.get(a.key) ?? 9999) - (ORDER.get(b.key) ?? 9999));
}

/** 줄 순서 = conditionForm 항목 순서 */
const ORDER = new Map<string, number>(CONDITION_DEFS.map((d, i) => [d.key, i]));

export function previewCounts(rows: readonly PreviewRow[]): Record<RowOutcome, number> & { inferred: number } {
  const out: Record<RowOutcome, number> & { inferred: number } = { new: 0, changed: 0, kept: 0, inferred: 0 };
  for (const r of rows) {
    out[r.outcome]++;
    // P42d AI가 추론한 항목 수(받는 쪽 결과와 상관없이 링크에 추론으로 온 줄)
    if (r.source === 'llm') out.inferred++;
  }
  return out;
}

const withWhy = (c: Change, why: string | undefined): Change => (why ? { ...c, why } : c);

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
      out.push(withWhy({ key, value: e.value, source: e.s }, e.why));
    } else {
      if (same && cur && (cur.source === e.s || cur.locked)) continue;
      // 덮을 수 없어 '내가 고름'으로 넣는 칸은 why를 붙이지 않는다(merge가 user면 지움)
      out.push(withWhy({ key, value: e.value, source: take ? e.s : 'user' }, take ? e.why : undefined));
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
export const linkAppliedText = (n: number, derived: number, inferred = 0): string => {
  if (n === 0) return '바뀐 조건이 없어요';
  const head = `조건 ${n}개를 넣었어요${inferred > 0 ? `(추론 ${inferred}개)` : ''}`;
  return derived > 0 ? `${head} · 답에서 ${derived}개를 정했어요` : head;
};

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

/**
 * P53 3-2 조건 없이 목적만 든 주소(`#purpose=…`·`?purpose=…`, `c=` 없음)를 읽는다: 유효한 3종이면 저장값보다 먼저 적용하고
 * 주소에서 지운다(replace). 틀린 값·unset은 무시(저장값 그대로)하고 지운다. `c=`가 있으면 링크 미리보기가 목적을 함께 다룬다.
 * 적용했으면 그 목적을 돌려준다.
 */
export function readPurposeFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const { hash, search, pathname } = window.location;
  if (/(^#|&)c=/.test(hash)) return null;
  const has = (s: string) => /(?:^[#?]|&)purpose=/.test(s);
  if (!has(hash) && !has(search)) return null;
  const p = readPurposeParam(hash) ?? readPurposeParam(search);
  if (p) setPurposeWithPreselect(p);
  const strip = (s: string, lead: '#' | '?') => {
    const q = new URLSearchParams(s.replace(/^[#?]/, ''));
    q.delete('purpose');
    const out = q.toString();
    return out ? `${lead}${out}` : '';
  };
  window.history.replaceState(window.history.state, '', `${pathname}${strip(search, '?')}${strip(hash, '#')}`);
  return p;
}

/**
 * P48 D129 링크·붙여넣기·연결 코드에 '역 가까움' 기준(m)이 있으면 섹션 preferences.stationM에 넣는다(칩 목록 값만 — 읽을 때 이미 거름).
 * 없으면 지금 기준 그대로. 조건 프로필 항목이 아니라 [되돌리기] 묶음에는 들어가지 않는다. 넣었으면 true.
 */
export function applyLinkStation(link: Pick<ParsedLink, 'stationM'>): boolean {
  if (typeof link.stationM !== 'number') return false;
  const s = useAnalysisStore.getState();
  if (s.preferences.stationM === link.stationM) return false;
  s.setSection('preferences', { stationM: link.stationM, stationMigrated: undefined });
  return true;
}

/** 링크 조건 적용 → 규칙표 → 빈 칸 팝업 → 10초 되돌리기 */
export function applyLinkConditions(link: ParsedLink, mode: ApplyMode): LinkApplyResult {
  applyLinkStation(link);
  const p0 = ensureProfile();
  const changes = changesFor(link, p0, mode);
  const out = changes.length ? applyConditionChanges(changes, 'link') : null;
  // P53 3-2 링크의 목적이 저장값보다 먼저(유효한 3종만 — 없거나 틀리면 저장값 그대로). 활용 방식 미리 고르기는 D176 규칙 그대로
  if (link.purpose) setPurposeWithPreselect(link.purpose);
  const derived = out ? out.derived.filter((x) => !x.clear).length : 0;
  const remaining = pickQuestions(ensureProfile(), 3, { auto: true, skipped: useConditionUi.getState().skipped }).length;
  const batchId = out?.batch?.id ?? null;
  const inferred = changes.filter((c) => c.source === 'llm' && out?.appliedKeys.includes(c.key)).length;
  showUndo(linkAppliedText(out?.appliedKeys.length ?? 0, derived, inferred), batchId);
  const popupOpened = remaining > 0;
  // P53 첫 방문에 목적이 든 링크로 들어왔으면 팝업 맨 앞에 목적 단계(그 카드가 미리 골라져 있음 — 단계는 건너뛰지 않음)
  if (popupOpened) openQuestionPopup('paste', null, { purpose: !!link.purpose && !useUiPrefs.getState().firstVisitDismissed });
  return { batchId, applied: out?.appliedKeys.length ?? 0, derived, remaining, popupOpened };
}
