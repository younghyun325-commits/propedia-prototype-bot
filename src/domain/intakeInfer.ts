/**
 * A02 B 조건 프로필 추론 규칙 5개(data-src/inference-rules.yaml → src/data/intake/intakeData.json). 순수.
 * 추론값은 늘 확인 안 됨(confirmed false), 출처 '답에서 정함'(derived — 계획서 4종의 '추론'), rule_id를 붙인다.
 * 사용자가 고르거나 말한 칸·AI 기억 칸은 덮지 않는다(출처 규칙 canOverwrite — derived는 derived·default만 덮음).
 * 근거가 사라지면 그 규칙이 정한 값(같은 rule_id, 아직 derived)을 지운다.
 * 기존 코드와 겹침(docs/pivot/PROFILE_MAP.md 4절): 목적이 활용 방식을 미리 고름(P53)은 목적 계산(purposeFromIntake)으로 연결,
 * P40 규칙표(domain/deriveConditions — '해당 없음')와 P47 선호 판정은 이 다섯과 겹치지 않는다.
 */
import data from '../data/intake/intakeData.json';
import { monthsUntil, setIntakeField, type IntakeKey, type IntakeProfile, type IntakeValues } from './intakeProfile';

interface RuleRow {
  id: string;
  sets: string;
  basis?: string;
  basis_one_child?: string;
  basis_two_children?: string;
  extra_min?: number;
  within_months?: number;
  regulation?: string;
}
export const INFERENCE_RULES: readonly RuleRow[] = data.rules as RuleRow[];
const rule = (id: string): RuleRow => INFERENCE_RULES.find((r) => r.id === id)!;

/** INF-04 통화 질문 앞쪽(A09 대본 질문 id) */
export const CALL_FIRST_QUESTIONS: readonly string[] = ['tenant', 'move_in'];

type Want = { [K in IntakeKey]?: { value: IntakeValues[K]; rule: string; basis: string } };

/** 지금 값으로 각 규칙이 정할 값(없으면 그 칸 없음) */
export function inferWanted(p: IntakeProfile, today: string): Want {
  const v = <K extends IntakeKey>(k: K) => p.fields[k]?.value as IntakeValues[K] | undefined;
  const out: Want = {};
  const hh = v('household');
  if (hh?.kind === 'couple_kids') {
    const r = rule('INF-01');
    const two = (hh.kids ?? 1) >= 2;
    out.area_m2 = { value: two ? { min: 84, max: null } : { min: 59, max: null }, rule: r.id, basis: (two ? r.basis_two_children : r.basis_one_child) ?? '' };
  }
  if (hh?.kind === 'single') {
    const r = rule('INF-02');
    const cur = v('property_types') ?? ['apartment'];
    out.property_types = { value: cur.includes('officetel') ? cur : [...cur, 'officetel'], rule: r.id, basis: r.basis ?? '' };
  }
  const cm = v('commute');
  if (cm && 'minutes' in cm) {
    const r = rule('INF-03');
    out.commute_cutoff_min = { value: cm.minutes + (r.extra_min ?? 10), rule: r.id, basis: r.basis ?? '' };
  }
  const mi = v('move_in_by');
  if (mi && mi !== 'any') {
    const r = rule('INF-04');
    const left = monthsUntil(mi, today);
    if (left !== null && left <= (r.within_months ?? 6)) out.call_question_order = { value: [...CALL_FIRST_QUESTIONS], rule: r.id, basis: r.basis ?? '' };
  }
  const use = v('use');
  if (use === 'rent' || use === 'later') {
    const r = rule('INF-05');
    out.reg_exclude = { value: { reason: 'REG', regulation: r.regulation ?? '' }, rule: r.id, basis: r.basis ?? '' };
  }
  return out;
}

/** 추론을 돌려 프로필에 반영(새 값 넣기 + 근거가 사라진 추론값 지우기). 같은 값이면 같은 객체 */
export function applyInference(p: IntakeProfile, at: string): IntakeProfile {
  const today = at.slice(0, 10);
  const want = inferWanted(p, today);
  let next = p;
  const keys = new Set<IntakeKey>([...(Object.keys(want) as IntakeKey[]), ...(Object.entries(p.fields).filter(([, f]) => f?.rule_id && f.source === 'derived').map(([k]) => k as IntakeKey))]);
  for (const k of keys) {
    const w = want[k];
    const cur = next.fields[k];
    // 사용자가 [맞아요]로 확인한 값은 다시 계산해도 그대로 둔다
    if (cur?.confirmed) continue;
    if (!w) {
      if (cur && cur.source === 'derived' && cur.rule_id) next = setIntakeField(next, k, null, 'derived', { at });
      continue;
    }
    if (cur && cur.source === 'derived' && cur.rule_id === w.rule && JSON.stringify(cur.value) === JSON.stringify(w.value)) continue;
    next = setIntakeField(next, k, w.value as never, 'derived', { at, rule_id: w.rule, basis: w.basis, confirmed: false });
  }
  return next;
}
