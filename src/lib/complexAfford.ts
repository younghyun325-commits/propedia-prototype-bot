/**
 * A07-1 E 단지 상세 "살 수 있나" 표(순수). **새 계산식이 없다** — 확인된 돈 구간(computeListupMoney의 band 양 끝 입력)을 그대로 두고
 * 매입가 자리만 이 평형대의 가격(추정 80% 범위 양 끝, 실거래면 중앙값)으로 바꿔 지금 자금 모델(computeFunding → fundingPlan)을 부르고,
 * 필요한 내 돈은 engine/funding `fundsNeeded`(매입가 + 취득비용 − 받을 보증금 − 대출)로 낸다.
 *  - 대출 '아니오'면 대출 0(엔진에 대출 없이).
 *  - 규칙(rules.yaml)이 모두 확인 전이라 결과는 늘 '확인 전 규칙으로 계산'. 규칙 숫자(LTV·DSR %·금리)는 돌려주지 않는다(화면에 쓰지 않음).
 * 개인 돈 값은 이 결과에만 있고 주소·로그·MCP로 나가지 않는다.
 */
import { computeFunding, type FundingContext } from './fundingModel';
import { edgeSections, type MaxPriceBand, type MaxPriceEdge } from './intakeMaxPrice';
import { acqCostRateFromRules, fundsNeeded } from '../engine/funding';
import { isPending } from '../engine/types';
import type { AnalysisSections } from '../store/analysis';
import type { IntakeHomes } from '../domain/intakeProfile';
import type { PriceBasis } from '../engine/listup/types';

export interface AffordPoint {
  /** 매입가(만 원) */
  priceMan: number;
  /** 대출 합계(주담대 + 신용, 만 원) */
  loanMan: number;
  /** 주담대 월 상환 추정(만 원, 대출 없음이면 0) */
  monthlyMan: number;
  /** 필요한 내 돈(만 원) — fundsNeeded */
  needMan: number;
  /** 그 끝에서 내 돈(현금 + 처분, 만 원) */
  ownMan: number;
}

export type AffordVerdict = { kind: 'fit' } | { kind: 'short'; gapMan: number } | { kind: 'mixed' };

export type AffordRow =
  | { area: string; kind: 'unknown' }
  | {
      area: string;
      kind: 'estimate' | 'trades';
      /** 가격 기준(추정 중앙값 또는 실거래 중앙값) */
      basisMan: number;
      /** 계산한 매입가 범위(추정이면 80% 하한~상한, 실거래면 중앙값 하나) */
      priceLow: number;
      priceHigh: number;
      loan: { low: number; high: number };
      need: { low: number; high: number };
      own: { low: number; high: number };
      /** fit = 위쪽 필요 금액도 아래쪽 내 돈 안 · short = 아래쪽 필요 금액도 위쪽 내 돈보다 큼(gap = 모자란 최소) · mixed = 구간에 따라 다름 */
      verdict: AffordVerdict;
      points: AffordPoint[];
    };

/** 한 끝(돈 구간 한쪽) × 한 매입가 */
export function affordPoint(base: AnalysisSections, edge: MaxPriceEdge, homes: IntakeHomes | undefined, priceMan: number, ctx: FundingContext): AffordPoint | null {
  const ownMan = edge.input.cashMan + edge.input.sellMan;
  const acq = acqCostRateFromRules(ctx.rules, ctx.asOf);
  let loanMan = 0;
  let monthlyMan = 0;
  if (edge.input.loan) {
    const s = edgeSections(base, edge.input, homes);
    // 매입가 자리만 이 평형대 가격으로(edgeSections가 지역·주택 수·현금·소득을 이미 채움)
    const m = computeFunding({ ...s, mortgage: { ...s.mortgage, priceMan } }, ctx);
    if (!m.plan || isPending(m.plan)) return null;
    // 대출 = 주담대 + 신용대출(totalMan은 자기자본까지 더한 '마련 가능 합계'라 쓰지 않는다 — A07 전체 검사에서 찾음)
    loanMan = m.plan.value.mortgageMan + m.plan.value.creditMan;
    monthlyMan = m.plan.value.mortgageMonthlyMan;
  }
  const needMan = fundsNeeded({ price: priceMan, acqCostRate: acq, depositReceived: 0, extraLoanMan: loanMan }).value.fundsNeeded;
  return { priceMan, loanMan, monthlyMan, needMan, ownMan };
}

/** 평형대 한 줄. 가격을 모르면 unknown(그 줄은 '가격 확인 불가 ?') */
export function affordRow(area: string, basis: PriceBasis | null, band: Extract<MaxPriceBand, { ok: true }>, homes: IntakeHomes | undefined, base: AnalysisSections, ctx: FundingContext): AffordRow {
  if (!basis || basis.kind === 'unknown') return { area, kind: 'unknown' };
  const prices = basis.kind === 'estimate' ? [basis.low80, basis.high80] : [basis.median];
  const points: AffordPoint[] = [];
  for (const edge of [band.low, band.high])
    for (const p of prices) {
      const pt = affordPoint(base, edge, homes, p, ctx);
      if (!pt) return { area, kind: 'unknown' };
      points.push(pt);
    }
  const min = (xs: number[]) => Math.min(...xs);
  const max = (xs: number[]) => Math.max(...xs);
  const need = { low: min(points.map((x) => x.needMan)), high: max(points.map((x) => x.needMan)) };
  const own = { low: band.low.input.cashMan + band.low.input.sellMan, high: band.high.input.cashMan + band.high.input.sellMan };
  // 같은 끝(돈 구간 한쪽)끼리 견준다: 아래쪽 끝의 가장 큰 필요 금액이 아래쪽 내 돈 안이면 '들어옴'
  const lowPts = points.slice(0, prices.length);
  const highPts = points.slice(prices.length);
  const fit = lowPts.every((x) => x.needMan <= x.ownMan) && highPts.every((x) => x.needMan <= x.ownMan);
  const shortAll = lowPts.every((x) => x.needMan > x.ownMan) && highPts.every((x) => x.needMan > x.ownMan);
  const verdict: AffordVerdict = fit
    ? { kind: 'fit' }
    : shortAll
      ? { kind: 'short', gapMan: min(points.map((x) => x.needMan - x.ownMan)) }
      : { kind: 'mixed' };
  return {
    area,
    kind: basis.kind,
    basisMan: basis.kind === 'estimate' ? basis.p50 : basis.median,
    priceLow: min(prices),
    priceHigh: max(prices),
    loan: { low: min(points.map((x) => x.loanMan)), high: max(points.map((x) => x.loanMan)) },
    need,
    own,
    verdict,
    points,
  };
}
