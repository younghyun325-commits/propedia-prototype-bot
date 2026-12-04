/**
 * DS12-C C1(D598) 개발 계획 패널 자료(plans.json)를 한 번만 받는다(세션 메모리, 못 받으면 null) — 패널 묶음 안에만(목록 묶음 밖).
 */
import type { RedevPlansFile } from '../../../data/redevPlans';
import { REDEV_PLANS_PATH } from '../../../domain/redevelopmentStages';

let fileP: Promise<RedevPlansFile | null> | null = null;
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
