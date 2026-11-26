/**
 * P56 목적별 추가 질문("더 알려 주기", D194·D195·D196) 한 곳 — 앱(카드·저장)·검사 스크립트·MCP가 같이 쓴다. 순수.
 *
 * - 질문 6개(목적마다 2개), 모두 선택 입력. 답은 **판정·경로·칩을 바꾸지 않는다**(D171 확장) — 문장(my_case_variants)만 고른다.
 * - 저장(분석 store `purposeAnswers`)은 이 기기에만. 공유 링크에는 넣지 않는다.
 * - 바깥(복사 글·MCP)에는 **범주 답만**(D195). 지금 집 산 연·월은 "입력함"으로만 — `answerFactsOf`가 연·월을 'entered'로 바꾼다.
 */
import type { Purpose } from './purpose';

export type SetPurposeKey = Exclude<Purpose, 'unset'>;

export type ChoiceQuestionKey = 'fh_first_purchase' | 'fh_household_no_home' | 'mu_sell_plan' | 'ri_home_count' | 'ri_live_plan';
export type QuestionKey = ChoiceQuestionKey | 'mu_bought_when';

/** 고르는 답 하나(값 = 저장·조건·MCP에 쓰는 코드, label = 화면 글) */
export interface AnswerOption {
  value: string;
  label: string;
  /** 복사 글("내 답: …")에 쓰는 짧은 글 */
  copy: string;
}

export interface ChoiceQuestion {
  key: ChoiceQuestionKey;
  purpose: SetPurposeKey;
  kind: 'choice';
  text: string;
  options: readonly AnswerOption[];
}
export interface MonthQuestion {
  key: 'mu_bought_when';
  purpose: SetPurposeKey;
  kind: 'month';
  text: string;
}
export type PurposeQuestion = ChoiceQuestion | MonthQuestion;

const yesNo = (what: string): AnswerOption[] => [
  { value: 'yes', label: '예', copy: `${what} 예` },
  { value: 'no', label: '아니요', copy: `${what} 아니요` },
  { value: 'unknown', label: '모름', copy: `${what} 모름` },
];
const plan = (what: string): AnswerOption[] => [
  { value: 'has', label: '있음', copy: `${what} 있음` },
  { value: 'none', label: '없음', copy: `${what} 없음` },
  { value: 'unsure', label: '아직 모름', copy: `${what} 아직 모름` },
];

/** D194 표 그대로(목적 순서 = 화면 순서) */
export const PURPOSE_QUESTIONS: readonly PurposeQuestion[] = [
  { key: 'fh_first_purchase', purpose: 'first_home', kind: 'choice', text: '생애 처음 집을 사는 건가요?', options: yesNo('생애 첫 집 구매') },
  { key: 'fh_household_no_home', purpose: 'first_home', kind: 'choice', text: '함께 사는 가족도 모두 집이 없나요?', options: yesNo('함께 사는 가족 모두 집 없음') },
  { key: 'mu_bought_when', purpose: 'move_up', kind: 'month', text: '지금 집은 언제 샀나요?' },
  { key: 'mu_sell_plan', purpose: 'move_up', kind: 'choice', text: '지금 집을 팔 계획이 있나요?', options: plan('지금 집 팔 계획') },
  {
    key: 'ri_home_count',
    purpose: 'remote_investor',
    kind: 'choice',
    text: '지금 가진 집은 몇 채인가요?',
    options: [
      { value: '0', label: '0', copy: '집 0채' },
      { value: '1', label: '1', copy: '집 1채' },
      { value: '2', label: '2', copy: '집 2채' },
      { value: '3plus', label: '3채 이상', copy: '집 3채 이상' },
      { value: 'unknown', label: '모름', copy: '집 수 모름' },
    ],
  },
  { key: 'ri_live_plan', purpose: 'remote_investor', kind: 'choice', text: '직접 살 계획이 있나요?', options: plan('직접 살 계획') },
];

export const QUESTION_KEYS: readonly QuestionKey[] = PURPOSE_QUESTIONS.map((q) => q.key);

export const questionsOf = (p: Purpose): PurposeQuestion[] => (p === 'unset' ? [] : PURPOSE_QUESTIONS.filter((q) => q.purpose === p));
export const questionOf = (k: string): PurposeQuestion | undefined => PURPOSE_QUESTIONS.find((q) => q.key === k);

/** 지금 집 산 때(연·월). 이 기기에만 저장 — 바깥으로는 'entered'만 */
export interface YearMonth {
  year: number;
  month: number;
}
export type StoredAnswer = string | YearMonth;
/** 목적별 저장값(목적을 바꿨다 돌아와도 남는다) */
export type PurposeAnswers = Record<SetPurposeKey, Partial<Record<QuestionKey, StoredAnswer>>>;

export const emptyPurposeAnswers = (): PurposeAnswers => ({ first_home: {}, move_up: {}, remote_investor: {} });

/** 연도 고르기 범위(올해부터 30년 전까지, 2-2) */
export const BOUGHT_YEARS_BACK = 30;

/** 연·월이 고를 수 있는 범위 안인가(미래 연·월 불가) */
export function yearMonthOk(v: unknown, today: { year: number; month: number }): v is YearMonth {
  if (!v || typeof v !== 'object') return false;
  const { year, month } = v as Record<string, unknown>;
  if (typeof year !== 'number' || typeof month !== 'number' || !Number.isInteger(year) || !Number.isInteger(month)) return false;
  if (month < 1 || month > 12 || year < today.year - BOUGHT_YEARS_BACK || year > today.year) return false;
  return !(year === today.year && month > today.month);
}

/** 답 하나가 그 질문에 맞는가 */
export function answerOk(key: QuestionKey, v: unknown, today: { year: number; month: number }): v is StoredAnswer {
  const q = questionOf(key);
  if (!q) return false;
  if (q.kind === 'month') return v === 'unknown' || yearMonthOk(v, today);
  return typeof v === 'string' && q.options.some((o) => o.value === v);
}

/** 저장값 정리: 틀린 목적·질문 키·답 종류는 조용히 버린다(2-3 — 경고 띠 없음) */
export function cleanPurposeAnswers(raw: unknown, today: { year: number; month: number }): PurposeAnswers {
  const out = emptyPurposeAnswers();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const p of Object.keys(out) as SetPurposeKey[]) {
    const row = (raw as Record<string, unknown>)[p];
    if (!row || typeof row !== 'object' || Array.isArray(row)) continue;
    for (const [k, v] of Object.entries(row as Record<string, unknown>)) {
      const q = questionOf(k);
      if (!q || q.purpose !== p || !answerOk(q.key, v, today)) continue;
      out[p][q.key] = q.kind === 'month' && v !== 'unknown' ? { year: (v as YearMonth).year, month: (v as YearMonth).month } : (v as string);
    }
  }
  return out;
}

/** 조건·바깥에 쓰는 범주 답(연·월 → 'entered') */
export type AnswerFacts = Partial<Record<QuestionKey, string>>;

/** 저장값(한 목적) → 범주 답. 연·월은 'entered'(D195) */
export function answerFactsOf(row: Partial<Record<QuestionKey, StoredAnswer>> | null | undefined): AnswerFacts {
  const out: AnswerFacts = {};
  for (const [k, v] of Object.entries(row ?? {})) {
    if (v === undefined || v === null) continue;
    out[k as QuestionKey] = typeof v === 'string' ? v : 'entered';
  }
  return out;
}

/** 조건 칸(my_case_variants when)·MCP answers에 쓸 수 있는 값 */
export function factValuesOf(key: QuestionKey): readonly string[] {
  const q = questionOf(key);
  if (!q) return [];
  return q.kind === 'month' ? ['entered', 'unknown'] : q.options.map((o) => o.value);
}

/** variant 조건: 질문 키 → 값 하나 또는 그중 하나(모든 키가 맞아야 함) */
export type VariantWhen = Partial<Record<QuestionKey, string | readonly string[]>>;
export interface MyCaseVariant {
  when: VariantWhen;
  text: string;
}

const valuesOf = (v: string | readonly string[]): readonly string[] => (typeof v === 'string' ? [v] : v);

export function variantMatches(when: VariantWhen, facts: AnswerFacts): boolean {
  const entries = Object.entries(when) as [QuestionKey, string | readonly string[]][];
  return entries.length > 0 && entries.every(([k, v]) => facts[k] !== undefined && valuesOf(v).includes(facts[k]!));
}

/** 조건이 맞는 첫 번째 variant(3-1). 없으면 null */
export function pickVariant(variants: readonly MyCaseVariant[] | undefined, facts: AnswerFacts | undefined): MyCaseVariant | null {
  if (!variants?.length || !facts) return null;
  return variants.find((v) => variantMatches(v.when, facts)) ?? null;
}

/** 두 조건이 같은 답에서 함께 맞을 수 있는가(겹침 — 검사 스크립트) */
export function variantsOverlap(a: VariantWhen, b: VariantWhen): boolean {
  for (const k of Object.keys(a) as QuestionKey[]) {
    const bv = b[k];
    if (bv === undefined) continue;
    const av = valuesOf(a[k]!);
    if (!valuesOf(bv).some((x) => av.includes(x))) return false;
  }
  return true;
}

/** 답한 질문 수(그 목적) */
export const answeredCount = (row: Partial<Record<QuestionKey, StoredAnswer>> | null | undefined): number => Object.values(row ?? {}).filter((v) => v !== undefined && v !== null).length;

/** 복사 글 한 줄 조각들("집 1채", "직접 살 계획 없음", "지금 집 산 시점: 입력함") — 답한 것만, 질문 순서 */
export function answerCopyParts(facts: AnswerFacts): string[] {
  const out: string[] = [];
  for (const q of PURPOSE_QUESTIONS) {
    const v = facts[q.key];
    if (v === undefined) continue;
    if (q.kind === 'month') out.push(v === 'unknown' ? '지금 집 산 시점: 모름' : '지금 집 산 시점: 입력함');
    else {
      const o = q.options.find((x) => x.value === v);
      if (o) out.push(o.copy);
    }
  }
  return out;
}
