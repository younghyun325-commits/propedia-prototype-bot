/**
 * P34 E-1 건물 나이 구분(순수 함수, Calc). 날짜·연한은 사실만 말한다: 사업 가능 여부·가치를 판단하지 않는다.
 * - 경과 연수 = 자료 기준일(asOf, 오늘 날짜가 아님) − 대표 사용승인일, 만 나이(기념일 당일부터 한 해 더함). 연도만 있으면 기준 연도 − 그 연도.
 * - 리모델링 연한(building.remodel_age_years) 미만 → young / 이상·재건축 연한(building.rebuild_age_years) 미만 → remodel / 이상 → rebuild /
 *   날짜 없음 → unknown. 연한 정각은 위 구간.
 * 연한 숫자는 rules.json에서만 읽는다(코드에 쓰지 않음). 규칙이 없으면 Pending.
 */
import type { Rule } from '../data/types';
import { PendingSignal, run, type TraceBuilder } from './trace';
import type { Result } from './types';

export const AGE_CLASSES = ['young', 'remodel', 'rebuild', 'unknown'] as const;
export type AgeClass = (typeof AGE_CLASSES)[number];

export const AGE_RULES = { remodel: 'building.remodel_age_years', rebuild: 'building.rebuild_age_years' } as const;

export interface AgeThresholds {
  remodel: number;
  rebuild: number;
}

export interface AgeInput {
  approvedDate: string | null;
  approvedYear: number | null;
  /** 자료 기준일 'YYYY-MM-DD' */
  asOf: string;
}

export interface AgeResult {
  cls: AgeClass;
  /** 경과 연수(날짜 없으면 null) */
  years: number | null;
  /** 날짜 없이 연도만으로 셌는가 */
  yearOnly: boolean;
  thresholds: AgeThresholds;
}

/** 경과 연수(만). 날짜가 없고 연도만 있으면 연도 차 */
export function yearsSince(approvedDate: string | null, approvedYear: number | null, asOf: string): { years: number | null; yearOnly: boolean } {
  const ay = Number(asOf.slice(0, 4));
  if (approvedDate && /^\d{4}-\d{2}-\d{2}$/.test(approvedDate)) {
    const y = Number(approvedDate.slice(0, 4));
    const before = asOf.slice(5) < approvedDate.slice(5);
    return { years: Math.max(0, ay - y - (before ? 1 : 0)), yearOnly: false };
  }
  if (approvedYear !== null && Number.isFinite(approvedYear)) return { years: Math.max(0, ay - approvedYear), yearOnly: true };
  return { years: null, yearOnly: false };
}

export function classOfYears(years: number | null, t: AgeThresholds): AgeClass {
  if (years === null) return 'unknown';
  if (years >= t.rebuild) return 'rebuild';
  if (years >= t.remodel) return 'remodel';
  return 'young';
}

const yearsOf = (r: Rule): number | null => (r.unit === 'years' && r.value ? r.value.years : null);

/** 연한 두 개를 규칙에서 꺼낸다(trace에 남김). 값이 없으면 Pending */
function thresholdsFrom(t: TraceBuilder): AgeThresholds {
  const out: Partial<AgeThresholds> = {};
  for (const k of ['remodel', 'rebuild'] as const) {
    const r = t.rule(AGE_RULES[k]);
    const v = yearsOf(r);
    if (v === null) throw new PendingSignal({ status: 'rule_not_ready', rule_key: r.rule_key, message: `아직 확인되지 않은 규칙: ${r.label}` });
    out[k] = v;
  }
  return out as AgeThresholds;
}

/** 연한 두 개(규칙). 값이 없으면 Pending */
export function ageThresholds(rules: readonly Rule[], asOf: string): Result<AgeThresholds> {
  return run(rules, asOf, (t) => {
    const value = thresholdsFrom(t);
    return { value, formula: `리모델링 연한 ${value.remodel}년, 재건축 연한 ${value.rebuild}년(사용승인일부터)` };
  });
}

export function classifyAge(input: AgeInput, rules: readonly Rule[]): Result<AgeResult> {
  return run(rules, input.asOf, (t) => {
    const th = thresholdsFrom(t);
    const { years, yearOnly } = yearsSince(input.approvedDate, input.approvedYear, input.asOf);
    const cls = classOfYears(years, th);
    if (yearOnly) t.warn('year_only', '사용승인일 없이 건축연도로 셌어요');
    return {
      value: { cls, years, yearOnly, thresholds: th },
      formula: years === null ? '사용승인일 없음' : `기준일 ${input.asOf} − ${input.approvedDate ?? `${input.approvedYear}년`} = ${years}년`,
    };
  });
}

/** 사실 문장(판단 없음). 연한 숫자는 규칙 값 그대로, "확인 전" 배지는 화면이 RuleMark로 붙인다 */
export function ageSentence(r: AgeResult): string {
  if (r.years === null) return '사용승인일 자료가 없어요';
  const head = `준공 ${r.years}년${r.yearOnly ? '(건축연도 기준)' : ''}`;
  if (r.cls === 'rebuild') return `${head} · 재건축 연한(${r.thresholds.rebuild}년)이 지났어요`;
  if (r.cls === 'remodel') return `${head} · 리모델링 연한(${r.thresholds.remodel}년)이 지났어요`;
  return `${head} · 리모델링 연한(${r.thresholds.remodel}년) 전이에요`;
}
