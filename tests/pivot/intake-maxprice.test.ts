/**
 * A02-1 C 최대 매입가 구간: 프리셋 N1~N4에서 양 끝 = 같은 값으로 엔진 maxAffordablePrice를 직접 부른 결과, N2 아래쪽 끝 = 기존 시나리오 1 최대 매입가.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { INTAKE_PRESETS, PRESETS } from '../../src/dev/presets';
import { deriveMaxPriceBand, edgeSections } from '../../src/lib/intakeMaxPrice';
import { computeFunding, type FundingContext } from '../../src/lib/fundingModel';
import { maxAffordablePrice } from '../../src/engine/maxPrice';
import { isPending } from '../../src/engine/types';
import type { Rule, RatesFile, Product } from '../../src/data/types';
import type { IntakeValues } from '../../src/domain/intakeProfile';

const DATA = path.resolve(__dirname, '..', '..', 'public', 'data');
const read = <T>(...p: string[]) => JSON.parse(fs.readFileSync(path.join(DATA, ...p), 'utf8')) as T;
const ctx: FundingContext = {
  rules: read<{ rules: Rule[] }>('rules.json').rules,
  asOf: '2026-11-30',
  rates: read<RatesFile>('rates.json'),
  products: [...read<{ products: Product[] }>('products', 'mortgage.json').products, ...read<{ products: Product[] }>('products', 'credit.json').products],
};

const valuesOf = (id: string) => {
  const p = INTAKE_PRESETS.find((x) => x.id === id)!;
  const prof = p.profile();
  const v = Object.fromEntries(Object.entries(prof.fields).map(([k, f]) => [k, f!.value])) as Partial<IntakeValues>;
  return { v, sections: p.sections() };
};

describe('A02 C deriveMaxPriceBand', () => {
  for (const id of ['N1', 'N2', 'N3', 'N4'])
    it(`${id}: 양 끝 = 같은 입력으로 엔진을 직접 부른 값`, () => {
      const { v, sections } = valuesOf(id);
      const band = deriveMaxPriceBand(v, sections, ctx);
      expect(band.ok).toBe(true);
      if (!band.ok) return;
      expect(band.low.priceMan).toBeLessThanOrEqual(band.high.priceMan);
      for (const e of [band.low, band.high]) {
        if (!e.input.loan) {
          expect(e.priceMan).toBe(e.input.cashMan + e.input.sellMan);
          continue;
        }
        const m = computeFunding(edgeSections(sections, e.input, v.homes), ctx);
        const direct = maxAffordablePrice(m.planInput!, ctx.rules, ctx.asOf);
        expect(isPending(direct)).toBe(false);
        if (!isPending(direct)) expect(e.priceMan).toBe(direct.value.withSelectedLoans.value.priceMan);
      }
      if (band.low.input.loan) expect(band.ruleKeys.length).toBeGreaterThan(0);
      expect(band.unverified).toBe(true);
    });
  it('N2 아래쪽 끝 = 기존 시나리오 1(기준) 최대 매입가', () => {
    const { v, sections } = valuesOf('N2');
    const band = deriveMaxPriceBand(v, sections, ctx);
    const base = computeFunding(PRESETS.find((p) => p.id === 'baseline')!.build().sections, ctx);
    expect(band.ok).toBe(true);
    expect(base.maxPrice && !isPending(base.maxPrice)).toBe(true);
    if (band.ok && base.maxPrice && !isPending(base.maxPrice)) expect(band.low.priceMan).toBe(base.maxPrice.value.withSelectedLoans.value.priceMan);
  });
  it('대출 아니오(N4)면 현금만, 현금이 없으면 계산하지 않음', () => {
    const { v, sections } = valuesOf('N4');
    const band = deriveMaxPriceBand(v, sections, ctx);
    expect(band.ok && [band.low.priceMan, band.high.priceMan]).toEqual([10_000, 20_000]);
    expect(deriveMaxPriceBand({}, sections, ctx)).toMatchObject({ ok: false, reason: 'no_cash' });
    expect(deriveMaxPriceBand({ cash_band: 'c4', loan: true }, sections, ctx)).toMatchObject({ ok: false, reason: 'no_income' });
  });
});
