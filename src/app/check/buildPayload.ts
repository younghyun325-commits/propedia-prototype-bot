/**
 * A09a-1 G 확인 요청 "보낼 값" 만들기 — 만들기만 하고 보내지는 submitCheck가 한다(서버가 켜졌을 때만).
 * 허용 목록(engine/check/payloadSchema PAYLOAD_KEYS)만, 값은 확인된 프로필에서만(확인 안 된 칸은 null). 연락처는 null 고정(로그인 방식 결정 뒤).
 * 예산은 확인된 조건으로 만든 예산 구간 아래쪽 끝(만 원)을 1억 단위로 내린 숫자 글자만.
 * P1-1(A13, D368): 단지 대본 해시는 payload 칸으로 만든다(src/shared/scriptHashInput — 서버가 같은 함수로 다시 계산).
 */
import type { ConfirmedProfile, CheckQuestion } from '../../engine/check/questions';
import { budgetBandOf, HOMES_BAND, type Toggles } from '../../engine/check/toggles';
import { CheckPayloadSchema, type CheckPayload } from '../../engine/check/payloadSchema';
import { cxScriptHash, type ScriptHashFields } from '../../shared/scriptHashInput';

export interface PayloadFieldsInput {
  items: readonly { cxId: string; area: string | null }[];
  profile: ConfirmedProfile;
  budgetMan: number | null;
  toggles: Toggles;
  questions: readonly CheckQuestion[];
  scriptVersion: string;
}

export interface PayloadInput extends PayloadFieldsInput {
  items: readonly { cxId: string; area: string | null; scriptHash: string }[];
}

/** 순수: 해시를 뺀 보낼 값(대본 해시 입력과 같은 칸) */
export function payloadFields(input: PayloadFieldsInput): ScriptHashFields & { cx_ids: string[] } {
  const b = budgetBandOf(input.budgetMan);
  const p = input.profile;
  return {
    cx_ids: input.items.map((i) => i.cxId),
    area_band: Object.fromEntries(input.items.map((i) => [i.cxId, (i.area ?? null) as CheckPayload['area_band'][string]])),
    budget_band: b === null ? null : String(b),
    move_in_by: p.move_in_by ?? null,
    use: p.use ?? null,
    homes_band: p.homes ? HOMES_BAND[p.homes] : null,
    toggles: { ...input.toggles },
    questions: input.questions.map((q) => q.id),
    script_version: input.scriptVersion,
  };
}

/** 단지마다 대본 해시(화면이 "대본 확인 번호"로 보이고 payload에 담는 값) */
export async function payloadScriptHashes(input: PayloadFieldsInput): Promise<Map<string, string>> {
  const f = payloadFields(input);
  return new Map(await Promise.all(f.cx_ids.map(async (id) => [id, await cxScriptHash(f, id)] as const)));
}

export function buildPayload(input: PayloadInput): CheckPayload {
  const payload: CheckPayload = {
    ...payloadFields(input),
    script_hash: Object.fromEntries(input.items.map((i) => [i.cxId, i.scriptHash])),
    contact: null,
  };
  return CheckPayloadSchema.parse(payload);
}
