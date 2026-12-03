/**
 * A02-2 새 흐름(질문 7개·가져오기·조건 프로필 화면) ↔ store 다리. 화면 묶음에서만 쓴다(첫 화면 묶음 밖).
 *  - DS8 H-78(b)(D523): 보이는 프로필 = store `profile`(새 칸)**만**. 옛 `/pro` 조건 프로필의 같은 칸 4개는 새 칸이 비어 있을 때만 한 번 옮긴다
 *    (domain/intakeProfile copyLegacySharedOnce — 화면이 처음 그려진 뒤 저장, 그 전 읽기는 같은 결과를 계산만). 새 칸 값을 `/pro`에 쓰는 다리는 지웠다.
 *  - 쓰기(`saveIntake`) = 바꾼 뒤 추론(domain/intakeInfer)을 돌리고 저장(이전 프로필은 profileHistory로).
 *  - 질문 1·4 답이 있으면 목적(P53 purpose)을 계산해 저장한다(목적은 판정을 바꾸지 않음 — D171).
 *  - 돈 구간은 원값을 만들지 않는다(D276).
 * 네트워크 요청 없음(store·localStorage만).
 */
import { useEffect } from 'react';
import { useAnalysisStore } from '../store/analysis';
import { ensureProfile } from './conditionProfileStore';
import { setPurposeWithPreselect } from './purposeStore';
import { applyInference } from '../domain/intakeInfer';
import { PREFERENCES } from '../config/preferences';
import {
  SHARED_KEYS,
  areaOfBands,
  setIntakeField,
  confirmIntakeField,
  copyLegacySharedOnce,
  emptyIntake,
  purposeFromIntake,
  sharedFieldsFrom,
  type IntakeFields,
  type IntakeKey,
  type IntakeProfile,
} from '../domain/intakeProfile';
import type { AiAnswerResult } from '../domain/aiAnswer';

export const nowIso = (): string => new Date().toISOString();

/** 꼭 필요한 조건으로 고를 수 있는 기존 조건 칩(판정할 수 있는 것만) */
export const MUST_CHOICES = PREFERENCES.filter((p) => p.judgeable).map((p) => ({ id: p.id, label: p.label }));

/** 옛 조건 프로필 같은 칸을 옮긴 결과(새 칸이 모두 차 있으면 옛 칸을 읽지도 않음 — 같은 객체) */
function withLegacy(profile: IntakeProfile | null): IntakeProfile | null {
  if (profile && SHARED_KEYS.every((k) => profile.fields[k])) return profile;
  return copyLegacySharedOnce(profile, sharedFieldsFrom(ensureProfile().fields), nowIso());
}

/** 옛 칸 옮기기를 저장한다(한 번 — 옮긴 뒤에는 새 칸이 차 있어 다시 바뀌지 않음) */
export function ensureLegacyCopied(): void {
  const st = useAnalysisStore.getState();
  const next = withLegacy(st.profile);
  if (next && next !== st.profile) useAnalysisStore.setState({ profile: next });
}

/** 화면용: 보이는 프로필 칸(새 칸만 — 처음 그린 뒤 옛 칸을 한 번 옮김) */
export function useIntakeView(): { fields: IntakeFields; profile: IntakeProfile | null } {
  const profile = useAnalysisStore((s) => s.profile);
  useEffect(() => ensureLegacyCopied(), []);
  return { fields: profile?.fields ?? {}, profile };
}

/** 지금 보이는 프로필 칸(이벤트 처리용 — 옛 칸을 아직 옮기기 전이어도 옮긴 결과와 같은 값, 저장은 하지 않음) */
export function currentIntakeView(): IntakeFields {
  return withLegacy(useAnalysisStore.getState().profile)?.fields ?? {};
}

/**
 * 프로필 바꾸기: (옛 칸 한 번 옮기기) → mut(지금 store 프로필) → 추론 → 저장 → 목적.
 */
export function saveIntake(mut: (p: IntakeProfile) => IntakeProfile, opts: { purpose?: boolean } = {}): IntakeProfile {
  const at = nowIso();
  ensureLegacyCopied();
  const st = useAnalysisStore.getState();
  const base = st.profile ?? emptyIntake(at);
  const next = applyInference(mut(base), at);
  if (next !== st.profile) st.setIntakeProfile(next);
  const view = currentIntakeView();
  if (opts.purpose !== false) {
    const use = view.use?.value;
    const homes = view.homes?.value;
    if (use && homes) {
      const p = purposeFromIntake(use, homes);
      if (useAnalysisStore.getState().purpose !== p) setPurposeWithPreselect(p);
    }
  }
  return useAnalysisStore.getState().profile ?? next;
}

/** [맞아요]·[확인]: 새 칸을 확인됨으로(옛 칸은 saveIntake가 먼저 한 번 옮긴다) */
export function confirmIntake(keys: readonly IntakeKey[]): void {
  saveIntake((p) => {
    let out = p;
    for (const k of keys) if (out.fields[k]) out = confirmIntakeField(out, k, nowIso());
    return out;
  });
}

/**
 * A02-2 `/import` 읽은 값 넣기(기기 안 붙여넣기 — 블록·조건 링크·옛 ```propedia 묶음, domain/aiAnswer parseAiAnswer 결과).
 * 모든 값은 출처 AI가 추론(LLM 메모리)·확인 안 됨. 링크·묶음에서 사람이 말했다고 적힌 칸(said)만 '내가 말함'(그래도 확인 전).
 * 사람이 고른 값(내가 고름)은 덮지 않는다(setIntakeField). 넣은 칸 키를 돌려준다.
 */
export function importIntoProfile(r: Extract<AiAnswerResult, { ok: true }>): IntakeKey[] {
  const at = nowIso();
  const put: { key: IntakeKey; value: unknown; source: 'llm' | 'said'; needsCheck?: boolean; why?: string }[] = [];
  if (r.from === 'profile') {
    for (const x of r.profile.values) put.push({ key: x.key, value: x.value, source: 'llm', needsCheck: x.needsCheck });
  } else {
    const e = r.link.entries;
    const src = (k: string): 'llm' | 'said' => (e[k]?.s === 'said' ? 'said' : 'llm');
    const use = e['listing.use']?.value;
    if (use === 'live' || use === 'jeonse' || use === 'wolse') put.push({ key: 'use', value: use === 'live' ? 'live' : 'rent', source: src('listing.use'), why: e['listing.use']?.why });
    const types = e['listing.assetTypes']?.value;
    if (Array.isArray(types) && types.length) put.push({ key: 'property_types', value: types, source: src('listing.assetTypes') });
    const bands = e['regions.band']?.value;
    const area = Array.isArray(bands) ? areaOfBands(bands as string[]) : null;
    if (area) put.push({ key: 'area_m2', value: area, source: src('regions.band') });
    const musts = Object.entries(e)
      .filter(([k, x]) => k.startsWith('pref.') && (x.value as { selected?: boolean; level?: string } | null)?.selected && (x.value as { level?: string }).level !== 'nice')
      .map(([k]) => k.slice(5))
      .sort();
    if (musts.length) put.push({ key: 'must', value: musts, source: 'llm' });
  }
  const done: IntakeKey[] = [];
  saveIntake((p) => {
    let out = p;
    for (const x of put) {
      const before = out;
      out = setIntakeField(out, x.key, x.value as never, x.source, { at, confirmed: false, needsCheck: x.needsCheck, why: x.why });
      if (out !== before) done.push(x.key);
    }
    return out;
  });
  return done;
}

/** 질문 7개 이어하기 자리·시간만 바꿈(값이 아니라 이력에 넣지 않는다) */
export function setQuestionProgress(patch: Pick<IntakeProfile, 'questionStep' | 'timing'>): void {
  const st = useAnalysisStore.getState();
  const base = st.profile ?? emptyIntake(nowIso());
  useAnalysisStore.setState({ profile: { ...base, ...patch, timing: { ...base.timing, ...patch.timing } } });
}

/** 이전 조건으로 되돌리기(이력 n번째). 되돌린 값도 이력에 남는다(지금 값이 맨 앞으로) */
export function revertIntakeTo(index: number): boolean {
  const st = useAnalysisStore.getState();
  const target = st.profileHistory[index];
  if (!target) return false;
  st.setIntakeProfile({ ...target, updatedAt: nowIso() });
  return true;
}
