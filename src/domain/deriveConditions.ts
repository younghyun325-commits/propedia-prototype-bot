/**
 * P40 C-3 자동 채움 규칙표(D56). 이미 채워진 답으로 **확실히** 정해지는 항목은 묻지 않고 채운다(출처 derived = '답에서 정함').
 * 순수 함수 — `derive(profile) → Patch[]`, `applyDerive(profile) → { profile, patches, passes }`.
 *
 * 규칙을 넣는 기준(docs/plan/P40-condition-survey.md 6절):
 *  1. 확실히 정해지는 관계만(짐작 없음). 2. 새 규칙 숫자를 만들지 않는다(지금 규칙은 숫자를 정하지 않고 '해당 없음'만 정한다).
 *  3. 판정 결과(신호등 색)를 보고 거꾸로 정하지 않는다(이 파일은 fit.ts를 읽지 않는다).
 * 적용:
 *  - 근거는 채워진 답(출처가 기본값이 아닌 칸)만 본다 — 앱 기본값(예: 집 종류 '아파트')으로는 정하지 않는다.
 *  - derived는 default와 빈 칸(값 없음), 그리고 같은 규칙이 정했던 칸만 채운다. user·said·llm 값은 바꾸지 않는다.
 *  - 근거(from)가 바뀌어 규칙 조건이 더는 맞지 않으면 그 규칙이 정했던 칸을 빈 칸(blank — 앱 기본값이 있는 칸은 기본값)으로 돌린다.
 *  - 규칙은 표 순서로 한 바퀴씩, 최대 2바퀴(2바퀴 뒤에도 바뀌면 테스트 실패). 같은 칸을 두 규칙이 다르게 정하면 넣지 않는다.
 * 보유 자산(합계) = 세부의 합, 가격 기준 = 최대 매입가는 P31부터 있는 파생 계산(engine/conditions/derive deriveProfile)이 맡는다
 * — 같은 칸을 두 곳이 정하지 않게 이 표에는 넣지 않는다(DERIVE_EXTERNAL_KEYS, tests/p40-derive).
 */
import type { ConditionField, ConditionKey, ConditionProfile } from '../engine/conditions/types';
import { conditionLabel } from './conditionForm';

/** 규칙이 정하는 값: 지금은 '해당 없음'뿐(값은 null + na) */
export const NOT_APPLICABLE = 'not_applicable' as const;

export interface Patch {
  key: ConditionKey;
  /** NOT_APPLICABLE = 해당 없음. clear면 빈 칸으로 되돌림 */
  value: typeof NOT_APPLICABLE | null;
  ruleId: string;
  from: ConditionKey[];
  /** 쉬운 말 한 문장 */
  reason: string;
  clear?: true;
}

export interface DeriveRule {
  id: string;
  from: ConditionKey[];
  to: ConditionKey[];
  /** 근거 값이 이 규칙을 쓰게 하는가 */
  when: (val: (k: ConditionKey) => unknown) => boolean;
  value: typeof NOT_APPLICABLE;
  reason: string;
}

const has = (v: unknown, x: string): boolean => Array.isArray(v) && v.includes(x);
/** 근거 값이 정해졌는지(규칙은 비어 있는 근거로 정하지 않는다) */
const set = (v: unknown): boolean => v !== null && v !== undefined && !(Array.isArray(v) && v.length === 0);

/** 대출 없이 볼 때 쓰지 않던 칸(P40~P45 'no-loan' 규칙의 대상. P46부터 규칙은 꺼짐 — 목록은 옮기기·테스트용) */
export const NO_LOAN_KEYS: readonly ConditionKey[] = [
  'funding.loanTypes',
  'loanCommon.annualIncomeMan',
  'loanCommon.existingMortgageMan',
  'loanCommon.existingCreditLimitMan',
  'loanCommon.existingOtherMan',
  'loanCommon.creditScoreBand',
];

export const DERIVE_RULES: readonly DeriveRule[] = [
  {
    id: 'no-apartment',
    from: ['listing.assetTypes'],
    to: ['regions.band'],
    when: (val) => set(val('listing.assetTypes')) && !has(val('listing.assetTypes'), 'apartment'),
    value: NOT_APPLICABLE,
    reason: '집 종류에 아파트가 없어 아파트 평형대는 쓰지 않아요.',
  },
  {
    id: 'no-officetel',
    from: ['listing.assetTypes'],
    to: ['regions.officetelBand'],
    when: (val) => set(val('listing.assetTypes')) && !has(val('listing.assetTypes'), 'officetel'),
    value: NOT_APPLICABLE,
    reason: '집 종류에 오피스텔이 없어 오피스텔 면적은 쓰지 않아요.',
  },
  // P46 D112: 'no-loan'(대출 없이 봄 → 대출 칸 해당 없음) 규칙은 껐다 — 대출을 늘 계산하고 연소득을 넣을 수 있어야 해서.
  // 이 규칙이 정했던 칸은 persist v13(store/analysis migrateProfileV13)이 빈 칸으로 푼다.
];

/** P46 D112 꺼 둔 규칙 id(v13 옮기기가 이 규칙이 정한 칸을 푼다) */
export const RETIRED_RULE_IDS: readonly string[] = ['no-loan'];

/** P31 파생 계산(deriveProfile)이 정하는 칸 — 이 표의 to와 겹치면 안 된다 */
export const DERIVE_EXTERNAL_KEYS: readonly ConditionKey[] = ['funding.totalAssetsMan', 'price.limit'];

export const MAX_PASSES = 2;

const ruleRef = (id: string) => `rule:${id}`;
/** 이 칸을 정한 규칙 id(없으면 null) */
export function ruleOf(f: ConditionField | undefined): string | null {
  return f?.source === 'derived' && f.calcRef?.startsWith('rule:') ? f.calcRef.slice(5) : null;
}
export function ruleById(id: string): DeriveRule | undefined {
  return DERIVE_RULES.find((r) => r.id === id);
}

/** 빈 칸 = 값이 없고 '해당 없음'도 아님 */
export function isEmptyField(f: ConditionField | undefined): boolean {
  if (!f) return true;
  if (f.na) return false;
  const v = f.value;
  return v === null || v === undefined;
}

/** 규칙이 이 칸을 채울 수 있는가: 기본값·빈 칸·같은 규칙이 정한 칸(user·said·llm·다른 파생은 안 됨) */
function writable(f: ConditionField | undefined, ruleId: string): boolean {
  if (!f) return true;
  if (f.locked) return false;
  if (f.source === 'default') return true;
  if (f.source === 'derived') return ruleOf(f) === ruleId || (isEmptyField(f) && !f.calcRef);
  return false;
}

/** 바꿀 것 목록(순수). 같은 칸을 두 규칙이 다르게 정하면 둘 다 빼고 conflicts에 남긴다 */
export function derive(profile: ConditionProfile): Patch[] {
  // 근거는 '채워진 답'만(기본값은 사용자가 답한 값이 아니라 근거로 쓰지 않는다 — 처음 상태에서는 규칙이 돌지 않음)
  const val = (k: ConditionKey) => {
    const f = profile.fields[k];
    return !f || f.source === 'default' ? null : (f.value ?? null);
  };
  const out = new Map<ConditionKey, Patch>();
  const conflicts = new Set<ConditionKey>();
  for (const r of DERIVE_RULES) {
    const on = r.when(val);
    for (const key of r.to) {
      const f = profile.fields[key];
      if (on) {
        if (!writable(f, r.id)) continue;
        if (ruleOf(f) === r.id && f?.na) continue; // 이미 이 규칙이 정함
        const p: Patch = { key, value: r.value, ruleId: r.id, from: r.from, reason: r.reason };
        const prev = out.get(key);
        if (prev && (prev.value !== p.value || prev.clear)) conflicts.add(key);
        else out.set(key, p);
      } else if (ruleOf(f) === r.id) {
        // 근거가 바뀌거나 사라짐 → 빈 칸으로
        const p: Patch = { key, value: null, ruleId: r.id, from: r.from, reason: r.reason, clear: true };
        if (!out.has(key)) out.set(key, p);
      }
    }
  }
  for (const k of conflicts) out.delete(k);
  return [...out.values()];
}

export interface ApplyDeriveOpts {
  now: string;
  /** 빈 칸으로 되돌릴 때 값(앱 기본값이 있는 칸은 그 값 — 섹션에서 계산, lib/conditionProfileStore). 없으면 null */
  blank?: (key: ConditionKey) => unknown;
}

function applyPatch(f: ConditionField | undefined, p: Patch, opts: ApplyDeriveOpts): ConditionField {
  const base: ConditionField = f ?? { value: null, source: 'default', locked: false, confirmed: false, updatedAt: opts.now };
  if (p.clear) {
    const next: ConditionField = { ...base, value: opts.blank ? (opts.blank(p.key) ?? null) : null, source: 'default', locked: false, confirmed: false, updatedAt: opts.now };
    delete next.na;
    delete next.calcRef;
    delete next.derivedFrom;
    delete next.basis;
    delete next.why;
    return next;
  }
  const rest: ConditionField = { ...base };
  delete rest.why;
  return {
    ...rest,
    value: null,
    na: true,
    source: 'derived',
    locked: false,
    confirmed: false,
    // 답에서 정함은 why 대신 규칙 reason
    basis: p.reason,
    calcRef: ruleRef(p.ruleId),
    derivedFrom: [...p.from],
    updatedAt: opts.now,
  };
}

/** 규칙표를 적용(최대 2바퀴). 바뀐 것이 없으면 같은 프로필 객체 */
export function applyDerive(profile: ConditionProfile, opts: ApplyDeriveOpts): { profile: ConditionProfile; patches: Patch[]; passes: number; stable: boolean } {
  let p = profile;
  const all: Patch[] = [];
  for (let pass = 1; pass <= MAX_PASSES + 1; pass++) {
    const patches = derive(p);
    if (!patches.length) return { profile: p, patches: all, passes: pass - 1, stable: true };
    if (pass > MAX_PASSES) return { profile: p, patches: all, passes: MAX_PASSES, stable: false };
    const fields = { ...p.fields };
    for (const x of patches) fields[x.key] = applyPatch(fields[x.key], x, opts);
    p = { ...p, fields };
    all.push(...patches);
  }
  return { profile: p, patches: all, passes: MAX_PASSES, stable: false };
}

/** 이 값이 근거인 '답에서 정함' 칸(E-2 "이 값을 바꾸면 '답에서 정함' k개도 다시 정해져요") */
export function dependentsByRule(profile: ConditionProfile, key: ConditionKey): ConditionKey[] {
  return Object.entries(profile.fields)
    .filter(([, f]) => {
      const id = ruleOf(f);
      return !!id && !!ruleById(id)?.from.includes(key);
    })
    .map(([k]) => k);
}

/** 화면 근거 문장(답에서 정함 칸): 그 규칙의 reason, 없으면 칸의 basis */
export function derivedReason(f: ConditionField | undefined): string | null {
  const id = ruleOf(f);
  return (id && ruleById(id)?.reason) || f?.basis || null;
}

/** 규칙표 요약(문서·테스트) */
export function ruleTable(): { id: string; from: string; to: string; value: string; reason: string }[] {
  return DERIVE_RULES.map((r) => ({
    id: r.id,
    from: r.from.map(conditionLabel).join('·'),
    to: r.to.map(conditionLabel).join('·'),
    value: '해당 없음',
    reason: r.reason,
  }));
}
