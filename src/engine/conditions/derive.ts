/**
 * P31 파생 계산. 순수 함수 — 후보값(자료로 계산한 값)은 부르는 쪽(lib/conditionProfileModel)이 기존 엔진으로 만들어 넘긴다
 * (최대 매입가 = regionsModel.maxPurchasePrice = maxPrice 엔진, 보유 자산 기준 = fundingModel equity, Calc trace 연결은 calcRef).
 *
 * - 잠기지 않은 파생 필드만 다시 계산한다(값·출처 derived·근거).
 * - 잠긴 파생 필드는 후보값을 계산해 지금 값과 다르면 suggestion으로 돌려준다
 *   ("보유 자산 기준 최대 매입가는 ○○이에요. 바꿀까요?").
 */
import { sameValue } from './fields';
import type { ConditionField, ConditionProfile, Suggestion } from './types';

export interface DerivedCandidate {
  /** 후보값(만 원). 계산할 수 없으면 null */
  value: number | null;
  /** 근거 문장(쉬운 말) */
  basis: string;
  /** 계산 근거 id(근거 보기) */
  calcRef: string;
  /** 제안 문장(잠겼을 때). 숫자 표기는 부르는 쪽이 money.ts로 만든다 */
  suggestMessage: string;
}

export interface DeriveData {
  now: string;
  /** 키 → 후보값. 없는 키는 건드리지 않는다 */
  candidates: Record<string, DerivedCandidate>;
}

export interface DeriveResult {
  profile: ConditionProfile;
  /** 다시 계산한 필드(잠기지 않은 것) */
  calcs: { key: string; value: number | null; calcRef: string }[];
  /** 새로 생긴 제안(잠긴 것) */
  suggestions: Suggestion[];
  /** 값이 바뀐 필드(알림 "업데이트됨") */
  updated: string[];
}

export function deriveProfile(profile: ConditionProfile, data: DeriveData): DeriveResult {
  const fields = { ...profile.fields };
  const calcs: DeriveResult['calcs'] = [];
  const suggestions: Suggestion[] = [];
  const updated: string[] = [];
  let kept = profile.suggestions;
  for (const [key, c] of Object.entries(data.candidates)) {
    const cur = fields[key];
    if (!cur) continue;
    // 사용자·AI 값(said·llm)은 파생 값으로 덮지 않는다(0-C 덮어쓰기 표: derived는 default만)
    if (!cur.locked && (cur.source === 'derived' || cur.source === 'default')) {
      calcs.push({ key, value: c.value, calcRef: c.calcRef });
      if (sameValue(cur.value, c.value) && cur.source === 'derived' && cur.basis === c.basis) continue;
      const next: ConditionField = {
        ...cur,
        value: c.value,
        source: 'derived',
        basis: c.basis,
        calcRef: c.calcRef,
        updatedAt: data.now,
      };
      if (!sameValue(cur.value, c.value)) updated.push(key);
      fields[key] = next;
      continue;
    }
    if (cur.locked) {
      const has = kept.find((s) => s.key === key);
      if (c.value === null || sameValue(cur.value, c.value)) {
        // 같아졌으면 남은 제안을 지운다
        if (has && has.source === 'derived') kept = kept.filter((s) => s !== has);
        continue;
      }
      if (has && has.source === 'derived' && sameValue(has.value, c.value)) continue;
      const s: Suggestion = {
        id: `derive:${key}@${data.now}`,
        key,
        value: c.value,
        source: 'derived',
        message: c.suggestMessage,
        at: data.now,
        via: 'chip',
      };
      kept = [...kept.filter((x) => x.key !== key), s];
      suggestions.push(s);
    }
  }
  return { profile: { ...profile, fields, suggestions: kept }, calcs, suggestions, updated };
}
