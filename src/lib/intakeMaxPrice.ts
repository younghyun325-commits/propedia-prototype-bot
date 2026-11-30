/**
 * A02 C 최대 매입가 구간(`deriveMaxPriceBand`). 새 계산 공식이 없다 — 지금 자금 모델(lib/fundingModel computeFunding → engine/maxPrice maxAffordablePrice)을
 * 현금·소득(·처분 금액) 구간의 **양 끝**으로 두 번 부른다. 결과 숫자는 엔진 그대로(반올림·한도 단계 모두 엔진).
 *  - 아래쪽 끝 = (현금 하한, 처분 하한, 소득 하한), 위쪽 끝 = (현금 상한, 처분 상한, 소득 상한). 상한 없는 구간은 하한 + 5억(data-src/profile-bands.yaml open_top_width).
 *  - 대출 '아니오'면 현금(+ 처분)만 — 엔진에 대출 없이 넣는다(빌리는 돈 0).
 *  - 그 밖의 입력(기존 대출·금리·만기·상품·금융권)은 지금 저장된 섹션 값 그대로(base). 지역은 강남구라 규제지역(regulated), 지금 집은 질문 4로.
 *  - 규칙(rules.yaml) verified true가 0개라 결과는 늘 '확인 전'(unverified).
 */
import { computeFunding, type FundingContext } from './fundingModel';
import { isPending, type Homes, type Trace } from '../engine/types';
import type { AnalysisSections } from '../store/analysis';
import { bandById, bandEdgesMan, type IntakeHomes, type IntakeValues } from '../domain/intakeProfile';

/** 질문 4(지금 집) → 엔진 주택 수. 팔 예정이면 처분 조건(무주택과 같은 규칙), 계속 가지면 1주택 이상 */
export const ENGINE_HOMES: Record<IntakeHomes, Homes> = { none: 'none_or_disposal', one_sell: 'none_or_disposal', one_keep: 'keep_one_or_more', two_plus: 'keep_one_or_more' };

export interface MaxPriceEdge {
  /** 최대 매입가(만 원) */
  priceMan: number;
  /** 넣은 값(만 원) */
  input: { cashMan: number; sellMan: number; incomeMan: number | null; loan: boolean };
  /** 엔진 근거(대출 없음이면 null) */
  trace: Trace | null;
  /** 한도를 정한 단계(ltv·dsr·price_band 등, 엔진 binding) */
  binding: string | null;
}

export type MaxPriceBand =
  | { ok: true; low: MaxPriceEdge; high: MaxPriceEdge; ruleKeys: string[]; unverified: true }
  | { ok: false; reason: 'no_cash' | 'no_income' | 'rule_not_ready'; message: string };

type Inputs = Partial<Pick<IntakeValues, 'cash_band' | 'loan' | 'income_band' | 'homes' | 'sell_band'>>;

/** 한쪽 끝 섹션(계산이 쓰는 칸만 바꿈 — 시세 자리는 maxPrice가 쓰지 않는 자리 채움 값) */
export function edgeSections(base: AnalysisSections, e: MaxPriceEdge['input'], homes: IntakeHomes | undefined): AnalysisSections {
  return {
    ...base,
    funding: {
      ...base.funding,
      cashMan: e.cashMan,
      disposableAssetsMan: e.sellMan || null,
      totalAssetsMan: null,
      loanChoice: e.loan ? 'use' : 'none',
    },
    loanCommon: { ...base.loanCommon, annualIncomeMan: e.incomeMan },
    mortgage: {
      ...base.mortgage,
      priceMan: base.mortgage.priceMan ?? 1,
      region: 'regulated',
      homes: homes ? ENGINE_HOMES[homes] : (base.mortgage.homes ?? 'none_or_disposal'),
    },
  };
}

function edge(base: AnalysisSections, input: MaxPriceEdge['input'], homes: IntakeHomes | undefined, ctx: FundingContext): MaxPriceEdge | { pending: string } {
  if (!input.loan) return { priceMan: input.cashMan + input.sellMan, input, trace: null, binding: null };
  const m = computeFunding(edgeSections(base, input, homes), ctx);
  if (!m.maxPrice) return { pending: m.planMissing.join(', ') || 'max_price' };
  if (isPending(m.maxPrice)) return { pending: m.maxPrice.message };
  const v = m.maxPrice.value.withSelectedLoans;
  return { priceMan: v.value.priceMan, input, trace: v.trace, binding: v.value.binding ?? null };
}

export function deriveMaxPriceBand(intake: Inputs, base: AnalysisSections, ctx: FundingContext): MaxPriceBand {
  const cash = intake.cash_band ? bandById('cash', intake.cash_band) : null;
  if (!cash) return { ok: false, reason: 'no_cash', message: '현금 구간을 넣으면 계산해요.' };
  const loan = intake.loan === true;
  const income = intake.income_band ? bandById('income', intake.income_band) : null;
  if (loan && !income) return { ok: false, reason: 'no_income', message: '대출을 쓰려면 세전 연소득 구간이 필요해요.' };
  const sell = intake.homes === 'one_sell' && intake.sell_band ? bandById('sell', intake.sell_band) : null;
  const [cLo, cHi] = bandEdgesMan(cash);
  const [sLo, sHi] = sell ? bandEdgesMan(sell) : [0, 0];
  const [iLo, iHi] = income ? bandEdgesMan(income) : [null, null];
  const lo = edge(base, { cashMan: cLo, sellMan: sLo, incomeMan: loan ? iLo : null, loan }, intake.homes, ctx);
  const hi = edge(base, { cashMan: cHi, sellMan: sHi, incomeMan: loan ? iHi : null, loan }, intake.homes, ctx);
  if ('pending' in lo || 'pending' in hi) return { ok: false, reason: 'rule_not_ready', message: ('pending' in lo ? lo.pending : (hi as { pending: string }).pending) || '규칙이 준비되지 않았어요.' };
  const ruleKeys = [...new Set([...(lo.trace?.rules ?? []), ...(hi.trace?.rules ?? [])].map((r) => r.rule_key))].sort();
  return { ok: true, low: lo, high: hi, ruleKeys, unverified: true };
}
