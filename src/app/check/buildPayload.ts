/**
 * A09a-1 G 확인 요청 "보낼 값" 만들기 — **만들기만 하고 보내지 않는다**(네트워크 요청 없음, H-62 승인 전).
 * 허용 목록(engine/check/payloadSchema PAYLOAD_KEYS)만, 값은 확인된 프로필에서만(확인 안 된 칸은 null). 연락처는 null 고정(로그인 방식 결정 뒤).
 * 예산은 확인된 조건으로 만든 예산 구간 아래쪽 끝(만 원)을 1억 단위로 내린 숫자 글자만.
 */
import type { ConfirmedProfile, CheckQuestion } from '../../engine/check/questions';
import { budgetBandOf, HOMES_BAND, type Toggles } from '../../engine/check/toggles';
import { CheckPayloadSchema, type CheckPayload } from '../../engine/check/payloadSchema';

export interface PayloadInput {
  items: readonly { cxId: string; area: string | null; scriptHash: string }[];
  profile: ConfirmedProfile;
  budgetMan: number | null;
  toggles: Toggles;
  questions: readonly CheckQuestion[];
  scriptVersion: string;
}

export function buildPayload(input: PayloadInput): CheckPayload {
  const b = budgetBandOf(input.budgetMan);
  const p = input.profile;
  const payload: CheckPayload = {
    cx_ids: input.items.map((i) => i.cxId),
    area_band: Object.fromEntries(input.items.map((i) => [i.cxId, (i.area ?? null) as CheckPayload['area_band'][string]])),
    budget_band: b === null ? null : String(b),
    move_in_by: p.move_in_by ?? null,
    use: p.use ?? null,
    homes_band: p.homes ? HOMES_BAND[p.homes] : null,
    toggles: { ...input.toggles },
    questions: input.questions.map((q) => q.id),
    script_version: input.scriptVersion,
    script_hash: Object.fromEntries(input.items.map((i) => [i.cxId, i.scriptHash])),
    contact: null,
  };
  return CheckPayloadSchema.parse(payload);
}
