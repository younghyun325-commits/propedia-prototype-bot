/**
 * P31 조건 프로필을 store에 읽고 쓰는 곳(화면 묶음과 함께 받는다 — 첫 화면 묶음에 엔진·zod를 넣지 않음).
 *
 * - ensureProfile: 프로필이 없으면(v8 저장값·프리셋) 섹션에서 옮기고, 형식이 틀리면(손상) 섹션에서 다시 만들고(원본 백업·안내 한 번),
 *   자세히 입력(setSection)으로 바뀐 값을 맞춘다(reconcileProfile, via 'detail').
 * - applyConditionChanges: 여러 필드를 한 묶음으로(engine/conditions/merge applyChanges) → 받은 값을 섹션에 쓴다.
 * - revertConditionBatch·resetFieldToAuto·acceptSuggestion·dismissSuggestion·confirmField.
 * - P40 setCondition(key, value, source): 값 하나 쓰기(0-C 덮어쓰기 표 — 덮을 수 없으면 아무것도 바꾸지 않고 false).
 *   프로필을 바꾸는 곳은 이 파일뿐이다(store 초기화 제외, tests/p40-sources).
 * - P40 규칙표(domain/deriveConditions applyDerive)는 resolveProfile(옮기기·마이그레이션·화면 맞추기 뒤)과 값을 바꿀 때마다 돈다.
 * - P40 AI 붙여넣기 입구 applyPastedConditions(앱이 외부 AI를 부르지 않는다 — 붙여 넣은 글을 읽은 결과를 받기만).
 * 값은 섹션과 늘 같게 둔다(계산 원본은 섹션 — 기존 화면 숫자가 바뀌지 않는다).
 */
import { useEffect, useMemo } from 'react';
import { useAnalysisStore, useSections, type AnalysisSections, type FundingInput } from '../store/analysis';
import { backupRaw, logRecovery, useRecoveryNotice } from '../store/recovery';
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
  Source,
  Via,
} from '../engine/conditions/types';
import { canOverwrite, migrateProfileSources, needsSourceMigration } from '../domain/conditionSources';
import { applyDerive, type Patch } from '../domain/deriveConditions';
import { conditionDef } from '../domain/conditionForm';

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
const USE_KEY = 'listing.use';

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
  // P40 옛 출처(v9 형식 — 프리셋·테스트 저장값 등 persist 마이그레이션을 거치지 않은 값)는 먼저 새 5가지로
  const src = needsSourceMigration(stored) ? (migrateProfileSources(stored).profile as ConditionProfile) : stored;
  let p: ConditionProfile;
  if (src === null) p = profileFromSections(s, { now, batchId: newBatchId() });
  else if (!ConditionProfileSchema.safeParse(src).success) {
    opts.onDamaged?.(stored);
    p = profileFromSections(s, { now, batchId: newBatchId(), note: false });
  } else p = src;
  const done = completeProfile(p, s, now);
  const rec = reconcileProfile(done, s, { now, nowMs, batchId: newBatchId(), via: 'detail' });
  const d = applyDerive(rec, { now, blank: blankOf(s, now) });
  // 바뀐 것이 없으면 각 단계가 같은 객체를 돌려줘 저장값 그대로다(렌더마다 새 객체를 만들지 않게)
  return d.profile;
}

/** 규칙표가 빈 칸으로 되돌릴 때 값: 섹션으로 다시 만든 처음 값(앱 기본값이 있는 칸은 기본값, 그 밖은 null) */
const blankOf = (s: AnalysisSections, now: string) => (key: string) => (fieldDef(key) ? initialField(key, s, now).value : null);

const damaged = (raw: unknown) => {
  try {
    logRecovery('condition-profile-schema', backupRaw(JSON.stringify({ conditionProfile: raw })));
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

/**
 * P42d A-1 맞춘 프로필을 저장해도 되는가: 렌더 때 본 저장값(storedAtRender)이 지금도 그대로일 때만.
 * 렌더와 effect 사이에 다른 곳(클릭 처리의 applyConditionChanges 등)이 더 새 프로필을 저장했으면 옛 결과로 덮지 않는다
 * — 부하가 있을 때 effect가 늦게 돌아 붙여넣기로 넣은 '내가 말함'을 처음 프로필로 되돌리던 흔들림(p41-ai-fill-sheet)의 원인.
 */
export function shouldSaveResolved(storedAtRender: ConditionProfile | null, resolved: ConditionProfile, current: ConditionProfile | null): boolean {
  return current === storedAtRender && resolved !== current;
}

/** 화면용: 맞춘 프로필(렌더 중에는 계산만, 저장은 effect) */
export function useConditionProfile(): ConditionProfile {
  const stored = useAnalysisStore((s) => s.conditionProfile);
  const sections = useSections();
  const profile = useMemo(() => resolveProfile(stored, sections), [stored, sections]);
  useEffect(() => {
    if (shouldSaveResolved(stored, profile, useAnalysisStore.getState().conditionProfile)) {
      // 손상이면 안내는 여기서 한 번(렌더 중 부수 효과를 피함)
      const cur = useAnalysisStore.getState().conditionProfile;
      const curNew = needsSourceMigration(cur) ? migrateProfileSources(cur).profile : cur;
      if (cur !== null && !ConditionProfileSchema.safeParse(curNew).success) damaged(cur);
      useAnalysisStore.setState({ conditionProfile: profile });
    }
  }, [profile, stored]);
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
  /** P40 이 변경 뒤 규칙표가 정하거나 되돌린 칸 */
  derived: Patch[];
}

/** 여러 조건을 한 묶음으로 바꾼다(칩·질문 3개·조건 넓혀 보기·빈 칸 팝업·내 조건 패널·AI 붙여넣기). 받은 값은 섹션에 쓰고 규칙표를 돌린다 */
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
  const normalized = normalize(r.profile, s, keys);
  // P40 규칙표: '해당 없음'·되돌림은 섹션 저장값이 없는 칸만 건드려(빈 칸 = 섹션 자동값) 섹션에는 쓸 것이 없다
  const d = applyDerive(normalized, { now, blank: blankOf(s, now) });
  // P53 D176 사용자가(내가 고름·내가 말함) 활용 방식을 직접 바꾸면 그 뒤로 목적이 활용 방식을 미리 고르지 않는다(목적이 고른 묶음은 빼고)
  const touched = via !== 'purpose' && via !== 'migration' && r.applied.some((c) => c.key === USE_KEY && (c.source === 'user' || c.source === 'said'));
  useAnalysisStore.setState({ ...s, conditionProfile: d.profile, updatedAt: Date.now(), ...(touched ? { pathTouchedByUser: true } : {}) });
  return { batch: r.batch, appliedKeys: keys, suggestionKeys: r.suggestions.map((x) => x.key), derived: d.patches };
}

/**
 * P40 C-2 값 하나 쓰기. 0-C 덮어쓰기 표(user > said > llm > derived > default, 잠긴 값은 user만)로 덮을 수 없거나 형식이 틀리면
 * 아무것도 바꾸지 않고 false. 덮을 수 있으면 true(값이 같아 바뀐 것이 없어도 true).
 */
export function setCondition(key: string, value: unknown, source: Source, via: Via = 'chip'): boolean {
  const d = fieldDef(key);
  if (!d) return false;
  const cur = ensureProfile().fields[key];
  if (cur) {
    if (cur.locked && source !== 'user') return false;
    if (!canOverwrite(cur.source, source)) return false;
  }
  if (!d.schema.safeParse(value ?? null).success) return false;
  applyConditionChanges([{ key, value, source }], via);
  return true;
}

// ── P40 F AI 붙여넣기 결과 입구 ──────────────────────────────

export interface PastedCondition {
  key: string;
  value: unknown;
  /** 사용자가 대화에서 직접 말한 값이면 true(said), AI가 대화·기억에서 추론한 값이면 false(llm, 'AI가 추론') */
  said: boolean;
  /** P42d 추론 까닭 한 줄(domain/conditionWhy cleanWhy를 거친 값) */
  why?: string;
}
export interface PasteOutcome {
  /** AI가 채운 칸 수(said·llm으로 받아들인 수) */
  filled: number;
  /** P42d 그중 AI가 추론한 칸 수(llm) */
  inferred: number;
  /** 규칙표가 정한 칸 수 */
  derived: number;
  /** 받지 않은 칸(돈·대출처럼 AI로 받지 않는 칸, 덮을 수 없는 칸, 형식이 틀린 칸) */
  rejected: string[];
  /** P41 넣은 묶음 id(10초 [되돌리기]). 넣은 것이 없으면 null */
  batchId: string | null;
}

/**
 * 붙여 넣은 대화를 앱 안에서 읽은 결과(키·값·말했는지·추론 까닭)를 받는다. 출처는 said(내가 말함) 또는 llm(AI가 추론)만,
 * AI로 받지 않는 칸(conditionForm aiFill false — 돈·대출)은 받지 않는다. 한 묶음(via 'ai')으로 넣고 규칙표를 돌린다.
 * 이 함수는 외부 AI를 부르지 않는다(P41의 붙여넣기 화면이 이 함수를 부른다).
 */
export function applyPastedConditions(entries: readonly PastedCondition[]): PasteOutcome {
  const p0 = ensureProfile();
  const changes: Change[] = [];
  const rejected: string[] = [];
  for (const e of entries) {
    const def = conditionDef(e.key);
    const fd = fieldDef(e.key);
    const source: Source = e.said ? 'said' : 'llm';
    const cur = p0.fields[e.key];
    if (!def?.aiFill || !fd?.allowAi || !fd.schema.safeParse(e.value ?? null).success || (cur && (cur.locked || !canOverwrite(cur.source, source)))) {
      rejected.push(e.key);
      continue;
    }
    changes.push(e.why ? { key: e.key, value: e.value, source, why: e.why } : { key: e.key, value: e.value, source });
  }
  const out = changes.length ? applyConditionChanges(changes, 'ai') : { appliedKeys: [], derived: [] as Patch[], batch: null };
  const accepted = new Set(changes.map((c) => c.key));
  const inferred = new Set(changes.filter((c) => c.source === 'llm').map((c) => c.key)).size;
  return { filled: accepted.size, inferred, derived: out.derived.filter((x) => !x.clear).length, rejected, batchId: out.batch?.id ?? null };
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
  const now = nowIso();
  const profile = applyDerive(normalize(r.profile, s, r.restored.map((x) => x.key)), { now, blank: blankOf(s, now) }).profile;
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
  return applyConditionChanges([{ key: sg.key, value: sg.value, source: 'user' }], 'chip');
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

/**
 * P40 E-1 [모두 지우기](확인 대화상자 뒤): 모든 조건 칸을 섹션에서 지우고(자동값으로) 프로필을 새로 만든다.
 * 보유 자산·대출 정보도 지운다. 즐겨찾기·연락 준비는 그대로.
 */
export function clearAllConditions(): void {
  const st = useAnalysisStore.getState();
  let s = sectionsOf(st);
  for (const d of FIELD_DEFS) s = d.write(s, null);
  s = { ...s, funding: { ...s.funding, chosen: null } };
  const now = nowIso();
  const fresh = profileFromSections(s, { now, batchId: newBatchId(), note: false });
  useAnalysisStore.setState({ ...s, conditionProfile: applyDerive(fresh, { now, blank: blankOf(s, now) }).profile, updatedAt: Date.now() });
}

/** 필드 목록(칩·기록 화면) */
export const CONDITION_FIELD_DEFS = FIELD_DEFS;
export type { Change };
