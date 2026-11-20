/**
 * P34 E 단지 건물 나이 결과를 화면들이 함께 읽는 곳(메모리만, 저장·URL 없음).
 * S13이 complex-buildings.json + 규칙으로 계산해 넣고(computeComplexAges), 지도 핀·묶음·범례·배지와 P35 3D(selectComplexAgeMap)가 읽는다.
 */
import { create } from 'zustand';
import type { Rule } from '../data/types';
import type { ComplexBuildingsFile } from '../data/buildings';
import { ageThresholds, classifyAge, type AgeClass, type AgeResult, type AgeThresholds } from '../engine/age';
import { isPending, type Calc, type Trace } from '../engine/types';

export interface ComplexAge {
  cls: AgeClass;
  years: number | null;
  yearOnly: boolean;
}
export interface ComplexAges {
  asOf: string;
  thresholds: AgeThresholds | null;
  byId: Record<string, ComplexAge>;
  /** 쓴 규칙(연한 두 개, "확인 전" 배지용) */
  rules: Trace['rules'];
}

/** 순수: 파일 + 규칙 → 단지별 나이 구분(기준일 = 파일 as_of) */
export function computeComplexAges(file: ComplexBuildingsFile, rules: readonly Rule[]): ComplexAges {
  const th = ageThresholds(rules, file.as_of);
  const byId: Record<string, ComplexAge> = {};
  if (isPending(th)) {
    for (const c of file.complexes) byId[c.complexId] = { cls: 'unknown', years: null, yearOnly: false };
    return { asOf: file.as_of, thresholds: null, byId, rules: [] };
  }
  for (const c of file.complexes) {
    const r = classifyAge({ approvedDate: c.approvedDate, approvedYear: c.approvedYear, asOf: file.as_of }, rules) as Calc<AgeResult>;
    byId[c.complexId] = { cls: r.value.cls, years: r.value.years, yearOnly: r.value.yearOnly };
  }
  return { asOf: file.as_of, thresholds: th.value, byId, rules: th.trace.rules };
}

export interface AgeStoreState {
  ages: ComplexAges | null;
}
export const useAgeStore = create<AgeStoreState>()(() => ({ ages: null }));

export function publishAges(ages: ComplexAges | null): void {
  if (useAgeStore.getState().ages !== ages) useAgeStore.setState({ ages });
}

export type ComplexAgeMap = Record<string, AgeClass>;
const memo = new WeakMap<ComplexAges, ComplexAgeMap>();
const EMPTY: ComplexAgeMap = {};

/** P34 E-6 P35(3D)가 쓰는 선택자: 단지 id → 나이 구분(지도 핀과 같은 결과, 다시 계산하지 않음) */
export function selectComplexAgeMap(state: AgeStoreState): ComplexAgeMap {
  const a = state.ages;
  if (!a) return EMPTY;
  const hit = memo.get(a);
  if (hit) return hit;
  const out: ComplexAgeMap = {};
  for (const [id, v] of Object.entries(a.byId)) out[id] = v.cls;
  memo.set(a, out);
  return out;
}
