/**
 * P40 E 내 조건 패널·상단 바 "내 조건 n/m"의 숫자와 줄(순수 함수). 항목·묶음은 domain/conditionForm, 빈 칸 판정은 domain/deriveConditions 하나.
 *
 * - 채운 조건 = 출처가 기본값이 아니고 빈 칸이 아닌 항목(내가 고름·내가 말함·AI가 추론·답에서 정함, '해당 없음' 포함). 전체 = 항목 수.
 * - 빈 칸 = 값이 없고 '해당 없음'도 아닌 항목. 판정에 필요한 빈 칸이 있으면 상단 바·묶음에 작은 점.
 */
import { CONDITION_DEFS, CONDITION_GROUPS, conditionDef, type ConditionDef, type ConditionGroup } from '../domain/conditionForm';
import { derivedReason, isEmptyField } from '../domain/deriveConditions';
import { emptyNeeded } from '../domain/pickQuestions';
import type { ConditionField, ConditionProfile, Source } from '../engine/conditions/types';
import { SOURCE_EXPLAIN } from './dashCopy';
import { fieldValueText } from './conditionChips';
import { PANEL_COPY } from './conditionCopy';
import { TYPE_LENS_IDS } from '../engine/typeLens';

/** P55 유형 칩 조건 칸(패널 줄에서 빼고 TypeLensSection에서 다룸) */
const TYPE_LENS_KEYS: ReadonlySet<string> = new Set(TYPE_LENS_IDS.map((id) => `pref.${id}`));

export const isFilled = (f: ConditionField | undefined): boolean => !!f && f.source !== 'default' && !isEmptyField(f);

export interface PanelCounts {
  filled: number;
  total: number;
  llm: number;
  derived: number;
  empty: number;
  /** 판정에 필요한 빈 칸 */
  emptyNeeded: number;
}

export function panelCounts(p: ConditionProfile): PanelCounts {
  let filled = 0;
  let llm = 0;
  let derived = 0;
  let empty = 0;
  for (const d of CONDITION_DEFS) {
    const f = p.fields[d.key];
    if (isFilled(f)) filled++;
    if (isEmptyField(f)) empty++;
    else if (f?.source === 'llm') llm++;
    else if (f?.source === 'derived') derived++;
  }
  return { filled, total: CONDITION_DEFS.length, llm, derived, empty, emptyNeeded: emptyNeeded(p).length };
}

export interface GroupRow {
  id: ConditionGroup;
  label: string;
  filled: number;
  total: number;
  /** 판정에 필요한 빈 칸이 있음 */
  needsDot: boolean;
}

export function groupRows(p: ConditionProfile): GroupRow[] {
  const needed = new Set(emptyNeeded(p).map((d) => d.key));
  return CONDITION_GROUPS.map((g) => {
    const defs = CONDITION_DEFS.filter((d) => d.group === g.id);
    return {
      id: g.id,
      label: g.label,
      filled: defs.filter((d) => isFilled(p.fields[d.key])).length,
      total: defs.length,
      needsDot: defs.some((d) => needed.has(d.key)),
    };
  });
}

export interface ItemRow {
  def: ConditionDef;
  valueText: string;
  source: Source;
  locked: boolean;
  na: boolean;
  empty: boolean;
  /** SourceBadge 설명(답에서 정함은 그 칸의 이유 문장, AI가 추론은 why) */
  explain: string;
  /** P42d AI가 추론한 까닭(있을 때만) */
  why?: string;
}

export function itemRows(p: ConditionProfile, group: ConditionGroup, dongName: (b: string) => string): ItemRow[] {
  // P55 유형 칩 3개는 목적 칩 아래 "목적별 유형"·"더 보기"에서 켜고 끈다(같은 조건 칸 — 줄로 한 번 더 두지 않음)
  return CONDITION_DEFS.filter((d) => d.group === group && !TYPE_LENS_KEYS.has(d.key)).map((def) => {
    const f = p.fields[def.key];
    const source: Source = f?.source ?? 'default';
    return {
      def,
      valueText: fieldValueText(def.key, f?.value ?? null, dongName, { na: !!f?.na }),
      source,
      locked: !!f?.locked,
      na: !!f?.na,
      empty: isEmptyField(f),
      explain: explainOf(f, source),
      ...(source === 'llm' && f?.why ? { why: f.why } : {}),
    };
  });
}

/**
 * SourceBadge 설명: 답에서 정함은 그 칸의 이유 문장, P42d AI가 추론은 추론한 까닭(why) — 없으면 "AI가 대화를 보고 추론한 값이에요. 맞는지 확인해 주세요."
 */
export function explainOf(f: ConditionField | undefined, source: Source): string {
  if (source === 'derived') return derivedReason(f) ?? SOURCE_EXPLAIN.derived;
  if (source === 'llm') return f?.why ? `${PANEL_COPY.whyLabel}: ${f.why}` : PANEL_COPY.whyFallback;
  return SOURCE_EXPLAIN[source];
}

/** 저장 전·후 프로필에서 규칙표가 다시 정한 칸(저장한 칸 빼고) — 저장 뒤 잠깐 강조 */
export function changedDerivedKeys(before: ConditionProfile, after: ConditionProfile, saved: string): string[] {
  return CONDITION_DEFS.map((d) => d.key).filter((k) => {
    if (k === saved) return false;
    const a = before.fields[k];
    const b = after.fields[k];
    if (a === b) return false;
    return a?.source === 'derived' || b?.source === 'derived';
  });
}

/** 칩 → 패널 줄(칩 하나가 여러 항목을 묶으면 그 묶음의 첫 항목) */
export function chipToField(chipKey: string): string {
  if (chipKey === 'band') return 'regions.band';
  if (chipKey === 'loan') return 'funding.loanChoice';
  if (chipKey === 'prefs') return CONDITION_DEFS.find((d) => d.key.startsWith('pref.'))!.key;
  return conditionDef(chipKey) ? chipKey : 'listing.use';
}
