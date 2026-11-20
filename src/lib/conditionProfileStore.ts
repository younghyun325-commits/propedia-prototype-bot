/**
 * P31 조건 프로필을 store에 읽고 쓰는 곳(화면 묶음과 함께 받는다 — 첫 화면 묶음에 엔진·zod를 넣지 않음).
 *
 * - ensureProfile: 프로필이 없으면(v8 저장값·프리셋) 섹션에서 옮기고, 형식이 틀리면(손상) 섹션에서 다시 만들고(원본 백업·안내 한 번),
 *   자세히 입력(setSection)으로 바뀐 값을 맞춘다(reconcileProfile, via 'detail').
 * - applyConditionChanges: 여러 필드를 한 묶음으로(engine/conditions/merge applyChanges) → 받은 값을 섹션에 쓴다.
 * - revertConditionBatch·resetFieldToAuto·acceptSuggestion·dismissSuggestion·confirmField.
 * 값은 섹션과 늘 같게 둔다(계산 원본은 섹션 — 기존 화면 숫자가 바뀌지 않는다).
 */
import { useEffect, useMemo } from 'react';
import { useAnalysisStore, useSections, type AnalysisSections, type FundingInput } from '../store/analysis';
import { backupRaw, useRecoveryNotice } from '../store/recovery';
import { applyChanges, capHistory, revertBatch } from '../engine/conditions/merge';
import {
  BASIS,
  completeProfile,
  initialField,
  profileFromSections,
  reconcileProfile,
  writeFields,
} from '../engine/conditions/profile';
import { FIELD_DEFS, fieldDef, sameValue } from '../engine/conditions/fields';
import { ConditionProfileSchema } from '../engine/conditions/schema';
import type {
  Change,
  ConditionField,
  ConditionProfile,
  CountSnapshot,
  HistoryBatch,
  Via,
} from '../engine/conditions/types';

let seq = 0;
export const newBatchId = (): string => {
  seq += 1;
  try {
    return crypto.randomUUID();
  } catch {
    return `b${Date.now().toString(36)}${seq}`;
  }
};
const nowIso = () => new Date().toISOString();

export const PROFILE_DAMAGED_MESSAGE = '저장된 조건 기록 일부를 읽지 못해 지금 입력값으로 다시 만들었어요';

/** 섹션 묶음(store 상태 → 섹션) */
function sectionsOf(st: AnalysisSections): AnalysisSections {
  return {
    conditions: st.conditions,
    listing: st.listing,
    preferences: st.preferences,
    funding: st.funding,
    loanCommon: st.loanCommon,
    credit: st.credit,
    mortgage: st.mortgage,
    selectedProducts: st.selectedProducts,
    opportunity: st.opportunity,
    assumptions: st.assumptions,
    regions: st.regions,
    map: st.map,
  };
}

/**
 * 저장값 + 섹션 → 맞춘 프로필(순수에 가까움: 손상 안내만 부수 효과). 바뀐 것이 없으면 같은 객체.
 */
export function resolveProfile(
  stored: ConditionProfile | null,
  s: AnalysisSections,
  opts: { now?: string; nowMs?: number; onDamaged?: (raw: unknown) => void } = {},
): ConditionProfile {
  const now = opts.now ?? nowIso();
  const nowMs = opts.nowMs ?? Date.parse(now);
  let p: ConditionProfile;
  if (stored === null) p = profileFromSections(s, { now, batchId: newBatchId() });
  else if (!ConditionProfileSchema.safeParse(stored).success) {
    opts.onDamaged?.(stored);
    p = profileFromSections(s, { now, batchId: newBatchId(), note: false });
  } else p = stored;
  const done = completeProfile(p, s, now);
  return reconcileProfile(done, s, { now, nowMs, batchId: newBatchId(), via: 'detail' });
}

const damaged = (raw: unknown) => {
  try {
    backupRaw(JSON.stringify({ conditionProfile: raw }));
  } catch {
    /* 백업 실패해도 화면은 그대로 */
  }
  useRecoveryNotice.setState({ message: PROFILE_DAMAGED_MESSAGE });
};

/** store의 프로필을 맞춰 두고 돌려준다(화면 이벤트에서 부른다) */
export function ensureProfile(): ConditionProfile {
  const st = useAnalysisStore.getState();
  const p = resolveProfile(st.conditionProfile, sectionsOf(st), { onDamaged: damaged });
  if (p !== st.conditionProfile) useAnalysisStore.setState({ conditionProfile: p });
  return p;
}

/** 화면용: 맞춘 프로필(렌더 중에는 계산만, 저장은 effect) */
export function useConditionProfile(): ConditionProfile {
  const stored = useAnalysisStore((s) => s.conditionProfile);
  const sections = useSections();
  const profile = useMemo(() => resolveProfile(stored, sections), [stored, sections]);
  useEffect(() => {
    if (profile !== useAnalysisStore.getState().conditionProfile) {
      // 손상이면 안내는 여기서 한 번(렌더 중 부수 효과를 피함)
      const cur = useAnalysisStore.getState().conditionProfile;
      if (cur !== null && !ConditionProfileSchema.safeParse(cur).success) damaged(cur);
      useAnalysisStore.setState({ conditionProfile: profile });
    }
  }, [profile]);
  return profile;
}

/** 적용한 키의 프로필 값을 섹션 계산값으로 맞춘다(정렬·기본 단계 등 표기 통일) */
function normalize(p: ConditionProfile, s: AnalysisSections, keys: readonly string[]): ConditionProfile {
  let fields = p.fields;
  for (const k of keys) {
    const d = fieldDef(k);
    const f = fields[k];
    if (!d || !f || k === 'price.limit' || k === 'funding.chosen') continue;
    const eff = d.effective(s);
    if (!sameValue(eff, f.value)) fields = { ...fields, [k]: { ...f, value: eff } };
  }
  if (fields === p.fields) return p;
  // 이력 마지막 묶음의 after도 같은 값으로
  const last = p.history[p.history.length - 1];
  const history =
    last && last.lines.some((l) => keys.includes(l.key))
      ? [...p.history.slice(0, -1), { ...last, lines: last.lines.map((l) => (fields[l.key] && keys.includes(l.key) ? { ...l, after: fields[l.key]! } : l)) }]
      : p.history;
  return { ...p, fields, history };
}

export interface ApplyOutcome {
  batch: HistoryBatch | null;
  appliedKeys: string[];
  suggestionKeys: string[];
}

/** 여러 조건을 한 묶음으로 바꾼다(칩·질문 3개·조건 넓혀 보기). 받은 값은 섹션에 쓴다 */
export function applyConditionChanges(
  changes: readonly Change[],
  via: Via,
  opts: { messages?: Record<string, string>; extraSections?: (s: AnalysisSections) => AnalysisSections } = {},
): ApplyOutcome {
  const p0 = ensureProfile();
  const st = useAnalysisStore.getState();
  const now = nowIso();
  const r = applyChanges(p0, changes, via, { now, batchId: newBatchId(), messages: opts.messages });
  let s = writeFields(
    sectionsOf(st),
    r.applied.map((c) => ({ key: c.key, field: r.profile.fields[c.key]! })),
  );
  if (opts.extraSections) s = opts.extraSections(s);
  const keys = r.applied.map((c) => c.key);
  const profile = normalize(r.profile, s, keys);
  useAnalysisStore.setState({ ...s, conditionProfile: profile, updatedAt: Date.now() });
  return { batch: r.batch, appliedKeys: keys, suggestionKeys: r.suggestions.map((x) => x.key) };
}

/** 묶음 되돌리기(값·출처·잠금 함께) */
export function revertConditionBatch(batchId: string, via: Via = 'chip'): HistoryBatch | null {
  const p0 = ensureProfile();
  const st = useAnalysisStore.getState();
  const r = revertBatch(p0, batchId, { now: nowIso(), batchId: newBatchId(), via });
  if (!r.batch) return null;
  const s = writeFields(
    sectionsOf(st),
    r.restored.map((x) => ({ key: x.key, field: r.profile.fields[x.key]! })),
  );
  const profile = normalize(r.profile, s, r.restored.map((x) => x.key));
  useAnalysisStore.setState({ ...s, conditionProfile: profile, updatedAt: Date.now() });
  return r.batch;
}

/** "자동값으로 되돌리기": 잠금을 풀고 자동값(파생 또는 기본값)으로. 이력에 남긴다 */
export function resetFieldToAuto(key: string): HistoryBatch | null {
  const p0 = ensureProfile();
  const d = fieldDef(key);
  if (!d) return null;
  const st = useAnalysisStore.getState();
  const now = nowIso();
  let s = d.write(sectionsOf(st), null);
  // 보유 자산 합계를 지우면 세부의 합으로 돌아간다
  const auto: ConditionField = { ...initialField(key, s, now), confirmed: true };
  if (key === 'price.limit') auto.basis = BASIS.limitPending;
  const before = p0.fields[key] ?? null;
  if (before && !before.locked && before.source === auto.source && sameValue(before.value, auto.value)) return null;
  const batch: HistoryBatch = { id: newBatchId(), at: now, via: 'chip', lines: [{ key, before, after: auto }] };
  const profile: ConditionProfile = {
    ...p0,
    fields: { ...p0.fields, [key]: auto },
    history: capHistory([...p0.history, batch]),
    suggestions: p0.suggestions.filter((x) => x.key !== key),
  };
  if (key === 'funding.chosen') s = { ...s, funding: { ...s.funding, chosen: null } };
  useAnalysisStore.setState({ ...s, conditionProfile: profile, updatedAt: Date.now() });
  return batch;
}

/** 칩을 열면 확인한 것으로(점선 → 실선). 이력에는 남기지 않는다 */
export function confirmField(key: string): void {
  const p = ensureProfile();
  const f = p.fields[key];
  if (!f || f.confirmed) return;
  useAnalysisStore.setState({ conditionProfile: { ...p, fields: { ...p.fields, [key]: { ...f, confirmed: true } } } });
}

/** 제안 받아들이기 → 그 값으로(내가 입력, 고정) */
export function acceptSuggestion(id: string): ApplyOutcome | null {
  const p = ensureProfile();
  const sg = p.suggestions.find((x) => x.id === id);
  if (!sg) return null;
  return applyConditionChanges([{ key: sg.key, value: sg.value, source: 'user_edited' }], 'chip');
}

export const SUGGESTION_KEPT_NOTE = '제안을 받지 않고 그대로 두었어요';

/** 제안 그대로 두기 → 제안을 지우고 이력에 한 줄(줄 없는 묶음) */
export function dismissSuggestion(id: string): void {
  const p = ensureProfile();
  const sg = p.suggestions.find((x) => x.id === id);
  if (!sg) return;
  const label = fieldDef(sg.key)?.label ?? sg.key;
  const batch: HistoryBatch = { id: newBatchId(), at: nowIso(), via: 'chip', lines: [], note: `${label}: ${SUGGESTION_KEPT_NOTE}` };
  useAnalysisStore.setState({
    conditionProfile: { ...p, suggestions: p.suggestions.filter((x) => x.id !== id), history: capHistory([...p.history, batch]) },
  });
}

/** 마지막 개수 스냅샷(알림 "n곳 → m곳") */
export function setLastCount(c: Omit<CountSnapshot, 'at'>): void {
  const p = ensureProfile();
  if (p.lastCount && p.lastCount.total === c.total && sameValue(p.lastCount.byDong, c.byDong)) return;
  useAnalysisStore.setState({ conditionProfile: { ...p, lastCount: { ...c, at: nowIso() } } });
}

/** 파생 결과(deriveProfile)를 저장 */
export function saveDerived(next: ConditionProfile): void {
  const cur = useAnalysisStore.getState().conditionProfile;
  if (cur !== next) useAnalysisStore.setState({ conditionProfile: next });
}

/** 질문 3개 표시(대출 칩 "아직 안 넣음") */
export function markQuickStart(loanWanted: boolean): void {
  const p = ensureProfile();
  useAnalysisStore.setState({ conditionProfile: { ...p, quickStart: { at: nowIso(), loanWanted } } });
}

/**
 * S02 세부(현금·처분 자산·돌려받을 보증금)를 고칠 때: 보유 자산 합계(질문 3개·칩)가 잠기지 않았으면 지워 세부의 합을 쓰게 한다.
 * 잠겼으면 그대로 두고, 세부의 합은 칩에서 "바꿀까요?" 제안으로 보인다(deriveProfile).
 */
export function fundingDetailPatch(patch: Partial<FundingInput>): Partial<FundingInput> {
  const touches = 'cashMan' in patch || 'disposableAssetsMan' in patch || 'returningDepositMan' in patch;
  if (!touches) return patch;
  const st = useAnalysisStore.getState();
  if (st.funding.totalAssetsMan === undefined || st.funding.totalAssetsMan === null) return patch;
  const f = st.conditionProfile?.fields['funding.totalAssetsMan'];
  if (f?.locked) return patch;
  return { ...patch, totalAssetsMan: undefined };
}

/** 필드 목록(칩·기록 화면) */
export const CONDITION_FIELD_DEFS = FIELD_DEFS;
export type { Change };
