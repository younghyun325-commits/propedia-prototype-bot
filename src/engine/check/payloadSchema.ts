/**
 * A09a-1 G 확인 요청 "보낼 값" 스키마(허용 목록만, `.strict()` — 모르는 칸 거부). 서버(A08 뒤)가 같은 스키마로 다시 검사한다.
 * 지금은 만들어 보여 주기만 하고 보내지 않는다(원칙 1 개정안 H-62 승인 전 — 서버 저장 코드 없음).
 * 단지마다 다른 값(평형대·대본 확인 번호)은 단지 id → 값 객체로 둔다(최상위 키는 허용 목록 그대로).
 * 돈은 1억 단위 내림 구간 숫자 글자만(budget_band, 예 4.7억 → "4"). 소득·현금 원값 칸은 없다(D276).
 */
import { z } from 'zod';
import { QUESTION_IDS } from './types';
import { TOGGLE_IDS } from './toggles';

export const PAYLOAD_KEYS = ['cx_ids', 'area_band', 'budget_band', 'move_in_by', 'use', 'homes_band', 'toggles', 'questions', 'script_version', 'script_hash', 'contact'] as const;

const AREA_BAND = z.enum(['10', '20', '30', '40p', 'O1', 'O2', 'O3', 'O4']);
const HASH = z.string().regex(/^[0-9a-f]{64}$/);

export const CheckPayloadSchema = z.strictObject({
  cx_ids: z.array(z.string().min(1)).min(1).max(5),
  area_band: z.record(z.string(), AREA_BAND.nullable()),
  budget_band: z.string().regex(/^\d{1,3}$/).nullable(),
  move_in_by: z.union([z.string().regex(/^\d{4}-\d{2}$/), z.literal('any')]).nullable(),
  use: z.enum(['live', 'later', 'rent']).nullable(),
  homes_band: z.enum(['0', '1', '2+']).nullable(),
  toggles: z.strictObject(Object.fromEntries(TOGGLE_IDS.map((k) => [k, z.boolean()])) as Record<(typeof TOGGLE_IDS)[number], z.ZodBoolean>),
  questions: z.array(z.enum(QUESTION_IDS)).min(1),
  script_version: z.string().min(1),
  script_hash: z.record(z.string(), HASH),
  /** 로그인 방식이 정해지기 전에는 늘 null(A08 뒤 채움) */
  contact: z.null(),
});
export type CheckPayload = z.infer<typeof CheckPayloadSchema>;
