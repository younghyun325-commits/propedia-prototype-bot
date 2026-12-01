/**
 * A11a-1 A 통화 결과 형식(zod 하나). 사람 통화 콘솔(A11)·AI 통화(A15)·리포트(A12 verifyItem)·서버(A08 call_results 표)가 같은 형식을 쓴다. 순수(파일·fetch·Date.now 없음).
 * 칸끼리 규칙(superRefine):
 *  1. outcome이 answered가 아니면 매물·개수·호가·층·입주·세입자 칸은 null/unknown
 *  2. asking_min ≤ asking_max, 하나만 있으면 같은 값으로 채운다(transform)
 *  3. 호가가 있으면 asking_readback_ok가 true여야 저장("복창 확인이 필요해요")
 *  4. listing_exists가 no면 호가·개수 null
 *  5. 호가가 1억 원 미만·300억 원 초과면 입력 실수로 봄(단위 빠짐 등)
 * 대표자명·사용자 원값 칸은 없다(.strict — 모르는 칸 거부).
 */
import { z } from 'zod';
import { BAND_NAME } from '../shared/bandNames';

export const OUTCOMES = ['answered', 'no_answer', 'busy', 'refused', 'wrong_number', 'opt_out', 'callback'] as const;
export type CallOutcome = (typeof OUTCOMES)[number];
export const LISTING_COUNT_BANDS = ['1', '2-3', '4+'] as const;
export const FLOOR_BANDS = ['low', 'mid', 'high'] as const;
export const TENANT_STATUSES = ['none', 'tenant', 'owner_living', 'unknown'] as const;
export const AREA_BAND_CODES = Object.keys(BAND_NAME) as [string, ...string[]];

/** 호가 범위(원) — 이 밖이면 입력 실수로 본다 */
export const ASKING_MIN_WON = 100_000_000;
export const ASKING_MAX_WON = 30_000_000_000;
export const VISIT_SLOTS_MAX = 200;
export const MEMO_MAX = 500;

/** 서울 시각 ISO(초·소수 초 선택) — 통화 시각은 늘 +09:00로 적는다 */
const SEOUL_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?\+09:00$/;

export const RESULT_ERRORS = {
  notAnsweredFields: '응답하지 않은 통화에는 매물·호가·층·입주·세입자를 적지 않아요',
  minMax: '호가 아래쪽이 위쪽보다 커요',
  readback: '복창 확인이 필요해요',
  noListingAsking: '매물이 없다고 했으면 호가·개수를 적지 않아요',
  askingRange: '호가가 1억 원 미만이거나 300억 원을 넘어요. 단위를 확인해 주세요',
} as const;

const won = z.number().int().nonnegative().nullable();

const Base = z.strictObject({
  outcome: z.enum(OUTCOMES),
  listing_exists: z.enum(['yes', 'no', 'unknown']),
  listing_count_band: z.enum(LISTING_COUNT_BANDS).nullable(),
  asking_min: won,
  asking_max: won,
  asking_readback_ok: z.boolean(),
  floor_band: z.enum(FLOOR_BANDS).nullable(),
  move_in_from: z.union([z.literal('now'), z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)]).nullable(),
  tenant_status: z.enum(TENANT_STATUSES),
  visit_slots: z.string().max(VISIT_SLOTS_MAX).nullable(),
  contact_share_ok: z.boolean().nullable(),
  memo: z.string().max(MEMO_MAX).nullable(),
  duration_sec: z.number().int().nonnegative(),
  area_band: z.enum(AREA_BAND_CODES),
  called_at: z.string().regex(SEOUL_ISO),
  source: z.enum(['human', 'ai']),
});

export type CallResultInput = z.input<typeof Base>;

export const CallResultSchema = Base.superRefine((r, ctx) => {
  const issue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
  if (r.outcome !== 'answered') {
    const filled: [keyof typeof r, boolean][] = [
      ['listing_exists', r.listing_exists !== 'unknown'],
      ['listing_count_band', r.listing_count_band !== null],
      ['asking_min', r.asking_min !== null],
      ['asking_max', r.asking_max !== null],
      ['floor_band', r.floor_band !== null],
      ['move_in_from', r.move_in_from !== null],
      ['tenant_status', r.tenant_status !== 'unknown'],
    ];
    for (const [k, bad] of filled) if (bad) issue(k, RESULT_ERRORS.notAnsweredFields);
  }
  const hasAsking = r.asking_min !== null || r.asking_max !== null;
  if (r.asking_min !== null && r.asking_max !== null && r.asking_min > r.asking_max) issue('asking_max', RESULT_ERRORS.minMax);
  if (r.listing_exists === 'no' && (hasAsking || r.listing_count_band !== null)) issue('listing_exists', RESULT_ERRORS.noListingAsking);
  for (const k of ['asking_min', 'asking_max'] as const) {
    const v = r[k];
    if (v !== null && (v < ASKING_MIN_WON || v > ASKING_MAX_WON)) issue(k, RESULT_ERRORS.askingRange);
  }
  if (hasAsking && !r.asking_readback_ok) issue('asking_readback_ok', RESULT_ERRORS.readback);
}).transform((r) => {
  // 둘 중 하나만 있으면 같은 값으로 본다
  const lo = r.asking_min ?? r.asking_max;
  const hi = r.asking_max ?? r.asking_min;
  return { ...r, asking_min: lo, asking_max: hi };
});

export type CallResult = z.output<typeof CallResultSchema>;

export type ParseResult = { ok: true; value: CallResult } | { ok: false; errors: { path: string; message: string }[] };

export function parseCallResult(input: unknown): ParseResult {
  const r = CallResultSchema.safeParse(input);
  if (r.success) return { ok: true, value: r.data };
  return { ok: false, errors: r.error.issues.map((i) => ({ path: i.path.map(String).join('.'), message: i.message })) };
}

/** Date → 서울 시각 ISO 'YYYY-MM-DDTHH:mm:ss+09:00'(실행 컴퓨터 시간대와 무관) */
export function seoulIso(at: Date): string {
  return `${new Date(at.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 19)}+09:00`;
}

/** 응답하지 않은 통화(무응답 등)의 빈 결과 — 폼 기본값·테스트 공용 */
export function emptyResult(over: Partial<CallResultInput> & Pick<CallResultInput, 'area_band' | 'called_at'>): CallResultInput {
  return {
    outcome: 'no_answer',
    listing_exists: 'unknown',
    listing_count_band: null,
    asking_min: null,
    asking_max: null,
    asking_readback_ok: false,
    floor_band: null,
    move_in_from: null,
    tenant_status: 'unknown',
    visit_slots: null,
    contact_share_ok: null,
    memo: null,
    duration_sec: 0,
    source: 'human',
    ...over,
  };
}
