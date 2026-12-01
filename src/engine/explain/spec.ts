/**
 * A06 설명 문장 자료 형식(src/data/explain/explainSpec.json — `npm run build:explain`이 만든다)과 **정해 둔 계산 함수 목록**.
 * 문장 틀의 계산 자리는 이 목록(COMPUTE_FNS)에서만 고른다 — 숫자 가드가 같은 함수로 다시 계산해 문장의 값과 대조한다. 임의 코드 실행(eval) 없음.
 * 순수(파일·fetch·Date 없음).
 */

/** 계산 결과 단위 — won_man(만 원 → 가드가 원으로 바꿔 대조) · years(년 수) · m(미터) */
export type ComputeUnit = 'won_man' | 'years' | 'm';

/** 계산 자리 하나: 함수 이름 + 인자(사실 id · 'today' · 'budget.low' · 'budget.high' · 문장 틀 변수 {area} 등을 채운 id) */
export interface ComputeRef {
  fn: ComputeFnName;
  args: string[];
  unit: ComputeUnit;
}

export type ComputeFnName = 'yearsSince' | 'marginBelowLow' | 'overLow' | 'round10m';

const ymOf = (v: unknown): [number, number] | null => {
  if (typeof v !== 'string') return null;
  const m = /^(\d{4})-(\d{2})/.exec(v);
  return m ? [Number(m[1]), Number(m[2])] : null;
};

/**
 * 계산 함수 표(문장 틀 정의 `compute`가 이름으로 고름):
 *  - yearsSince(연월·날짜, 오늘): 만 년 수(오늘 연월 − 그 연월, 달이 덜 찼으면 1 뺌). 예: 2015-03 → 2026-12 = 11
 *  - marginBelowLow(구간 아래쪽 만 원, 가격 만 원): 아래쪽 − 가격(0 이상일 때만 — 음수면 null)
 *  - overLow(가격 만 원, 구간 아래쪽 만 원): 가격 − 아래쪽(0 이상일 때만)
 *  - round10m(m): 10m 단위 반올림
 */
export const COMPUTE_FNS: Record<ComputeFnName, (...args: unknown[]) => number | null> = {
  yearsSince: (from, today) => {
    const a = ymOf(from);
    const b = ymOf(today);
    if (!a || !b) return null;
    const months = (b[0] - a[0]) * 12 + (b[1] - a[1]);
    return months < 0 ? null : Math.floor(months / 12);
  },
  marginBelowLow: (low, price) => (typeof low === 'number' && typeof price === 'number' && low - price >= 0 ? low - price : null),
  overLow: (price, low) => (typeof low === 'number' && typeof price === 'number' && price - low >= 0 ? price - low : null),
  round10m: (m) => (typeof m === 'number' ? Math.round(m / 10) * 10 : null),
};

export const COMPUTE_FN_NAMES = Object.keys(COMPUTE_FNS) as ComputeFnName[];

/** 문장 틀 자리 채우기 형식 */
export type SlotFormat = 'krw_man' | 'int' | 'm' | 'band' | 'year' | 'text' | 'cond_label' | 'stage';
export const SLOT_FORMATS: readonly SlotFormat[] = ['krw_man', 'int', 'm', 'band', 'year', 'text', 'cond_label', 'stage'];

export interface SlotDef {
  /** 사실 id 틀({area}·{project}·{hub} 자리) */
  fact?: string;
  /** 사실 값 객체 안 칸(예: range80의 low) */
  key?: string;
  /** 문장 틀 변수(area·project·cond·count 등 — 고르는 함수가 채움) */
  var?: string;
  /** 계산 자리 이름(compute) */
  compute?: string;
  format: SlotFormat;
}

export type TemplateGroup = 'price' | 'strength' | 'weakness' | 'caution' | 'unknown';
export const TEMPLATE_GROUPS: readonly TemplateGroup[] = ['price', 'strength', 'weakness', 'caution', 'unknown'];

export interface TemplateDef {
  id: string;
  group: TemplateGroup;
  /** 언제 쓰는지 설명(조건 판단은 코드 표 src/engine/explain/templates.ts WHEN — 글을 실행하지 않음) */
  when: string;
  text: string;
  slots: Record<string, SlotDef>;
  compute?: Record<string, ComputeRef>;
  /** 근거 사실 id 틀({area}·{project}·{hub}·{cond_fact} 자리) */
  fact_ids: string[];
}

export interface ExplainSpec {
  version: 1;
  factIds: { id: string; unit: string; money: boolean | 'complex_public'; re: string }[];
  /** orderWords = 순위·추천·최상급 말(RANK_WORD) · walk = 걸어서 재는 말(WALK_WORD) */
  banned: { orderWords: string[]; walk: string[]; walkPatterns: string[] };
  templates: TemplateDef[];
}
