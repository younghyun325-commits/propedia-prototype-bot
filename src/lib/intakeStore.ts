/**
 * A02-2 새 흐름(질문 7개·가져오기·조건 프로필 화면) ↔ store 다리. 화면 묶음에서만 쓴다(첫 화면 묶음 밖).
 *  - 보이는 프로필 = store `profile`(새 칸) + 지금 조건 프로필의 같은 칸 4개(`/pro`에서 바꾼 값, domain/intakeProfile mergeIntakeView).
 *  - 쓰기(`saveIntake`) = 바꾼 뒤 추론(domain/intakeInfer)을 돌리고 저장(이전 프로필은 profileHistory로).
 *  - 같은 칸 중 **확인된 값**(내가 고름·[맞아요])만 `/pro` 조건 프로필에 '내가 고름'으로 쓴다(via 'intake'). 확인 안 된 값(AI 기억·추론)은 `/pro`에 쓰지 않는다.
 *  - 질문 1·4 답이 있으면 목적(P53 purpose)을 계산해 저장한다(목적은 판정을 바꾸지 않음 — D171).
 *  - 돈 구간은 `/pro`(설정 계산 화면의 숫자 칸)로 옮기지 않는다(원값을 만들지 않음 — D276).
 * 네트워크 요청 없음(store·localStorage만).
 */
import { useMemo } from 'react';
import { useAnalysisStore } from '../store/analysis';
import { applyConditionChanges, ensureProfile, useConditionProfile } from './conditionProfileStore';
import { setPurposeWithPreselect } from './purposeStore';
import { applyInference } from '../domain/intakeInfer';
import { PREFERENCES } from '../config/preferences';
import {
  LISTING_USE_OF,
  SHARED_KEYS,
  areaOfBands,
  bandsOfArea,
  setIntakeField,
  confirmIntakeField,
  emptyIntake,
  mergeIntakeView,
  purposeFromIntake,
  sameSharedValue,
  sharedFieldsFrom,
  type IntakeFields,
  type IntakeKey,
  type IntakeProfile,
} from '../domain/intakeProfile';
import type { Change } from '../engine/conditions/types';
import type { AiAnswerResult } from '../domain/aiAnswer';

export const nowIso = (): string => new Date().toISOString();

/** 꼭 필요한 조건으로 고를 수 있는 기존 조건 칩(판정할 수 있는 것만) */
export const MUST_CHOICES = PREFERENCES.filter((p) => p.judgeable).map((p) => ({ id: p.id, label: p.label }));

/** 화면용: 보이는 프로필 칸(새 칸 + `/pro` 같은 칸) */
export function useIntakeView(): { fields: IntakeFields; profile: IntakeProfile | null } {
  const profile = useAnalysisStore((s) => s.profile);
  const cond = useConditionProfile();
  const fields = useMemo(() => mergeIntakeView(profile, sharedFieldsFrom(cond.fields)), [profile, cond]);
  return { fields, profile };
}

/** 지금 보이는 프로필 칸(이벤트 처리용) */
export function currentIntakeView(): IntakeFields {
  return mergeIntakeView(useAnalysisStore.getState().profile, sharedFieldsFrom(ensureProfile().fields));
}

/** 같은 칸의 확인된 값을 `/pro` 조건 변경으로(이미 같은 값이면 없음) */
export function sharedChanges(view: IntakeFields): Change[] {
  const shared = sharedFieldsFrom(ensureProfile().fields);
  const out: Change[] = [];
  const basis = '새 집찾기 조건에서 정함';
  for (const k of SHARED_KEYS) {
    const f = view[k];
    if (!f || !f.confirmed) continue;
    const s = shared[k];
    if (s && s.source === 'user' && sameSharedValue(k, f.value, s.value)) continue;
    if (k === 'use') out.push({ key: 'listing.use', value: LISTING_USE_OF[f.value as 'live'], source: 'user', basis });
    if (k === 'property_types') out.push({ key: 'listing.assetTypes', value: f.value, source: 'user', basis });
    if (k === 'area_m2') {
      const bands = bandsOfArea(f.value as never);
      if (bands.length) out.push({ key: 'regions.band', value: bands, source: 'user', basis });
    }
    if (k === 'must') {
      const want = new Set(f.value as string[]);
      const had = new Set((s?.value as string[] | undefined) ?? []);
      for (const id of new Set([...want, ...had])) out.push({ key: `pref.${id}`, value: { selected: want.has(id), level: 'must' }, source: 'user', basis });
    }
  }
  return out;
}

/**
 * 프로필 바꾸기: mut(지금 store 프로필) → 추론 → 저장 → 확인된 같은 칸을 `/pro`에 → 목적.
 * 같은 칸(use·property_types·area_m2·must)도 새 흐름 저장값에 둔다(이 화면에서 고른 자세한 값 — 나중 입주·㎡ 범위).
 */
export function saveIntake(mut: (p: IntakeProfile) => IntakeProfile, opts: { purpose?: boolean } = {}): IntakeProfile {
  const at = nowIso();
  const st = useAnalysisStore.getState();
  const base = st.profile ?? emptyIntake(at);
  const next = applyInference(mut(base), at);
  if (next !== st.profile) st.setIntakeProfile(next);
  const view = currentIntakeView();
  const changes = sharedChanges(view);
  if (changes.length) applyConditionChanges(changes, 'intake');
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

/**
 * [맞아요]·[확인]: 새 흐름 칸이면 확인됨으로. 화면에 `/pro` 같은 칸 값만 보이면(새 흐름 저장값 없음) 그 값을 새 흐름에 내가 고름으로 넣는다.
 */
export function confirmIntake(keys: readonly IntakeKey[]): void {
  const view = currentIntakeView();
  saveIntake((p) => {
    let out = p;
    for (const k of keys) {
      if (out.fields[k]) out = confirmIntakeField(out, k, nowIso());
      else if (view[k]) out = { ...out, fields: { ...out.fields, [k]: { ...view[k]!, confirmed: true, at: nowIso() } }, updatedAt: nowIso() };
    }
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
  const changes = sharedChanges(currentIntakeView());
  if (changes.length) applyConditionChanges(changes, 'intake');
  return true;
}
