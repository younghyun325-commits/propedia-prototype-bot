/**
 * P31 조건 합치기 규칙(설계서 7.1). 순수 함수 — 시각(now)·묶음 id는 부르는 쪽이 넘긴다.
 *
 *  1. 잠긴 값(user)은 user만 바꾼다. 다른 출처의 값은 덮지 않고 suggestion("바꿀까요?")으로 돌려준다.
 *  2·3. P40 0-C 덮어쓰기 표(domain/conditionSources canOverwrite): user > said > llm > derived > default, 같은 출처는 새 값.
 *     (P31의 "필수 조건은 derived > llm_inferred, 선호 조건은 AI 값 그대로" 예외는 없앴다 — D55)
 *  4. 값이 바뀌면 잠기지 않은 파생 값만 다시 계산 대상으로 표시하고(recompute), 형식(zod)을 검사하고, 이력에 한 줄 남긴다.
 *
 * P39(AI 붙여 넣기·#c= 링크)도 이 함수를 그대로 쓴다. 모양(인자·반환)을 바꾸지 않는다.
 */
import { dependentsOf, fieldDef, sameValue } from './fields';
import { SOURCE_RANK, canOverwrite, isLockedSource } from '../../domain/conditionSources';
import {
  HISTORY_MAX,
  type Change,
  type ConditionField,
  type ConditionProfile,
  type FieldKind,
  type HistoryBatch,
  type HistoryLine,
  type Source,
  type Suggestion,
  type Via,
} from './types';

export { SOURCE_RANK };

export interface MergeCtx {
  key: string;
  kind: FieldKind;
  now: string;
  via: Via;
  /** 제안 문장(없으면 기본 문장) */
  message?: string;
  /** 제안 id(없으면 key + now) */
  suggestionId?: string;
}

export interface MergeResult {
  field: ConditionField;
  /** 잠긴 값이라 덮지 않고 남긴 제안 */
  suggestion?: Suggestion;
  /** 값·출처·잠금이 바뀐 경우 이력 한 줄 */
  history?: HistoryLine;
  /** 다시 계산할 잠기지 않은 파생 필드(부르는 쪽이 지금 잠금 상태로 거른다) */
  recompute?: string[];
  /** 형식 검사에 걸려 받지 않은 이유 */
  rejected?: 'locked' | 'lower_rank' | 'invalid';
}

/** 새 필드(아직 프로필에 없을 때) */
export function blankField(now: string, value: unknown = null): ConditionField {
  return { value, source: 'default', locked: false, confirmed: false, updatedAt: now };
}

// MergeCtx.kind는 P31 모양을 지키려고 남겨 둔다(P40부터 종류별 예외 없음 — 판정에 쓰지 않음)
function accepts(current: ConditionField, incoming: Source): boolean {
  if (current.locked) return incoming === 'user';
  return canOverwrite(current.source, incoming);
}

export function mergeField(
  current: ConditionField | null,
  incoming: Change,
  ctx: MergeCtx,
): MergeResult {
  const cur = current ?? blankField(ctx.now);
  const def = fieldDef(ctx.key);
  if (!accepts(cur, incoming.source)) {
    if (cur.locked && !sameValue(cur.value, incoming.value))
      return {
        field: cur,
        suggestion: {
          id: ctx.suggestionId ?? `${ctx.key}@${ctx.now}`,
          key: ctx.key,
          value: incoming.value,
          source: incoming.source,
          message: ctx.message ?? `${def?.label ?? ctx.key}을(를) 바꿀까요?`,
          at: ctx.now,
          via: ctx.via,
        },
        rejected: 'locked',
      };
    return { field: cur, rejected: cur.locked ? 'locked' : 'lower_rank' };
  }
  if (def && !def.schema.safeParse(incoming.value ?? null).success) return { field: cur, rejected: 'invalid' };
  const locked = isLockedSource(incoming.source);
  const next: ConditionField = {
    ...cur,
    value: incoming.value ?? null,
    source: incoming.source,
    locked,
    confirmed: locked ? true : cur.confirmed && sameValue(cur.value, incoming.value),
    updatedAt: ctx.now,
    ...(incoming.basis !== undefined ? { basis: incoming.basis } : {}),
  };
  if (incoming.basis === undefined) delete next.basis;
  // P42d why는 AI가 보낸 값(said·llm)에만 남긴다 — 사용자가 바꾸면(user) 지우고, 답에서 정함(derived)은 basis(규칙 reason)를 쓴다
  if (incoming.why && (incoming.source === 'said' || incoming.source === 'llm')) next.why = incoming.why;
  else delete next.why;
  // 값을 새로 받으면 규칙표의 '해당 없음'은 풀린다
  delete next.na;
  if (!locked && incoming.source !== 'derived') delete next.calcRef;
  const changed =
    !sameValue(cur.value, next.value) ||
    cur.source !== next.source ||
    cur.locked !== next.locked ||
    !!cur.na !== !!next.na ||
    (cur.why ?? '') !== (next.why ?? '');
  if (!changed) return { field: cur };
  return {
    field: next,
    history: { key: ctx.key, before: current, after: next },
    recompute: sameValue(cur.value, next.value) ? [] : dependentsOf(ctx.key),
  };
}

export interface ApplyResult {
  profile: ConditionProfile;
  /** 받은 변경(섹션에 쓸 값) */
  applied: Change[];
  /** 잠긴 값이라 남긴 제안 */
  suggestions: Suggestion[];
  /** 이번 묶음(받은 변경이 없으면 null) */
  batch: HistoryBatch | null;
  /** 다시 계산할 파생 필드(잠긴 것 제외) */
  recompute: string[];
}

/** 이력 상한(오래된 것부터 지움) */
export function capHistory(h: readonly HistoryBatch[]): HistoryBatch[] {
  return h.length > HISTORY_MAX ? h.slice(h.length - HISTORY_MAX) : [...h];
}

/**
 * 여러 필드를 한 묶음으로 합친다. 되돌리기는 묶음 단위(revertBatch).
 * opts.batchId·now는 부르는 쪽이 정한다(순수 함수).
 */
export function applyChanges(
  profile: ConditionProfile,
  changes: readonly Change[],
  via: Via,
  opts: { now: string; batchId: string; messages?: Record<string, string> },
): ApplyResult {
  const fields = { ...profile.fields };
  const lines: HistoryLine[] = [];
  const applied: Change[] = [];
  const suggestions: Suggestion[] = [];
  const recompute = new Set<string>();
  for (const c of changes) {
    const def = fieldDef(c.key);
    const r = mergeField(fields[c.key] ?? null, c, {
      key: c.key,
      kind: def?.kind ?? 'required',
      now: opts.now,
      via,
      message: opts.messages?.[c.key],
      suggestionId: `${opts.batchId}:${c.key}`,
    });
    if (r.suggestion) suggestions.push(r.suggestion);
    if (r.history) {
      fields[c.key] = r.field;
      lines.push(r.history);
      applied.push(c);
      for (const k of r.recompute ?? []) recompute.add(k);
    }
  }
  for (const k of [...recompute]) if (fields[k]?.locked) recompute.delete(k);
  const batch: HistoryBatch | null = lines.length ? { id: opts.batchId, at: opts.now, via, lines } : null;
  // 같은 키의 오래된 제안은 새 제안으로 바꾼다. 받아들인 키의 제안은 지운다
  const touched = new Set([...applied.map((c) => c.key), ...suggestions.map((s) => s.key)]);
  return {
    profile: {
      ...profile,
      fields,
      history: batch ? capHistory([...profile.history, batch]) : profile.history,
      suggestions: [...profile.suggestions.filter((s) => !touched.has(s.key)), ...suggestions],
    },
    applied,
    suggestions,
    batch,
    recompute: [...recompute],
  };
}

/**
 * 묶음 되돌리기: 그 묶음의 줄마다 이전 필드(값·출처·잠금)로 돌린다. 되돌린 것도 이력 한 묶음(revertOf).
 * 반환 restored는 섹션에 다시 쓸 (키, 값).
 */
export function revertBatch(
  profile: ConditionProfile,
  batchId: string,
  opts: { now: string; batchId: string; via?: Via },
): { profile: ConditionProfile; restored: { key: string; value: unknown }[]; batch: HistoryBatch | null } {
  const b = profile.history.find((x) => x.id === batchId);
  if (!b || !b.lines.length) return { profile, restored: [], batch: null };
  const fields = { ...profile.fields };
  const lines: HistoryLine[] = [];
  const restored: { key: string; value: unknown }[] = [];
  for (const l of [...b.lines].reverse()) {
    const before = l.before ?? blankField(opts.now, fieldDef(l.key)?.v8Default ?? null);
    const prev = fields[l.key] ?? null;
    const back: ConditionField = { ...before, updatedAt: opts.now };
    fields[l.key] = back;
    lines.push({ key: l.key, before: prev, after: back });
    restored.push({ key: l.key, value: back.value });
  }
  const batch: HistoryBatch = { id: opts.batchId, at: opts.now, via: opts.via ?? b.via, lines, revertOf: b.id };
  return {
    profile: { ...profile, fields, history: capHistory([...profile.history, batch]) },
    restored,
    batch,
  };
}
