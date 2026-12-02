/**
 * DS3 질문 일곱 개의 순서·칸·그림(질문 화면·가져오기 결과·직접 고르기가 같이 씀 — 가벼운 조각, 엔진 없음).
 * 순서·저장 키는 옛 질문 화면(src/app/intake/QuestionsPage)과 같다.
 */
import type { IntakeKey } from '../../domain/intakeProfile';
import type { EmojiName } from './parts';

export const TOTAL = 7;
export const STEPS = ['use', 'cash', 'loan', 'homes', 'commute', 'household', 'moveIn'] as const;
export type StepKey = (typeof STEPS)[number];
export const STEP_EMOJI: Partial<Record<StepKey, EmojiName>> = { use: 'house', cash: 'money', commute: 'metro' };
/** 질문의 첫 칸(패널·결과 줄 값) */
export const STEP_FIELD: Record<StepKey, IntakeKey> = { use: 'use', cash: 'cash_band', loan: 'loan', homes: 'homes', commute: 'commute', household: 'household', moveIn: 'move_in_by' };
/** 가져오기 결과에서 고치러 온 표시(`/start?step=n&from=import`) */
export const FROM_IMPORT = 'import';
export const editStepHref = (step: number): string => `/start?step=${step}&from=${FROM_IMPORT}`;
