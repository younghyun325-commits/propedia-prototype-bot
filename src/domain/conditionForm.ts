/**
 * P40 C-1 조건 항목 한 파일(D54). 항목마다 이름·묶음·단위·선택지·질문 문장·묻는 순서를 여기서만 정한다.
 * 첫 방문·빈 칸 팝업(components/conditions/QuestionPopup), 조건 칩(lib/conditionChips), 내 조건 패널(ConditionPanel),
 * 프로필 필드 정의(engine/conditions/fields FIELD_DEFS.label)와 원격 MCP·'내 AI로 채우기'(P41, toFormSchema)가 모두 이 파일을 읽는다.
 *
 * - 키는 지금 프로필 키 그대로(engine/conditions/fields FIELD_KEYS와 같은 집합 — tests/p40-condition-form).
 * - label·valueLabels는 화면 어디서나 이것만 쓴다. 쉬운 말 규칙(1-2)·금지어 검사 대상.
 * - neededForFit: 비면 신호등이 노랑·회색이 되는 항목(docs/plan/P40-condition-survey.md 5절에서 실제 자료로 잰 결과).
 * - ask: 팝업에서 물을 수 있는 항목만. 숫자 항목은 이미 있는 구간(lib/quickStart ASSET_RANGES)으로만 묻고, 알맞은 구간이 없으면 ask를 두지 않는다
 *   (패널에서만 입력 — 새 규칙 숫자를 만들지 않음). 질문 40자·선택지 12자·5개 이하, '잘 모르겠어요'는 늘 있다.
 * 이 파일은 엔진·zod를 import하지 않는다(엔진의 fields.ts가 이 파일을 읽는다).
 */
import { AREA_BANDS, AREA_BAND_LABEL, OFFICETEL_BANDS, OFFICETEL_BAND_LABEL } from '../engine/areaBand';
import { PREFERENCES } from '../config/preferences';
import { SCORE_BAND_OPTIONS } from '../config/options';
import { USE_MODE_LABEL } from '../lib/depositNotes';
import { ASSET_RANGES, assetRangeLabel } from '../lib/quickStart';
import { withJosa } from '../lib/josa';

export type ConditionKey = string;
export type ConditionGroup = 'use' | 'home' | 'place' | 'money' | 'loan';
export type ConditionKind = 'choice' | 'multi' | 'number' | 'range';

export interface AskOption {
  value: string;
  label: string;
}
export interface ConditionAsk {
  /** 작을수록 먼저 */
  order: number;
  /** 40자 이하 */
  question: string;
  /** 5개 이하, 각 12자 이하 */
  options: AskOption[];
  /** '잘 모르겠어요'를 둘지. P46 D111: 보유 자산(예산) 문항만 false — 건너뛸 수 없다 */
  allowUnknown: boolean;
  /** P46 D111 구간 말고 직접 입력 칸도 둔다(보유 자산) */
  allowManual?: true;
  /**
   * P41 A-1(D62): 기본값(default)이어도 첫 방문 자동 팝업에서는 빈 칸처럼 묻는다. 결과를 가장 크게 바꾸는데
   * 사용자가 고른 적 없는 기본값으로 판정되는 항목에만(지금은 활용 방식 하나). 수동·붙여넣기 뒤 팝업에서는 묻지 않는다.
   */
  askWhenDefault?: true;
}

export interface ConditionDef {
  key: ConditionKey;
  group: ConditionGroup;
  label: string;
  /** 선택지 값 → 화면 이름 */
  valueLabels?: Record<string, string>;
  unit?: '만원';
  kind: ConditionKind;
  neededForFit: boolean;
  ask?: ConditionAsk;
  /** AI가 채울 수 있는 항목(돈·대출은 false — AI·링크로 받지 않는다, P31) */
  aiFill: boolean;
  /** P42 MCP용 설명(한 문장, 쉬운 말) */
  llmHint: string;
}

/** 묶음(6개 이하): 순서 = 패널 왼쪽 목록 순서 */
export const CONDITION_GROUPS: readonly { id: ConditionGroup; label: string }[] = [
  { id: 'use', label: '활용' },
  { id: 'home', label: '집' },
  { id: 'place', label: '입지·교육' },
  { id: 'money', label: '자산' },
  { id: 'loan', label: '대출 정보' },
];

/** 빈 칸·해당 없음·모름(화면 어디서나 같은 말) */
export const EMPTY_TEXT = '비어 있어요';
export const NOT_APPLICABLE_TEXT = '해당 없음';
export const UNKNOWN_OPTION_LABEL = '잘 모르겠어요';
/** 선호 조건 여러 개를 하나로 보이는 칩 이름 */
export const PREF_CHIP_LABEL = '선호 조건';

/** 입주·매입 시기(참고). 계산에는 쓰지 않는다 */
export const MOVE_IN_OPTIONS = [
  { value: 'within_3m', label: '3개월 안' },
  { value: 'within_6m', label: '6개월 안' },
  { value: 'within_1y', label: '1년 안' },
  { value: 'after_1y', label: '1년 뒤' },
] as const;
export type MoveIn = (typeof MOVE_IN_OPTIONS)[number]['value'];

export const PREF_LEVEL_LABEL = { must: '꼭', nice: '있으면 좋음', off: '고르지 않음' } as const;

/** 대출 질문 '대출도 볼래요'(P40~P45). P46 D112부터 묻지 않는다 — 옛 답 값을 읽는 곳만 남음 */
export const LOAN_LATER = 'later';

/** P46 D111 예산 이름: 화면 이름 "집 사는 데 쓸 수 있는 돈", 처음 나오는 곳에 "(보유 자산 합계)"를 한 번 */
export const BUDGET_NAME = '집 사는 데 쓸 수 있는 돈';
export const BUDGET_NAME_FIRST = `${BUDGET_NAME}(보유 자산 합계)`;
export const BUDGET_QUESTION = `${BUDGET_NAME_FIRST}은 얼마쯤인가요?`;
export const BUDGET_KEY = 'funding.totalAssetsMan';

const opts = (rec: Record<string, string>, order?: readonly string[]): AskOption[] =>
  (order ?? Object.keys(rec)).map((value) => ({ value, label: rec[value]! }));

const ASSET_OPTIONS: AskOption[] = ASSET_RANGES.map((r) => ({ value: r.id, label: assetRangeLabel(r) }));

export const CONDITION_DEFS: readonly ConditionDef[] = [
  {
    key: 'listing.use',
    group: 'use',
    label: '활용 방식',
    valueLabels: { ...USE_MODE_LABEL },
    kind: 'choice',
    neededForFit: false,
    ask: {
      order: 10,
      question: '이 집을 어떻게 쓸 건가요?',
      options: [
        { value: 'live', label: '직접 살 거예요' },
        { value: 'jeonse', label: '전세를 줄 거예요' },
        { value: 'wolse', label: '월세를 줄 거예요' },
      ],
      allowUnknown: true,
      askWhenDefault: true,
    },
    aiFill: true,
    llmHint: '사서 직접 살지, 전세나 월세를 줄지예요.',
  },
  {
    key: 'conditions.moveIn',
    group: 'use',
    label: '입주 시기',
    valueLabels: Object.fromEntries(MOVE_IN_OPTIONS.map((o) => [o.value, o.label])),
    kind: 'choice',
    neededForFit: false,
    aiFill: true,
    llmHint: '언제쯤 들어가 살거나 사고 싶은지예요. 계산에는 쓰지 않아요.',
  },
  {
    key: 'listing.assetTypes',
    group: 'home',
    label: '집 종류',
    valueLabels: { apartment: '아파트', officetel: '오피스텔' },
    kind: 'multi',
    neededForFit: false,
    ask: {
      order: 20,
      question: '어떤 집을 찾나요?',
      options: [
        { value: 'apartment', label: '아파트' },
        { value: 'officetel', label: '오피스텔' },
      ],
      allowUnknown: true,
    },
    aiFill: true,
    llmHint: '아파트와 오피스텔 중 하나 이상이에요.',
  },
  {
    key: 'regions.band',
    group: 'home',
    label: '평형대',
    valueLabels: { ...AREA_BAND_LABEL },
    kind: 'multi',
    neededForFit: false,
    ask: { order: 30, question: '아파트는 몇 평대를 찾나요?', options: opts(AREA_BAND_LABEL, AREA_BANDS), allowUnknown: true },
    aiFill: true,
    llmHint: '아파트 전용면적으로 나눈 평형대예요. 여러 개를 고를 수 있어요.',
  },
  {
    key: 'regions.officetelBand',
    group: 'home',
    label: '오피스텔 면적',
    valueLabels: { ...OFFICETEL_BAND_LABEL },
    kind: 'multi',
    neededForFit: false,
    ask: { order: 31, question: '오피스텔은 어느 면적을 찾나요?', options: opts(OFFICETEL_BAND_LABEL, OFFICETEL_BANDS), allowUnknown: true },
    aiFill: true,
    llmHint: '오피스텔 전용면적 구간이에요. 여러 개를 고를 수 있어요.',
  },
  {
    key: 'conditions.dongs',
    group: 'home',
    label: '관심 동',
    kind: 'multi',
    neededForFit: false,
    aiFill: true,
    llmHint: '강남구 안에서 보고 싶은 법정동이에요. 비우면 강남구 전체예요.',
  },
  ...PREFERENCES.map(
    (p): ConditionDef => ({
      key: `pref.${p.id}`,
      group: p.category === 'complex' || p.category === 'type' ? 'home' : 'place',
      label: p.label,
      valueLabels: { ...PREF_LEVEL_LABEL },
      kind: 'choice',
      neededForFit: false,
      aiFill: true,
      llmHint: `${withJosa(`'${p.label}'`, '을/를')} 꼭 원하는지, 있으면 좋은지, 고르지 않는지예요.`,
    }),
  ),
  {
    key: 'funding.totalAssetsMan',
    group: 'money',
    label: '보유 자산(합계)',
    unit: '만원',
    kind: 'number',
    neededForFit: true,
    // P46 D111: 어떤 길로 들어와도 맨 먼저 묻고 건너뛸 수 없다(구간 5개 + 직접 입력). 화면 이름 "집 사는 데 쓸 수 있는 돈"
    ask: { order: 5, question: BUDGET_QUESTION, options: ASSET_OPTIONS, allowUnknown: false, allowManual: true },
    aiFill: false,
    llmHint: '현금·예금, 팔 자산, 돌려받을 보증금을 더한 금액이에요.',
  },
  {
    key: 'funding.cashMan',
    group: 'money',
    label: '보유 현금·예금',
    unit: '만원',
    kind: 'number',
    neededForFit: false,
    aiFill: false,
    llmHint: '지금 가진 현금과 예금이에요.',
  },
  {
    key: 'funding.disposableAssetsMan',
    group: 'money',
    label: '처분할 자산',
    unit: '만원',
    kind: 'number',
    neededForFit: false,
    aiFill: false,
    llmHint: '집을 사려고 팔 주식·채권 같은 자산이에요.',
  },
  {
    key: 'funding.returningDepositMan',
    group: 'money',
    label: '돌려받을 보증금',
    unit: '만원',
    kind: 'number',
    neededForFit: false,
    aiFill: false,
    llmHint: '기존 집을 팔거나 보증금을 돌려받아 쓸 금액이에요.',
  },
  {
    key: 'price.limit',
    group: 'money',
    label: '가격 기준',
    unit: '만원',
    kind: 'number',
    neededForFit: false,
    aiFill: false,
    llmHint: '단지 가격과 비교하는 금액이에요. 보통은 다른 답으로 정해져요.',
  },
  {
    key: 'funding.chosen',
    group: 'money',
    label: '검토 가격',
    unit: '만원',
    kind: 'number',
    neededForFit: false,
    aiFill: false,
    llmHint: '자금 구성 도우미에서 고른 가격이에요.',
  },
  {
    // P46 D112: 묻지 않는다(대출은 늘 계산해 파랑으로 보임). 옛 저장값은 지우지 않고 읽기만(설정의 계산 화면이 씀)
    key: 'funding.loanChoice',
    group: 'loan',
    label: '대출',
    valueLabels: { use: '대출도 봄', none: '대출 없이 봄' },
    kind: 'choice',
    neededForFit: false,
    aiFill: false,
    llmHint: '대출을 함께 볼지예요.',
  },
  {
    key: 'funding.loanTypes',
    group: 'loan',
    label: '대출 종류',
    valueLabels: { mortgage: '주택담보대출', credit: '신용대출', unknown: '아직 모름' },
    kind: 'multi',
    neededForFit: false,
    aiFill: false,
    llmHint: '함께 볼 대출의 종류예요.',
  },
  {
    key: 'loanCommon.annualIncomeMan',
    group: 'loan',
    label: '연소득',
    unit: '만원',
    kind: 'number',
    // P46 D114: 비어 있어도 판정한다(집값 기준 대출 추정). 넣으면 DSR까지 — 색 기준 패널·내 조건 패널에서만 받는다(팝업에서 묻지 않음)
    neededForFit: false,
    aiFill: false,
    llmHint: '세금을 떼기 전 1년 소득이에요.',
  },
  {
    key: 'loanCommon.existingMortgageMan',
    group: 'loan',
    label: '기존 주택담보대출',
    unit: '만원',
    kind: 'number',
    neededForFit: false,
    aiFill: false,
    llmHint: '지금 갚고 있는 주택담보대출 잔액이에요.',
  },
  {
    key: 'loanCommon.existingCreditLimitMan',
    group: 'loan',
    label: '기존 신용대출 한도',
    unit: '만원',
    kind: 'number',
    neededForFit: false,
    aiFill: false,
    llmHint: '지금 있는 신용대출과 마이너스통장 한도의 합이에요.',
  },
  {
    key: 'loanCommon.existingOtherMan',
    group: 'loan',
    label: '기타 대출',
    unit: '만원',
    kind: 'number',
    neededForFit: false,
    aiFill: false,
    llmHint: '카드론·할부·학자금 같은 다른 대출 잔액이에요.',
  },
  {
    key: 'loanCommon.creditScoreBand',
    group: 'loan',
    label: '신용점수 구간',
    valueLabels: Object.fromEntries(SCORE_BAND_OPTIONS.map((o) => [o.value, o.label])),
    kind: 'choice',
    neededForFit: false,
    aiFill: false,
    llmHint: '신용점수가 들어가는 구간이에요.',
  },
];

const BY_KEY = new Map(CONDITION_DEFS.map((d) => [d.key, d]));
export function conditionDef(key: ConditionKey): ConditionDef | undefined {
  return BY_KEY.get(key);
}
/** 항목 이름(모든 화면이 이것만 쓴다). 없는 키는 키 그대로 */
export function conditionLabel(key: ConditionKey): string {
  return BY_KEY.get(key)?.label ?? key;
}
export function groupLabel(id: ConditionGroup): string {
  return CONDITION_GROUPS.find((g) => g.id === id)?.label ?? id;
}
export function defsOfGroup(id: ConditionGroup): ConditionDef[] {
  return CONDITION_DEFS.filter((d) => d.group === id);
}

/**
 * 팝업 답 → 바꿀 값. 숫자 항목은 구간의 아래쪽 값(P31 질문 3개와 같은 규칙), 대출 '대출도 볼래요'는 먼저 대출 없이(loanWanted).
 * '잘 모르겠어요'는 이 함수를 부르지 않는다(값을 넣지 않음).
 */
export function askAnswerValue(key: ConditionKey, picked: readonly string[]): { value: unknown; loanWanted?: boolean } | null {
  const d = BY_KEY.get(key);
  if (!d?.ask || !picked.length) return null;
  const ok = picked.filter((v) => d.ask!.options.some((o) => o.value === v));
  if (!ok.length) return null;
  if (key === 'funding.totalAssetsMan') {
    const r = ASSET_RANGES.find((x) => x.id === ok[0]);
    return r ? { value: r.lowMan } : null;
  }
  if (d.kind === 'multi') {
    const order = d.ask.options.map((o) => o.value);
    return { value: order.filter((v) => ok.includes(v)) };
  }
  return { value: ok[0] };
}

// ── MCP용 양식 설명(P41: 원격 MCP get_condition_form·'내 AI로 채우기' 안내문이 쓴다 — 사용자의 지금 값은 넣지 않음) ──────────

export interface FormSchemaField {
  key: string;
  label: string;
  group: ConditionGroup;
  kind: ConditionKind;
  unit?: string;
  options?: AskOption[];
  hint: string;
}
export interface FormSchema {
  version: 1;
  groups: { id: ConditionGroup; label: string }[];
  fields: FormSchemaField[];
}

/** AI가 채울 수 있는 항목만(돈·대출은 빼고). 선택지는 valueLabels 그대로 */
export function toFormSchema(): FormSchema {
  const fields = CONDITION_DEFS.filter((d) => d.aiFill).map((d): FormSchemaField => {
    const f: FormSchemaField = { key: d.key, label: d.label, group: d.group, kind: d.kind, hint: d.llmHint };
    if (d.unit) f.unit = d.unit;
    if (d.valueLabels) f.options = Object.entries(d.valueLabels).map(([value, label]) => ({ value, label }));
    return f;
  });
  const used = new Set(fields.map((f) => f.group));
  return { version: 1, groups: CONDITION_GROUPS.filter((g) => used.has(g.id)).map((g) => ({ ...g })), fields };
}
