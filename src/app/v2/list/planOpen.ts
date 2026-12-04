/**
 * DS12-C C1(D598) 개발 계획 패널 열기 — 세 입구(상세 개발 계획 줄의 사업 이름 · 목록 개발 계획 보기 · 지도 사업 구역·점)가 **같은 함수**로 같은 패널을 연다.
 * 저장하지 않는 작은 외부 저장소(주소·localStorage 밖). 다른 사업을 누르면 그 사업으로 바뀐다.
 */
import { useSyncExternalStore } from 'react';
import type { RedevPlansFile } from '../../../data/redevPlans';
import { REDEV_PLANS_PATH } from '../../../domain/redevelopmentStages';

let fileP: Promise<RedevPlansFile | null> | null = null;
/** 패널 자료(plans.json)를 한 번만 받는다(세션 메모리, 못 받으면 null) */
export function loadPlans(): Promise<RedevPlansFile | null> {
  fileP ??= fetch(REDEV_PLANS_PATH)
    .then((r) => (r.ok ? (r.json() as Promise<RedevPlansFile>) : null))
    .catch(() => null);
  return fileP;
}
/** 시험용 */
export function resetPlans(): void {
  fileP = null;
}

let cur: string | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function openPlan(id: string): void {
  if (cur === id) return;
  cur = id;
  emit();
}

export function closePlan(): void {
  if (cur === null) return;
  cur = null;
  emit();
}

export const planOpenId = (): string | null => cur;

export function usePlanId(): string | null {
  return useSyncExternalStore(
    (f) => (subs.add(f), () => void subs.delete(f)),
    () => cur,
    () => null,
  );
}
