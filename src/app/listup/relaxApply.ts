/**
 * A05-2 I 완화 제안 적용: 엔진 완화 후보(relaxCandidates — 같은 id)의 바뀐 칸만 **확인된 사용자 값**('내가 고름')으로 저장(lib/intakeStore saveIntake → 이전 프로필은 profileHistory).
 * 화면에서 값을 새로 만들지 않는다. 돈 조건 제안은 엔진이 만들지 않는다.
 */
import { buildContext } from '../../engine/listup/context';
import { relaxCandidates } from '../../engine/listup/relax';
import type { ListupData, ListupMoney } from '../../engine/listup/types';
import { setIntakeField, type IntakeFields, type IntakeKey } from '../../domain/intakeProfile';
import { nowIso, saveIntake } from '../../lib/intakeStore';

/** 바꿨으면 true */
export function applyRelax(id: string, fields: IntakeFields, money: ListupMoney | null, data: ListupData, anyCommuteOk: boolean): boolean {
  const profile = { fields, money };
  const cand = relaxCandidates(profile, buildContext(profile, data), anyCommuteOk).find((c) => c.id === id);
  if (!cand) return false;
  const changed = (Object.keys(cand.fields) as IntakeKey[]).filter((k) => JSON.stringify(cand.fields[k]?.value) !== JSON.stringify(fields[k]?.value));
  if (!changed.length) return false;
  const at = nowIso();
  saveIntake((p) => changed.reduce((acc, k) => setIntakeField(acc, k, cand.fields[k]!.value as never, 'user', { at, confirmed: true }), p));
  return true;
}
