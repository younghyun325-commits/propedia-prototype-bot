/**
 * P32 단지 조건 비교(신호등) 결과를 화면들이 함께 읽는 곳(메모리만, 저장·URL 없음).
 * useConditionCalc가 classifyAll 결과를 넣고, 지도 핀(S13)·3D(P35 예정)는 selectComplexFitMap으로 읽는다(다시 계산하지 않음).
 */
import { create } from 'zustand';
import type { Calc, TraceRule } from '../engine/types';
import type { FitAll, FitStatus } from '../engine/fit';

export interface FitStoreState {
  fit: Calc<FitAll> | null;
}

export const useFitStore = create<FitStoreState>()(() => ({ fit: null }));

export function publishFit(fit: Calc<FitAll> | null): void {
  if (useFitStore.getState().fit !== fit) useFitStore.setState({ fit });
}

export type ComplexFitMap = Record<string, { status: FitStatus; band: string | null }>;

const loanRuleMemo = new WeakMap<FitAll, TraceRule[] | null>();
/** P46 파랑 계산에 쓴 대출 규칙(범례 "확인 전" 배지). 파랑 계산을 안 했으면 null */
export function selectLoanRules(state: FitStoreState): TraceRule[] | null {
  const all = state.fit?.value;
  if (!all) return null;
  if (loanRuleMemo.has(all)) return loanRuleMemo.get(all)!;
  let out: TraceRule[] | null = null;
  for (const r of Object.values(all.byId))
    if (r.loan) {
      out = r.loan.rules;
      break;
    }
  loanRuleMemo.set(all, out);
  return out;
}

/**
 * P52 D166 유리 상자의 파랑 칸: 파랑 판정이 가능한 상태(대출 추정을 실제로 더해 판정한 단지가 있음 — "대출 더해 보기"가 계산에 쓰임)일 때만.
 * 실거주가 아니거나 가격 기준을 고정했거나(D115) 대출 규칙이 준비 전이면 false — 그때는 파랑 판정이 나올 수 없다.
 */
export function blueSlotOn(all: FitAll | null | undefined): boolean {
  if (!all) return false;
  for (const r of Object.values(all.byId)) if (r.loan) return true;
  return false;
}
export const selectBlueOn = (state: FitStoreState): boolean => blueSlotOn(state.fit?.value);

const memo = new WeakMap<FitAll, ComplexFitMap>();
const EMPTY: ComplexFitMap = {};

/** P35(3D)·지도 핀이 쓰는 선택자. classifyAll 결과를 그대로 옮긴다(다시 계산하지 않음) */
export function selectComplexFitMap(state: FitStoreState): ComplexFitMap {
  const all = state.fit?.value;
  if (!all) return EMPTY;
  const hit = memo.get(all);
  if (hit) return hit;
  const out: ComplexFitMap = {};
  for (const [id, r] of Object.entries(all.byId)) out[id] = { status: r.status, band: r.band };
  memo.set(all, out);
  return out;
}
