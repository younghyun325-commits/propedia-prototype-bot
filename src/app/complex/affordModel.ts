/**
 * A07-1 E 살 수 있나 계산 묶음(화면 밖). 평형대별 줄 = lib/complexAfford(computeListupMoney 구간 양 끝 × 가격 80% 범위 양 끝 → 지금 자금 모델 + fundsNeeded),
 * 대출 금액별 표 = 기존 fundingMix(lib/fundingMixModel computeFundingMix — 검토 가격 자리에 고른 평형대 가격, 돈 구간 아래쪽 끝 입력). 새 계산식 없음.
 */
import { useMemo } from 'react';
import { useRules } from '../../data/loadRules';
import { useRates } from '../../data/loadRates';
import { useCreditProducts, useMortgageProducts } from '../../data/loadProducts';
import type { MasterRow } from '../../data/complexMaster';
import { confirmedProfile, type IntakeFields } from '../../domain/intakeProfile';
import { priceBasis } from '../../engine/listup/priceBasis';
import { affordRow, type AffordRow } from '../../lib/complexAfford';
import { computeFunding, type FundingContext } from '../../lib/fundingModel';
import { computeFundingMix } from '../../lib/fundingMixModel';
import { edgeSections, type MaxPriceBand } from '../../lib/intakeMaxPrice';
import { computeListupMoney } from '../../lib/listupMoney';
import type { AnalysisSections } from '../../store/analysis';

const today = () => new Date().toISOString().slice(0, 10);

/** 규칙·금리·상품을 모두 받은 뒤 계산 맥락(lib/useListupMoney와 같은 자료·규칙 — 받는 동안 undefined, 규칙을 못 받으면 null) */
export function useFundingCtx(): (FundingContext & { products: NonNullable<FundingContext['products']> }) | null | undefined {
  const rules = useRules();
  const rates = useRates();
  const mortgage = useMortgageProducts();
  const credit = useCreditProducts();
  return useMemo(() => {
    if ([rules, rates, mortgage, credit].some((s) => s.status === 'loading')) return undefined;
    if (rules.status !== 'ready') return null;
    const products = [...(mortgage.status === 'ready' ? mortgage.data.products : []), ...(credit.status === 'ready' ? credit.data.products : [])];
    return { rules: rules.data.rules, asOf: today(), rates: rates.status === 'ready' ? rates.data : null, products };
  }, [rules, rates, mortgage, credit]);
}

export interface AffordModel {
  band: Extract<MaxPriceBand, { ok: true }>;
  rows: AffordRow[];
  mix: { loanMan: number; needMan: number; monthlyMan: number }[] | null;
}

/** 순수: 표 계산(테스트가 같은 입력으로 computeListupMoney·fundsNeeded를 직접 불러 대조) */
export function affordModel(
  fields: IntakeFields,
  sections: AnalysisSections,
  ctx: FundingContext & { products: NonNullable<FundingContext['products']> },
  row: MasterRow,
  bands: readonly string[],
  area: string | null,
  todayIso: string,
): AffordModel | null {
  const calc = computeListupMoney(fields, sections, ctx);
  if (!calc.band.ok) return null;
  const band = calc.band;
  const homes = confirmedProfile(fields).homes;
  const rows = bands.map((a) => affordRow(a, priceBasis(row, a, todayIso), band, homes, sections, ctx));
  const sel = rows.find((r) => r.area === area && r.kind !== 'unknown');
  let mix: AffordModel['mix'] = null;
  if (sel && sel.kind !== 'unknown') {
    const s0 = edgeSections(sections, band.low.input, homes);
    const s = { ...s0, mortgage: { ...s0.mortgage, priceMan: sel.basisMan }, funding: { ...s0.funding, mix: { ...(s0.funding.mix ?? {}), priceMan: sel.basisMan } } };
    const r = computeFundingMix(s, computeFunding(s, ctx), { rules: ctx.rules, asOf: ctx.asOf, rates: ctx.rates });
    if (r.status === 'ready') {
      const all = r.result.value.rows;
      const step = Math.max(1, Math.ceil(all.length / 6));
      mix = all.filter((x, i) => i === 0 || i === all.length - 1 || x.isAllAssets || i % step === 0).map((x) => ({ loanMan: x.loanTotal, needMan: x.equity, monthlyMan: x.monthlyPayment }));
    }
  }
  return { band, rows, mix };
}
