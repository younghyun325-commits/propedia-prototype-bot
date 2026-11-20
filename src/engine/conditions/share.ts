/**
 * P31 공유용 직렬화. P39 링크(#c=)에서 쓴다(이번에는 함수와 테스트만, 화면 진입로 없음).
 * 돈 필드(sensitive)는 **늘** 뺀다: 보유 자산·현금·처분 자산·돌려받을 보증금·대출 여부·대출 종류·연소득·기존 대출·신용점수·가격 기준·검토 가격.
 * 링크로 받지 않는 필드(allowLink false)도 뺀다. 값이 없는 필드는 넣지 않는다.
 */
import { FIELD_DEFS } from './fields';
import type { ConditionProfile } from './types';

export const SHARE_FORMAT_VERSION = 1;

export interface SharedConditions {
  v: typeof SHARE_FORMAT_VERSION;
  fields: Record<string, unknown>;
}

export function serializeForShare(profile: ConditionProfile): SharedConditions {
  const fields: Record<string, unknown> = {};
  for (const d of FIELD_DEFS) {
    if (d.sensitive || !d.allowLink) continue;
    const f = profile.fields[d.key];
    if (!f || f.value === null || f.value === undefined) continue;
    fields[d.key] = f.value;
  }
  return { v: SHARE_FORMAT_VERSION, fields };
}

/** 돈 필드 키(테스트·검사용) */
export const SENSITIVE_KEYS: readonly string[] = FIELD_DEFS.filter((d) => d.sensitive).map((d) => d.key);
