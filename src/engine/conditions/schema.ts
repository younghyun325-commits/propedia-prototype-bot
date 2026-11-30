/**
 * P31 조건 프로필 저장 형식(zod, persist v9). 손상 복구: 형식이 틀리면 섹션에서 다시 만든다(lib/conditionProfileStore).
 * 첫 화면 묶음에 넣지 않는다(store는 큰 틀만 보고, 이 검사는 처음 쓸 때).
 */
import { z } from 'zod';
import { HISTORY_MAX } from './types';
import { SOURCES } from '../../domain/conditionSources';

// P40 출처 5가지(persist v10). 옛 값은 store 마이그레이션·resolveProfile이 먼저 옮긴다(domain/conditionSources)
const SOURCE = z.enum(SOURCES);
// P40: popup = 빈 칸 질문 팝업, panel = 내 조건 패널
const VIA = z.enum(['quick3', 'chip', 'detail', 'relax', 'migration', 'ai', 'link', 'popup', 'panel', 'purpose', 'intake']);

export const ConditionFieldSchema = z.strictObject({
  value: z.unknown(),
  source: SOURCE,
  locked: z.boolean(),
  confirmed: z.boolean(),
  na: z.boolean().optional(),
  basis: z.string().max(300).optional(),
  // P42d(persist v11) AI 추론 까닭 한 줄
  why: z.string().max(60).optional(),
  calcRef: z.string().max(100).optional(),
  derivedFrom: z.array(z.string()).optional(),
  updatedAt: z.string(),
});

const LINE = z.strictObject({
  key: z.string(),
  before: ConditionFieldSchema.nullable(),
  after: ConditionFieldSchema,
});

export const ConditionProfileSchema = z.strictObject({
  fields: z.record(z.string(), ConditionFieldSchema),
  history: z
    .array(
      z.strictObject({
        id: z.string(),
        at: z.string(),
        via: VIA,
        lines: z.array(LINE),
        note: z.string().optional(),
        revertOf: z.string().optional(),
      }),
    )
    .max(HISTORY_MAX),
  suggestions: z.array(
    z.strictObject({
      id: z.string(),
      key: z.string(),
      value: z.unknown(),
      source: SOURCE,
      message: z.string(),
      at: z.string(),
      via: VIA,
    }),
  ),
  lastCount: z
    .strictObject({
      total: z.number().int().min(0),
      byDong: z.record(z.string(), z.number().int().min(0)),
      // P32 상태별 단지 수(알림 "초록 +3 · 빨강 −2"). P31 저장값에는 없다
      byStatus: z.strictObject({ green: z.number().int().min(0), blue: z.number().int().min(0).optional(), yellow: z.number().int().min(0), red: z.number().int().min(0), gray: z.number().int().min(0) }).optional(),
      at: z.string(),
    })
    .nullable(),
  quickStart: z.strictObject({ at: z.string(), loanWanted: z.boolean() }).nullable().optional(),
});
