/**
 * P32 단지 조건 비교(신호등). 순수 함수. 점수·순위·추천이 아니라 "내가 고른 조건과 비교한 분류"이고,
 * 판정 기준은 범례·"왜 이 색이에요?"에 그대로 보인다(docs/plan/P32-fit-rules.md).
 *
 * 판정 순서(한 번만, P46부터 5색 — D113):
 *  1 빨강 — 가격 fail(실거주 아파트는 대출을 더해도) / '꼭' 선호 조건 fail / 고른 평형대 거래 기록이 단지에 없음(다른 평형대 거래는 있음) / 규제 영향 block
 *  2 회색 — 빨강 사유는 없는데 추정 시세가 없어 가격을 비교할 수 없음(어느 평형대도 거래 기록이 없는 단지 포함)
 *  3 노랑 — 가격 partial·unknown / '있으면 좋음' fail / 추정 C등급 / '꼭' 자료 없음 / 규제 영향 check / 예산(보유 자산) 미입력
 *  4 초록 — 그 밖(가격 pass(대출 0) + '꼭' 모두 충족 + A·B등급)
 *  5 파랑 — 초록과 같은데 가격이 대출을 더해야 pass(내 돈만으로는 fail·partial). 실거주 아파트·가격 기준 고정 안 함일 때만(D115)
 * 가격: 실거주 = 추정 범위(하한·상한) vs 가격 기준(P46: 내 돈 → 내 돈 + 대출 추정(engine/loanFit), 고정했으면 고정 값),
 *       전세·월세 = 추정 하한·상한 각각으로 계산한 필요한 내 돈(funding.fundsNeeded, 보증금은 행 중심값) vs 보유 자산(합계).
 *   상한 ≤ 기준 → pass, 하한 > 기준 → fail, 그 밖 partial(상한 = 기준 → pass, 하한 = 기준 → partial).
 * 평형대가 여럿이면 평형대마다 판정해 가장 좋은 결과(초록 > 노랑 > 회색 > 빨강)를 단지 색으로 쓴다(같은 순위면 고른 순서 앞쪽).
 */
import type { Calc, TraceRule } from './types';
import type { Grade } from '../data/estimates';
import type { AssetType } from './areaBand';
import { AREA_BAND_LABEL, OFFICETEL_BAND_LABEL } from './areaBand';
import { man } from './trace';
import { rowDeposit, type RegionsInput } from './regions';
import { fundsNeeded } from './funding';
import { judgeEduItem, type EducationData } from './education';
import type { ComplexEducation } from '../data/education';
import { eduItem, isEduKey, type EduKey } from '../config/education';
import { PREFERENCES } from '../config/preferences';
import { prefKey, type PrefValue } from './conditions/fields';
import type { ConditionProfile } from './conditions/types';
import type { MatchCountData } from './matchCount';
import { withJosa } from '../lib/josa';
import type { LoanFitMethod } from './loanFit';
import { isPrefJudgeId, judgePref, prefJudgeSource, prefJudgeText, type PrefJudgeData } from './preferenceJudge';
import { TYPE_LENS_SOURCE, isTypeLensId, judgeTypeLens, typeLensText, type LandPermitState, type TypeLensData, type TypeLensInput } from './typeLens';

export type FitStatus = 'green' | 'blue' | 'yellow' | 'red' | 'gray';
/** 범례·묶음·개수의 표시 순서(P46: 초록 · 파랑 · 노랑 · 빨강 · 회색) */
export const FIT_STATUSES: readonly FitStatus[] = ['green', 'blue', 'yellow', 'red', 'gray'];
/** 가장 좋은 결과 고르기(클수록 좋음) */
export const FIT_RANK: Record<FitStatus, number> = { green: 4, blue: 3, yellow: 2, gray: 1, red: 0 };
/** 화면 말 5가지(이 말만 쓴다). P46 D113: 초록 = 내 돈만으로(대출 0), 파랑 = 대출을 더하면 */
export const FIT_TEXT: Record<FitStatus, string> = {
  green: '내 돈으로 맞아요',
  blue: '대출을 더하면 맞아요',
  yellow: '확인이 필요해요',
  red: '조건 밖이에요',
  gray: '판단할 자료가 없어요',
};
export const FIT_ICON: Record<FitStatus, string> = { green: '✓', blue: '₩', yellow: '!', red: '✕', gray: '?' };
/** 색 이름(알림·칩 개수) */
export const FIT_COLOR_NAME: Record<FitStatus, string> = {
  green: '초록',
  blue: '파랑',
  yellow: '노랑',
  red: '빨강',
  gray: '회색',
};
/** 상태별 0으로 채운 개수(새 상태가 늘어도 한 곳) */
export const emptyFitCounts = (): Record<FitStatus, number> => ({ green: 0, blue: 0, yellow: 0, red: 0, gray: 0 });

/** P46 D114 대출 추정(파랑 계산). engine/loanFit 결과를 단지 판정에 넘기는 모양 */
export interface FitLoanInfo {
  method: LoanFitMethod;
  /** 내 돈(보유 자산 합계) */
  cashMan: number;
  loanMan: number;
  /** 내 돈 + 대출 */
  limitMan: number;
  overRule: boolean;
  ruleLoanMan: number | null;
  rules: TraceRule[];
}
export interface FitLoanState {
  /** 계산했으면 결과, 못 했으면 null(notReady에 까닭) */
  info: FitLoanInfo | null;
  /** 대출 규칙이 확인 전이라 계산하지 못했을 때 화면 문장 */
  notReady: string | null;
}
export const LOAN_NOT_READY_TEXT = '대출 규칙이 확인 전이라 대출을 더한 계산을 못 했어요';
/** "왜 이 색이에요?" 파랑 단지 고정 문구 */
export const LOAN_BANK_NOTE = '실제 대출 한도는 은행 심사로 정해져요.';

export type FitItemKey = 'price' | 'band' | 'regulation' | `pref.${string}` | 'grade' | 'budget';
export type FitVerdict = 'pass' | 'fail' | 'partial' | 'unknown';

export interface FitItem {
  key: FitItemKey;
  verdict: FitVerdict;
  severity: 'red' | 'yellow' | 'none';
  /** 화면에 그대로 쓰는 사실 문장(쉬운 말) */
  fact: string;
  /** 쓴 규칙(trace 연결) */
  ruleIds?: string[];
  /** 선호 조건 단계(꼭·있으면 좋음) */
  level?: 'must' | 'nice';
  /** P46 가격이 대출을 더해서 맞음(내 돈만으로는 아님) — 다른 사유가 없으면 파랑 */
  viaLoan?: true;
  /** P47 판정에 쓴 자료 출처 줄(역 가까움·신축·대단지) */
  source?: string;
}

export interface FitResult {
  status: FitStatus;
  /** P46 파랑 계산을 한 경우의 대출 추정(실거주 아파트·가격 기준 고정 안 함). 그 밖 null */
  loan?: FitLoanInfo | null;
  /** P46 대출 규칙이 확인 전이라 대출을 더하지 못한 까닭 */
  loanNote?: string | null;
  /** 판정에 쓴 평형대(여러 개면 가장 좋은 결과의 평형대) */
  band: string | null;
  items: FitItem[];
  priceBasis: 'maxPrice' | 'fundsNeeded' | null;
  priceLimitMan: number | null;
  /** 평형대가 여럿일 때 평형대별 결과(가장 좋은 것 포함). 하나면 빈 배열 */
  perBand: { band: string; status: FitStatus }[];
}

// ── 단지 하나 판정(입력은 미리 정리된 사실) ─────────────────────

export interface FitBandInput {
  band: string;
  /** 이 단지에 이 평형대 행(36개월 거래·추정 행)이 있는지 */
  exists: boolean;
  /** 이 단지에 어느 평형대든 거래 행이 하나라도 있는지(없으면 평형대가 없다고 단정하지 않고 회색). 기본 true */
  anyBand?: boolean;
  /** 추정 범위(중심이 없으면 null = 추정 없음) */
  estimate: { low: number; mid: number; high: number; grade: Grade | null } | null;
  /** 전세·월세: 추정 하한·상한으로 계산한 필요한 내 돈. 보증금 자료가 없으면 null */
  funds?: { low: number; high: number; depositMan: number; depositGe: boolean } | null;
}

export interface FitPrefInput {
  id: string;
  label: string;
  level: 'must' | 'nice';
  verdict: 'pass' | 'fail' | 'unknown';
  fact: string;
  /** P47 출처 줄 */
  source?: string;
}

export interface FitRegulationInput {
  severity: 'none' | 'check' | 'block';
  text: string;
  /** 확인 전이면 '확인 전' */
  badge: string | null;
  regId: string;
  /** P55 토지거래허가 상태(P30 landPermitStatus 그대로 — 유형 칩 '토지거래허가구역 밖'이 읽음, 판정 줄은 바꾸지 않음) */
  landPermit?: LandPermitState;
}

export interface ClassifyInput {
  complexId: string;
  assetType: AssetType;
  usage: 'live' | 'jeonse' | 'wolse';
  bands: readonly FitBandInput[];
  priceBasis: 'maxPrice' | 'fundsNeeded';
  /** 가격 기준(실거주: 최대 매입가·검토 가격, 전세·월세: 보유 자산). 모르면 null */
  priceLimitMan: number | null;
  /** 보유 자산(예산)을 넣었는지(0 이하는 안 넣음) */
  budgetKnown: boolean;
  /** 가격 기준을 만든 규칙(최대 매입가·취득비용) */
  limitRules: readonly TraceRule[];
  prefs: readonly FitPrefInput[];
  regulation: FitRegulationInput | null;
  /** 추정 기준월(근거 문장) */
  estimateAsOf: string | null;
  /**
   * P46 D113·D115 파랑 계산: 실거주 아파트이고 가격 기준을 고정하지 않았을 때만 넣는다(그때 priceLimitMan = 내 돈).
   * 없으면(전세·월세·오피스텔·가격 기준 고정) 지금 판정 그대로.
   */
  loan?: FitLoanState | null;
}

export const bandLabel = (band: string): string =>
  (AREA_BAND_LABEL as Record<string, string>)[band] ??
  (OFFICETEL_BAND_LABEL as Record<string, string>)[band] ??
  band;

const SEVERITY_OF: Record<FitVerdict, FitItem['severity']> = {
  pass: 'none',
  fail: 'red',
  partial: 'yellow',
  unknown: 'yellow',
};

export const NO_ESTIMATE_FACT = '추정 시세가 없어 가격을 비교하지 못했어요';
export const NO_BUDGET_FACT = '보유 자산을 아직 넣지 않았어요. 넣으면 가격도 비교해요';

function priceItem(x: ClassifyInput, b: FitBandInput): FitItem | null {
  const rules = x.limitRules.map((r) => r.rule_key);
  const base = { key: 'price' as const, ...(rules.length ? { ruleIds: rules } : {}) };
  if (!b.estimate)
    return { ...base, verdict: 'unknown', severity: 'yellow', fact: NO_ESTIMATE_FACT };
  const lim = x.priceLimitMan;
  const e = b.estimate;
  const range = `${man(e.low)}~${man(e.high)}`;
  if (lim === null)
    return {
      ...base,
      verdict: 'unknown',
      severity: 'yellow',
      fact: `가격 기준이 아직 없어 추정 범위 ${range}을 비교하지 않았어요`,
    };
  const judge = (l: number): FitVerdict => (e.high <= l ? 'pass' : e.low > l ? 'fail' : 'partial');
  if (x.priceBasis === 'maxPrice' && x.loan) {
    // P46 D113: (1) 대출 0 = 내 돈 → 초록 후보 (2) 대출 추정 포함 → 파랑 후보
    const v0 = judge(lim);
    if (v0 === 'pass')
      return { ...base, verdict: 'pass', severity: 'none', fact: `추정 범위 ${range}이 내 돈 ${man(lim)} 안에 있어요` };
    const info = x.loan.info;
    if (!info)
      return {
        ...base,
        verdict: 'partial',
        severity: 'yellow',
        fact: `추정 범위 ${range}이 내 돈 ${man(lim)}보다 높아요. ${x.loan.notReady ?? LOAN_NOT_READY_TEXT}`,
      };
    const loanRules = info.rules.map((r) => r.rule_key);
    const lb = { key: 'price' as const, ...(loanRules.length ? { ruleIds: loanRules } : {}) };
    const with_ = `내 돈 ${man(info.cashMan)} + 대출 추정 ${man(info.loanMan)} = ${man(info.limitMan)}`;
    const v1 = judge(info.limitMan);
    if (v1 === 'pass')
      return { ...lb, verdict: 'pass', severity: 'none', viaLoan: true, fact: `${with_} 안에 추정 범위 ${range}이 있어요` };
    return {
      ...lb,
      verdict: v1,
      severity: SEVERITY_OF[v1],
      fact:
        v1 === 'fail'
          ? `추정 범위 아래쪽 ${man(e.low)}도 ${with_}보다 높아요`
          : `추정 범위 위쪽이 ${with_}보다 높아요(추정 범위 ${range})`,
    };
  }
  if (x.priceBasis === 'maxPrice') {
    const v: FitVerdict = judge(lim);
    const fact =
      v === 'pass'
        ? `추정 범위 ${range}이 내 가격 기준 ${man(lim)} 안에 있어요`
        : v === 'fail'
          ? `추정 범위 아래쪽 ${man(e.low)}도 내 가격 기준 ${man(lim)}보다 높아요`
          : `추정 범위 위쪽이 내 가격 기준 ${man(lim)}보다 높아요(추정 범위 ${range})`;
    return { ...base, verdict: v, severity: SEVERITY_OF[v], fact };
  }
  const f = b.funds;
  if (!f)
    return {
      ...base,
      verdict: 'unknown',
      severity: 'yellow',
      fact: '받을 보증금 자료가 없어 필요한 내 돈을 계산하지 못했어요',
    };
  if (f.depositGe)
    return {
      ...base,
      verdict: 'partial',
      severity: 'yellow',
      fact: '받을 보증금이 추정 시세 이상이라 다시 확인이 필요해요',
    };
  const fr = `${man(f.low)}~${man(f.high)}`;
  const v: FitVerdict = f.high <= lim ? 'pass' : f.low > lim ? 'fail' : 'partial';
  const fact =
    v === 'pass'
      ? `추정 범위로 계산한 필요한 내 돈 ${fr}이 보유 자산 ${man(lim)} 안에 있어요`
      : v === 'fail'
        ? `필요한 내 돈이 가장 적게 잡아도 ${man(f.low)}으로 보유 자산 ${man(lim)}보다 많아요`
        : `필요한 내 돈 범위 위쪽이 보유 자산 ${man(lim)}보다 많아요(필요한 내 돈 ${fr})`;
  return { ...base, verdict: v, severity: SEVERITY_OF[v], fact };
}

function classifyBand(x: ClassifyInput, b: FitBandInput): Omit<FitResult, 'perBand'> {
  const items: FitItem[] = [];
  if (b.exists) {
    const p = priceItem(x, b);
    if (p) items.push(p);
  } else if (b.anyBand === false)
    items.push({ key: 'price', verdict: 'unknown', severity: 'yellow', fact: NO_ESTIMATE_FACT });
  if (!x.budgetKnown)
    items.push({ key: 'budget', verdict: 'unknown', severity: 'yellow', fact: NO_BUDGET_FACT });
  items.push(
    b.exists
      ? {
          key: 'band',
          verdict: 'pass',
          severity: 'none',
          fact: `이 단지에 ${bandLabel(b.band)} 거래 기록이 있어요`,
        }
      : b.anyBand === false
        ? {
            key: 'band',
            verdict: 'unknown',
            severity: 'none',
            fact: '최근 3년 이 단지 거래 기록이 없어 평형대를 확인하지 못했어요',
          }
        : {
            key: 'band',
            verdict: 'fail',
            severity: 'red',
            fact: `최근 3년 거래 기록에 ${withJosa(bandLabel(b.band), '이/가')} 없어요`,
          },
  );
  if (x.regulation) {
    const r = x.regulation;
    const v: FitVerdict =
      r.severity === 'block' ? 'fail' : r.severity === 'check' ? 'partial' : 'pass';
    items.push({
      key: 'regulation',
      verdict: v,
      severity: SEVERITY_OF[v],
      fact: r.badge ? `${r.text.replace(/\.$/, '')}(${r.badge})` : r.text,
      ruleIds: [`regulation:${r.regId}`],
    });
  }
  for (const level of ['must', 'nice'] as const)
    for (const p of x.prefs.filter((q) => q.level === level)) {
      const severity: FitItem['severity'] =
        level === 'must'
          ? p.verdict === 'fail'
            ? 'red'
            : p.verdict === 'unknown'
              ? 'yellow'
              : 'none'
          : p.verdict === 'fail'
            ? 'yellow'
            : 'none';
      items.push({ key: `pref.${p.id}`, verdict: p.verdict, severity, fact: p.fact, level, ...(p.source ? { source: p.source } : {}) });
    }
  if (b.exists && b.estimate) {
    const g = b.estimate.grade;
    const asOf = x.estimateAsOf ? ` · 기준일 ${x.estimateAsOf}` : '';
    items.push(
      g === 'A' || g === 'B'
        ? { key: 'grade', verdict: 'pass', severity: 'none', fact: `추정 ${g}등급${asOf}` }
        : g === 'C'
          ? {
              key: 'grade',
              verdict: 'partial',
              severity: 'yellow',
              fact: `추정 C등급이라 범위가 넓을 수 있어요${asOf}`,
            }
          : {
              key: 'grade',
              verdict: 'unknown',
              severity: 'yellow',
              fact: `추정 등급이 없어요${asOf}`,
            },
    );
  }

  const noEstimate = !b.exists || !b.estimate;
  // P46 D113 판정 순서: 빨강 → 회색 → 노랑 → 초록(대출 0으로 맞음) → 파랑(대출을 더해서만 맞음)
  const status: FitStatus = items.some((i) => i.severity === 'red')
    ? 'red'
    : noEstimate
      ? 'gray'
      : items.some((i) => i.severity === 'yellow')
        ? 'yellow'
        : items.some((i) => i.viaLoan)
          ? 'blue'
          : 'green';
  return {
    status,
    band: b.band,
    items,
    priceBasis: x.priceBasis,
    priceLimitMan: x.priceLimitMan,
    ...(x.loan ? { loan: x.loan.info, loanNote: x.loan.info ? null : (x.loan.notReady ?? LOAN_NOT_READY_TEXT) } : {}),
  };
}

export function classifyComplex(x: ClassifyInput): Calc<FitResult> {
  const results = x.bands.map((b) => classifyBand(x, b));
  let best = results[0] ?? null;
  for (const r of results) if (best && FIT_RANK[r.status] > FIT_RANK[best.status]) best = r;
  const value: FitResult = best
    ? {
        ...best,
        perBand:
          results.length > 1 ? results.map((r) => ({ band: r.band!, status: r.status })) : [],
      }
    : {
        status: 'gray',
        band: null,
        items: [],
        priceBasis: x.priceBasis,
        priceLimitMan: x.priceLimitMan,
        perBand: [],
      };
  return {
    value,
    trace: {
      formula:
        '빨강 사유(대출을 더해도 가격 아래쪽이 기준 밖·꼭 조건 못 채움·평형대 없음·규제) → 회색(추정 없음) → 노랑(걸침·C등급·자료 없음·있으면 좋음 못 채움·예산 없음) → 초록(내 돈으로) → 파랑(대출을 더하면)',
      rules: [...x.limitRules, ...(x.loan?.info?.rules ?? [])],
      assumptions: [
        {
          key: 'price_basis',
          label: '가격 기준',
          value:
            x.priceBasis === 'maxPrice'
              ? x.loan
                ? '내 돈(대출 0) → 내 돈 + 대출 추정(실거주)'
                : '최대 매입가(실거주)'
              : '필요한 내 돈 ≤ 보유 자산(합계)',
        },
        {
          key: 'price_limit',
          label: '기준 금액',
          value: x.priceLimitMan === null ? '없음' : man(x.priceLimitMan),
        },
        ...(x.loan?.info
          ? [
              {
                key: 'loan_fit',
                label: '대출 추정',
                value: `내 돈 ${man(x.loan.info.cashMan)} + 대출 추정 ${man(x.loan.info.loanMan)} = ${man(x.loan.info.limitMan)}`,
              },
            ]
          : []),
        {
          key: 'bands',
          label: '판정한 평형대',
          value: x.bands.map((b) => bandLabel(b.band)).join('·') || '없음',
        },
      ],
      warnings: [],
    },
  };
}

// ── 강남구 전체 판정(조건 프로필 + 자료) ─────────────────────

export interface FitData extends MatchCountData {
  /** 단지의 규제 영향(lib/fitModel이 regulationImpact로 만든다). 자료가 없으면 null */
  regulationOf?: ((complexId: string, assetType: AssetType) => FitRegulationInput | null) | null;
  /** 가격 기준 규칙(최대 매입가·취득비용) */
  limitRules?: readonly TraceRule[];
  /** 보유 자산(합계)을 넣었는지. 없으면 지역 입력의 보유 자산(equityMan > 0)으로 */
  budgetKnown?: boolean;
  estimateAsOf?: string | null;
  /** P46 D114 대출 추정(파랑). 없으면 파랑을 계산하지 않는다 */
  loanFit?: FitLoanState | null;
  /** P47 역 가까움·신축·준신축·대단지 판정 자료(고른 역 기준 포함). 없으면 그 항목은 "자료를 받지 못해" 판정 못함 */
  prefJudge?: PrefJudgeData | null;
  /** P55 유형 칩 판정 자료(정비사업 구역 안 단지 id·대표점 있는 단지 id). 없으면 '정비사업 진행 단지'는 판단 못 함 */
  typeLens?: TypeLensData | null;
}

const val =<T>(p: ConditionProfile, k: string): T | null =>
  (p.fields[k]?.value ?? null) as T | null;

export function selectedPrefs(
  p: ConditionProfile,
): { id: string; label: string; level: 'must' | 'nice' }[] {
  return PREFERENCES.flatMap((item) => {
    const v = val<PrefValue>(p, prefKey(item.id));
    return v && v.selected
      ? [
          {
            id: item.id,
            label: item.label,
            level: v.level === 'nice' ? ('nice' as const) : ('must' as const),
          },
        ]
      : [];
  });
}

const LEVEL_TEXT = { must: '꼭', nice: '있으면 좋음' } as const;
const m = (d: number) => `${Math.round(d).toLocaleString('ko-KR')}m`;

/** 교육 항목 사실 문장(직선거리, 판단 문구 없음) */
export function eduFact(
  key: EduKey,
  e: ComplexEducation | undefined,
  threshold: number,
  data: EducationData,
  verdict: string,
): string {
  if (!e) return '단지 위치가 없어 확인하지 못했어요';
  if (!data.available.has(key)) return '자료를 확보하기 전이라 확인하지 못했어요';
  const school = (s: { name: string; dist_m: number } | null | undefined, kind: string) =>
    s ? `${s.name}까지 직선거리 ${m(s.dist_m)}` : `1.5km 안에 ${withJosa(kind, '이/가')} 없어요`;
  const tail =
    verdict === 'pass' ? '' : ` (기준 ${key === 'academy' ? `${threshold}곳` : m(threshold)})`;
  switch (key) {
    case 'elementary':
      return (
        school(
          e.elem.zone_basis === 'school_zone' && e.elem.zone ? e.elem.zone : e.elem.nearest,
          '초등학교',
        ) + tail
      );
    case 'elementary_walk':
      return school(e.elem.nearest, '초등학교') + tail;
    case 'middle_walk':
      return school(e.middle.nearest, '중학교') + tail;
    case 'library':
      return school(e.library.nearest, '도서관') + tail;
    case 'academy': {
      const n = e.academies.basis === 'dong_count' ? data.dongAcademies?.get(e.bjd_code) : null;
      return e.academies.basis === 'dong_count'
        ? `법정동 학원 ${(n ?? 0).toLocaleString('ko-KR')}곳${tail}`
        : `1km 안 학원 ${e.academies.r1000.toLocaleString('ko-KR')}곳${tail}`;
    }
    case 'childcare':
      return '자료를 확보하기 전이라 확인하지 못했어요';
  }
}

function prefInputs(p: ConditionProfile, data: FitData, complexId: string, lens?: TypeLensInput): FitPrefInput[] {
  return selectedPrefs(p).map((s) => {
    const head = `${s.label}(${LEVEL_TEXT[s.level]})`;
    if (isTypeLensId(s.id)) {
      // P55 D185 유형 칩: P47 칩과 같은 규칙(꼭 fail → 빨강, 있으면 좋음 fail → 노랑, 판단 못 함 → 꼭이면 노랑)
      const r = lens ? judgeTypeLens(s.id, complexId, lens, data.typeLens) : 'unknown';
      return { ...s, verdict: r, fact: `${head}: ${typeLensText(s.id, r)}`, source: `출처: ${TYPE_LENS_SOURCE[s.id]}` };
    }
    if (isPrefJudgeId(s.id)) {
      // P47 D124: 교육 판정과 같은 규칙(꼭 fail → 빨강, 있으면 좋음 fail → 노랑, 자료 없음 → 꼭이면 노랑)
      const pj = data.prefJudge;
      if (!pj) return { ...s, verdict: 'unknown' as const, fact: `${head}: 자료를 받지 못해 확인하지 못했어요` };
      const j = judgePref(s.id, complexId, pj);
      const th = s.id === 'station_near' ? pj.station?.thresholdM : undefined;
      return {
        ...s,
        verdict: j.result,
        fact: `${head}: ${prefJudgeText(s.id, j, th)}`,
        source: prefJudgeSource(s.id, j, pj.station?.file ?? null),
      };
    }
    if (!isEduKey(s.id))
      return { ...s, verdict: 'unknown' as const, fact: `${head}: 이 조건은 아직 판정하지 않아요` };
    const ed = data.education;
    if (!ed)
      return {
        ...s,
        verdict: 'unknown' as const,
        fact: `${head}: 교육 자료를 받지 못해 확인하지 못했어요`,
      };
    const threshold = ed.thresholds[s.id] ?? eduItem(s.id).defaultThreshold;
    const e = ed.data.byId.get(complexId);
    const v = judgeEduItem(e, { key: s.id, threshold }, ed.data);
    return { ...s, verdict: v, fact: `${head}: ${eduFact(s.id, e, threshold, ed.data, v)}` };
  });
}

/** 프로필에서 고른 유형·평형대 */
export function fitBandsOf(p: ConditionProfile): { type: AssetType; bands: string[] }[] {
  const types = (val<AssetType[]>(p, 'listing.assetTypes') ?? ['apartment']).filter(
    (t) => t === 'apartment' || t === 'officetel',
  );
  return types.map((t) => ({
    type: t,
    bands:
      (t === 'apartment'
        ? val<string[]>(p, 'regions.band')
        : val<string[]>(p, 'regions.officetelBand')) ?? [],
  }));
}

/** P46 D115: 사람이 가격 기준(또는 검토 가격)을 고정했으면 그 값이 기준이고 파랑을 계산하지 않는다 */
export function priceBasisFixed(p: ConditionProfile): boolean {
  if (p.fields['price.limit']?.locked) return true;
  const ch = p.fields['funding.chosen'];
  return !!ch?.locked && typeof ch.value === 'number' && ch.value > 0;
}

/** 실거주 가격 기준: 고정한 가격 기준 → 고정한 검토 가격(S09) → 최대 매입가 */
function liveLimit(p: ConditionProfile, input: RegionsInput): number | null {
  if (p.fields['price.limit']?.locked) return input.maxPriceMan;
  const ch = p.fields['funding.chosen'];
  const cv = ch?.value;
  if (ch?.locked && typeof cv === 'number' && cv > 0) return cv;
  return input.maxPriceMan;
}

export interface FitAll {
  byId: Record<string, FitResult>;
  /** 단지 → 법정동·유형(개수 세기) */
  meta: Record<string, { bjd: string; assetType: AssetType; name: string }>;
}

const allCache = new WeakMap<FitData, Map<string, Calc<FitAll>>>();

/** 강남구 전체 단지 판정. 입력(프로필 판정 키·자료 묶음)이 같으면 다시 계산하지 않는다 */
export function classifyAll(profile: ConditionProfile, data: FitData): Calc<FitAll> {
  const use = (val<string>(profile, 'listing.use') ?? 'live') as ClassifyInput['usage'];
  const sets = fitBandsOf(profile);
  const prefs = selectedPrefs(profile);
  const chosen = profile.fields['funding.chosen'];
  const lf = data.loanFit ?? null;
  const key = JSON.stringify([
    use,
    sets,
    prefs,
    profile.fields['price.limit']?.locked ?? false,
    chosen?.locked ? chosen.value : null,
    // P46: 대출 설정(방법·금액·소득)이 바뀌면 다시 계산
    lf ? [lf.info?.method ?? null, lf.info?.limitMan ?? null, lf.info?.loanMan ?? null, lf.notReady] : null,
  ]);
  let mm = allCache.get(data);
  if (!mm) {
    mm = new Map();
    allCache.set(data, mm);
  }
  const hit = mm.get(key);
  if (hit) return hit;

  const byId: Record<string, FitResult> = {};
  const meta: FitAll['meta'] = {};
  const rules = new Map<string, TraceRule>();
  for (const { type, bands } of sets) {
    if (!bands.length) continue;
    const inputs = bands.map((b) => ({ band: b, input: data.inputFor(type, b) }));
    const first = inputs.find((i) => i.input)?.input;
    if (!first) continue;
    const rental = use === 'jeonse' || use === 'wolse';
    const priceBasis: ClassifyInput['priceBasis'] = rental ? 'fundsNeeded' : 'maxPrice';
    // P46 D115: 파랑은 실거주 아파트이고 가격 기준을 고정하지 않았을 때만. 그때 가격 기준 = 내 돈(대출 0)
    const blueMode = !rental && type === 'apartment' && !priceBasisFixed(profile);
    const limit = rental
      ? (first.equityMan ?? null)
      : type === 'apartment'
        ? blueMode
          ? (first.equityMan ?? null)
          : liveLimit(profile, first)
        : first.maxPriceMan;
    const limitRules = blueMode ? [] : [...(data.limitRules ?? [])];
    const budgetKnown = data.budgetKnown ?? (first.equityMan != null && first.equityMan > 0);
    const loan: FitLoanState | null = blueMode
      ? lf ?? { info: null, notReady: LOAN_NOT_READY_TEXT }
      : null;
    // 행 색인(단지|평형대)
    const idx = inputs.map(({ band, input }) => ({
      band,
      input,
      rows: new Map(
        (input?.estimates ?? []).filter((r) => r.area_band === band).map((r) => [r.complex_id, r]),
      ),
      rents: new Map(
        (input?.rents ?? []).filter((r) => r.area_band === band).map((r) => [r.complex_id, r]),
      ),
    }));
    let acqRulesNoted = false;
    const anyRow = new Set(first.estimates.map((r) => r.complex_id));
    for (const c of first.complexes) {
      const anyBand = anyRow.has(c.complex_id);
      const bandInputs: FitBandInput[] = idx.map(({ band, input, rows, rents }) => {
        const r = rows.get(c.complex_id);
        if (!r || !input) return { band, exists: false, estimate: null, anyBand };
        const mid = r.mid_man;
        const estimate =
          mid === null
            ? null
            : { low: r.low_man ?? mid, mid, high: r.high_man ?? mid, grade: r.grade };
        if (!rental || !estimate) return { band, exists: true, estimate };
        const d = rowDeposit(r, rents.get(c.complex_id), input);
        if (d.deposit === null) return { band, exists: true, estimate, funds: null };
        const f = (price: number) =>
          fundsNeeded({
            price,
            acqCostRate: input.acqCostRate ?? null,
            depositReceived: d.deposit!,
            extraLoanMan: 0,
          });
        const lo = f(estimate.low);
        if (!acqRulesNoted) {
          acqRulesNoted = true;
          for (const rr of lo.trace.rules) rules.set(rr.rule_key, rr);
        }
        return {
          band,
          exists: true,
          estimate,
          funds: {
            low: lo.value.fundsNeeded,
            high: f(estimate.high).value.fundsNeeded,
            depositMan: d.deposit,
            depositGe: d.deposit_ge,
          },
        };
      });
      const reg = data.regulationOf ? data.regulationOf(c.complex_id, type) : null;
      const res = classifyComplex({
        complexId: c.complex_id,
        assetType: type,
        usage: use,
        bands: bandInputs,
        priceBasis,
        priceLimitMan: limit,
        budgetKnown,
        limitRules,
        prefs: prefInputs(profile, data, c.complex_id, { assetType: type, landPermit: reg?.landPermit ?? null }),
        regulation: reg,
        estimateAsOf: data.estimateAsOf ?? null,
        loan,
      });
      byId[c.complex_id] = res.value;
      meta[c.complex_id] = { bjd: c.bjd_code, assetType: type, name: c.name };
    }
    for (const r of limitRules) rules.set(r.rule_key, r);
    for (const r of loan?.info?.rules ?? []) rules.set(r.rule_key, r);
  }
  const out: Calc<FitAll> = {
    value: { byId, meta },
    trace: {
      formula: '단지마다 고른 평형대별로 판정해 가장 좋은 결과(초록 > 파랑 > 노랑 > 회색 > 빨강)',
      rules: [...rules.values()],
      assumptions: [{ key: 'use', label: '활용 방식', value: use }],
      warnings: [],
    },
  };
  mm.set(key, out);
  return out;
}

/** S14처럼 평형대 하나(즐겨찾기한 평형대)로 판정할 때: 유형·평형대만 바꾼 프로필 */
export function profileWithBand(
  p: ConditionProfile,
  type: AssetType,
  band: string,
): ConditionProfile {
  const f = (k: string, value: unknown) => ({
    ...(p.fields[k] ?? {
      source: 'default' as const,
      locked: false,
      confirmed: false,
      updatedAt: '',
    }),
    value,
  });
  return {
    ...p,
    fields: {
      ...p.fields,
      'listing.assetTypes': f('listing.assetTypes', [type]),
      [type === 'apartment' ? 'regions.band' : 'regions.officetelBand']: f(
        type === 'apartment' ? 'regions.band' : 'regions.officetelBand',
        [band],
      ),
    },
  };
}

/** 상태별 개수(관심 동이 있으면 그 동만) */
export function countByStatus(
  all: FitAll,
  dongs?: readonly string[] | null,
): Record<FitStatus, number> {
  const set = dongs && dongs.length ? new Set(dongs) : null;
  const out = emptyFitCounts();
  for (const [id, r] of Object.entries(all.byId)) {
    if (set && !set.has(all.meta[id]?.bjd ?? '')) continue;
    out[r.status]++;
  }
  return out;
}

/** "조건 밖인 까닭: 가격, 토지거래허가" 같은 요약에 쓰는 항목 이름 */
export function fitItemName(i: FitItem): string {
  if (i.key === 'price') return '가격';
  if (i.key === 'band') return '평형대';
  if (i.key === 'regulation') return '토지거래허가';
  if (i.key === 'grade') return '추정 등급';
  if (i.key === 'budget') return '예산';
  const id = i.key.slice('pref.'.length);
  return PREFERENCES.find((x) => x.id === id)?.label ?? id;
}
