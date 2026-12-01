/**
 * A07-1 B-5 살 수 있나: 표 계산 = computeListupMoney(돈 구간 양 끝) × 가격 80% 범위 양 끝으로 지금 자금 모델(computeFunding) + fundsNeeded를 직접 부른 값과 같음
 * (프리셋 N1c·N2c, 평형대별). 화면에 규칙 숫자(LTV·DSR %)가 없음, 돈 구간이 없으면 대체 문장.
 */
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen, waitFor } from '@testing-library/react';
import { intakePresetProfile } from '../../../scripts/review/intakePreset';
import { fundingContext } from '../../../scripts/listup/presets';
import { loadListupData } from '../../../scripts/listup/loadData';
import { affordModel } from '../../../src/app/complex/affordModel';
import { computeListupMoney } from '../../../src/lib/listupMoney';
import { computeFunding } from '../../../src/lib/fundingModel';
import { edgeSections } from '../../../src/lib/intakeMaxPrice';
import { acqCostRateFromRules, fundsNeeded } from '../../../src/engine/funding';
import { priceBasis } from '../../../src/engine/listup/priceBasis';
import { isPending } from '../../../src/engine/types';
import { confirmedProfile } from '../../../src/domain/intakeProfile';
import { openList, seed } from '../listup/listHarness';
import { COMPLEX_COPY as C } from '../../../src/app/complex/complexCopy';
import { SAMPLE } from './samples';

vi.setConfig({ testTimeout: 30_000 });
afterEach(() => cleanup());
const ROOT = path.resolve(__dirname, '..', '..', '..');
const data = loadListupData(ROOT);
const today = data.master.built_at;
const ctx = fundingContext(ROOT);
const row = (cx: string) => data.master.complexes.find((r) => r.cx_id === cx)!;

describe('A07-1 살 수 있나 = computeListupMoney · fundsNeeded 직접 호출', () => {
  for (const preset of ['N1c', 'N2c'])
    for (const cx of ['kapt:A13583507', 'kapt:A10027985'])
      it(`${preset} ${cx}`, () => {
        const { profile, sections } = intakePresetProfile(preset);
        const fields = profile.fields;
        const r = row(cx);
        const bands = Object.keys(r.summary.est ?? {});
        const m = affordModel(fields, sections, ctx, r, bands, bands[0] ?? null, today)!;
        expect(m).not.toBeNull();
        const band = computeListupMoney(fields, sections, ctx).band;
        if (!band.ok) throw new Error('band');
        const homes = confirmedProfile(fields).homes;
        const acq = acqCostRateFromRules(ctx.rules, ctx.asOf);
        for (const row0 of m.rows) {
          const b = priceBasis(r, row0.area, today);
          if (b.kind !== 'estimate' || row0.kind === 'unknown') continue;
          const direct: number[] = [];
          for (const edge of [band.low, band.high])
            for (const price of [b.low80, b.high80]) {
              let loan = 0;
              if (edge.input.loan) {
                const s = edgeSections(sections, edge.input, homes);
                const f = computeFunding({ ...s, mortgage: { ...s.mortgage, priceMan: price } }, ctx);
                if (!f.plan || isPending(f.plan)) throw new Error('plan');
                loan = f.plan.value.mortgageMan + f.plan.value.creditMan;
                // 대출은 자기자본을 더한 마련 가능 합계(totalMan)가 아니다
                expect(loan).toBe(f.plan.value.totalMan - f.plan.value.equityMan);
              }
              direct.push(fundsNeeded({ price, acqCostRate: acq, depositReceived: 0, extraLoanMan: loan }).value.fundsNeeded);
            }
          expect(row0.points.map((p) => p.needMan)).toEqual(direct);
          // 대출은 매입가보다 클 수 없다(LTV·가격 구간 한도 + 신용) — 예전 실수(마련 가능 합계를 대출로 씀) 재발 막기
          for (const p of row0.points) expect(p.loanMan).toBeLessThan(p.priceMan);
          // 대출 < 매입가라 필요한 내 돈은 늘 0보다 크다(0은 현금이 가격보다 많을 때만 나올 수 있는데, 필요한 내 돈 식은 현금을 빼지 않는다)
          for (const p of row0.points) expect(p.needMan).toBeGreaterThan(0);
          expect(row0.need).toEqual({ low: Math.min(...direct), high: Math.max(...direct) });
          expect(row0.own).toEqual({ low: band.low.input.cashMan + band.low.input.sellMan, high: band.high.input.cashMan + band.high.input.sellMan });
        }
      });
});

describe('A07-1 살 수 있나 화면', () => {
  it('규칙 숫자(LTV·DSR %·금리 %)가 화면에 없고 결과 금액은 "확인 전" 배지와 함께', async () => {
    seed('N2c');
    openList(`/complex/${SAMPLE.jagok}`);
    const sec = await screen.findByTestId('complex-sec-afford', {}, { timeout: 20_000 });
    await waitFor(() => expect(screen.getByTestId('afford-table')).toBeTruthy(), { timeout: 20_000 });
    expect(sec.textContent).not.toMatch(/LTV|DSR|\d+(\.\d+)?\s*%/);
    expect(screen.getByTestId('afford-lead').textContent).toContain(C.affordLead);
    expect(screen.getByTestId('afford-lead').querySelector('[data-rule-mark="unverified"]')).toBeTruthy();
    expect(screen.getAllByTestId('afford-row').length).toBeGreaterThan(0);
  });
  it('A07-3 열 순서: 좁은 화면에서 비교 결과가 띠 바로 옆(평형대 → 비교 → 필요한 내 돈 → 대출 → 가격 기준)', async () => {
    seed('N2c');
    openList(`/complex/${SAMPLE.jagok}`);
    const t = await screen.findByTestId('afford-table', {}, { timeout: 20_000 });
    const heads = [...t.querySelectorAll('thead th')].map((th) => th.textContent);
    expect(heads).toEqual([C.affordCols.area, C.affordCols.vs, C.affordCols.need, C.affordCols.loan, C.affordCols.basis]);
    // 줄 첫 칸은 평형대 th, 그다음 td가 비교 결과
    const known = screen.getAllByTestId('afford-row').filter((r) => r.querySelectorAll('td').length === 4);
    expect(known.length).toBeGreaterThan(0);
    for (const r of known) expect(r.querySelector('td')!.getAttribute('data-testid')).toBe('afford-verdict');
  });
  it('현금 구간이 확인되지 않았으면 표 대신 "확인하기"', async () => {
    seed('N2c', (p) => ({ ...p, fields: { ...p.fields, cash_band: p.fields.cash_band ? { ...p.fields.cash_band, confirmed: false } : undefined } }));
    openList(`/complex/${SAMPLE.jagok}`);
    const box = await screen.findByTestId('afford-no-money', {}, { timeout: 20_000 });
    expect(box.textContent).toContain(C.affordNoMoney);
    expect(box.querySelector('a')!.getAttribute('href')).toBe('/profile');
  });
});
