/**
 * P40 C-4 빈 칸 고르기(순수). 팝업이 물을 항목을 최대 3개 고른다(0-C "팝업 최대 3문항", D57).
 *
 * 대상: conditionForm에서 neededForFit이고 ask가 있는 항목 중 값이 빈 것(값 없음이고 '해당 없음'도 아님).
 *       기본값(default)이 있는 칸은 값이 있어 빈 칸이 아니다(묻지 않음).
 * 순서: ask.order → 같은 order면 비었을 때 노랑·회색이 되는 단지가 많은 항목 먼저(impact, countMatchingComplexes로 센 값) → 키 가나다.
 * 이번 세션에 '잘 모르겠어요'로 넘긴 항목은 자동으로 연 팝업에서 다시 묻지 않는다(수동으로 열면 다시 묻는다).
 * P41 A-1(D62): 첫 방문 자동 팝업(opts.firstVisit)만 기본값인 활용 방식(ask.askWhenDefault)도 묻는다.
 * P46 D111·D112: 보유 자산이 맨 먼저(order 5), 대출 문항은 없앴다 → 첫 방문 = 보유 자산 → 활용 방식 2문항. 예산은 '넘김'과 상관없이 늘 묻는다.
 */
import type { ConditionKey, ConditionProfile } from '../engine/conditions/types';
import { BUDGET_KEY, CONDITION_DEFS, type ConditionDef } from './conditionForm';
import { isEmptyField } from './deriveConditions';

export const MAX_QUESTIONS = 3;

export interface PickOpts {
  /** 자동으로 연 팝업인가(이번 세션에 넘긴 항목을 뺀다) */
  auto?: boolean;
  /** 이번 세션에 '잘 모르겠어요'로 넘긴 항목 */
  skipped?: ReadonlySet<ConditionKey>;
  /** 항목 → 비었을 때 노랑·회색이 되는 단지 수(같은 order일 때만 씀) */
  impact?: Readonly<Record<ConditionKey, number>>;
  /**
   * P41 A-1 첫 방문 자동 팝업인가. 그렇다면 출처가 기본값(default)이고 ask.askWhenDefault인 항목도 빈 칸처럼 묻는다
   * (첫 방문 = 활용 방식 → 보유 자산 → 대출, 최대 3문항 그대로). 수동·붙여넣기 뒤 팝업에서는 false.
   */
  firstVisit?: boolean;
}

/** 첫 방문에만 묻는 '기본값인 항목'(값이 기본값 그대로이고 '해당 없음'이 아님) */
export function defaultAskables(profile: ConditionProfile): ConditionDef[] {
  return CONDITION_DEFS.filter((d) => {
    if (!d.ask?.askWhenDefault) return false;
    const f = profile.fields[d.key];
    return !!f && f.source === 'default' && !f.na;
  });
}

/**
 * P41 A-1 끝 화면 "기본값으로 둔 조건": 팝업이 물을 수 있는 항목 중 값이 앱 기본값 그대로인 것(값이 있고 '해당 없음'이 아님).
 * 없으면 빈 목록(끝 화면에 줄을 두지 않음).
 */
export function defaultsKept(profile: ConditionProfile): ConditionDef[] {
  return CONDITION_DEFS.filter((d) => {
    if (!d.ask) return false;
    const f = profile.fields[d.key];
    if (!f || f.source !== 'default' || f.na) return false;
    return !(f.value === null || f.value === undefined || (Array.isArray(f.value) && f.value.length === 0));
  });
}

/** 판정에 필요한데 비어 있는 항목(ask가 없어도 — 끝 화면 "아직 비어 있는 조건 k개"·패널 점) */
export function emptyNeeded(profile: ConditionProfile): ConditionDef[] {
  return CONDITION_DEFS.filter((d) => d.neededForFit && isEmptyField(profile.fields[d.key]));
}

/** P46 D111 예산(보유 자산 합계)이 비었는지 — 어떤 길로 조건을 채워도 비어 있으면 묻는다 */
export function budgetEmpty(profile: ConditionProfile): boolean {
  return isEmptyField(profile.fields[BUDGET_KEY]);
}

export function pickQuestions(profile: ConditionProfile, max: number = MAX_QUESTIONS, opts: PickOpts = {}): ConditionDef[] {
  const base = opts.firstVisit ? [...defaultAskables(profile), ...emptyNeeded(profile)] : emptyNeeded(profile);
  // P46 D111: 예산 문항은 '넘김' 목록과 상관없이 늘 묻는다(건너뛸 수 없음)
  const cand = base.filter((d) => !!d.ask && (d.key === BUDGET_KEY || !(opts.auto && opts.skipped?.has(d.key))));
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
