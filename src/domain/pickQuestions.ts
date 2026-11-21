/**
 * P40 C-4 빈 칸 고르기(순수). 팝업이 물을 항목을 최대 3개 고른다(0-C "팝업 최대 3문항", D57).
 *
 * 대상: conditionForm에서 neededForFit이고 ask가 있는 항목 중 값이 빈 것(값 없음이고 '해당 없음'도 아님).
 *       기본값(default)이 있는 칸은 값이 있어 빈 칸이 아니다(묻지 않음).
 * 순서: ask.order → 같은 order면 비었을 때 노랑·회색이 되는 단지가 많은 항목 먼저(impact, countMatchingComplexes로 센 값) → 키 가나다.
 * 이번 세션에 '잘 모르겠어요'로 넘긴 항목은 자동으로 연 팝업에서 다시 묻지 않는다(수동으로 열면 다시 묻는다).
 */
import type { ConditionKey, ConditionProfile } from '../engine/conditions/types';
import { CONDITION_DEFS, type ConditionDef } from './conditionForm';
import { isEmptyField } from './deriveConditions';

export const MAX_QUESTIONS = 3;

export interface PickOpts {
  /** 자동으로 연 팝업인가(이번 세션에 넘긴 항목을 뺀다) */
  auto?: boolean;
  /** 이번 세션에 '잘 모르겠어요'로 넘긴 항목 */
  skipped?: ReadonlySet<ConditionKey>;
  /** 항목 → 비었을 때 노랑·회색이 되는 단지 수(같은 order일 때만 씀) */
  impact?: Readonly<Record<ConditionKey, number>>;
}

/** 판정에 필요한데 비어 있는 항목(ask가 없어도 — 끝 화면 "아직 비어 있는 조건 k개"·패널 점) */
export function emptyNeeded(profile: ConditionProfile): ConditionDef[] {
  return CONDITION_DEFS.filter((d) => d.neededForFit && isEmptyField(profile.fields[d.key]));
}

export function pickQuestions(profile: ConditionProfile, max: number = MAX_QUESTIONS, opts: PickOpts = {}): ConditionDef[] {
  const cand = emptyNeeded(profile).filter((d) => !!d.ask && !(opts.auto && opts.skipped?.has(d.key)));
  const imp = (k: string) => opts.impact?.[k] ?? 0;
  cand.sort((a, b) => a.ask!.order - b.ask!.order || imp(b.key) - imp(a.key) || a.key.localeCompare(b.key));
  return cand.slice(0, Math.max(0, Math.min(max, MAX_QUESTIONS)));
}

/**
 * 같은 order 항목의 영향 수(impact): 항목을 비운 프로필로 센 노랑 + 회색 단지 수. 세는 함수는 countMatchingComplexes 하나
 * (부르는 쪽이 넘긴다 — byStatus만 쓴다). 지금 ask 항목은 order가 서로 달라 화면에서는 부르지 않는다(필요할 때만 부름).
 */
export function impactOf(
  keys: readonly ConditionKey[],
  countBlank: (key: ConditionKey) => { byStatus: { yellow: number; gray: number } },
): Record<ConditionKey, number> {
  const out: Record<ConditionKey, number> = {};
  for (const k of keys) {
    const s = countBlank(k).byStatus;
    out[k] = s.yellow + s.gray;
  }
  return out;
}
