/** P7 B-4 전월세 비교(build:rents)·B-2 예금 기준 금리(build:deposit) */
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { buildRentRows, type RentRecord } from '../scripts/rents/compare';
import { checkRentFile, toRentFile } from '../scripts/build-rents';
import { deposit12mRates, depositBlock } from '../scripts/deposit-rates';
import { RentCompareFileSchema } from '../src/data/rentCompare';
import { RatesFileSchema, type DepositProduct, type RatesFile } from '../src/data/types';
import { loadAnchors } from '../scripts/fetch-rates';

let seq = 0;
const rec = (p: Partial<RentRecord> = {}): RentRecord => ({
  complex_id: 'kapt:A',
  bjd_code: '1168010600',
  area_m2: 84,
  floor: 5 + (seq++ % 10),
  deposit_man: 100000,
  monthly_man: 0,
  contract_date: '2026-10-01',
  contract_kind: '신규',
  ...p,
});
const CX = new Map([
  ['kapt:A', { bjd_code: '1168010600' }],
  ['kapt:B', { bjd_code: '1168010600' }],
]);

describe('전월세 전환율', () => {
  it('단지 조건(전세 3·월세 3, 보증금 < 전세 중앙값 90%)을 채우면 단지 전환율', () => {
    const rows = buildRentRows(
      [
        rec({ deposit_man: 100000 }),
        rec({ deposit_man: 100000 }),
        rec({ deposit_man: 100000 }),
        rec({ deposit_man: 40000, monthly_man: 200 }), // 2400/60000 = 4%
        rec({ deposit_man: 40000, monthly_man: 250 }), // 5%
        rec({ deposit_man: 70000, monthly_man: 100 }), // 1200/30000 = 4%
        rec({ deposit_man: 95000, monthly_man: 50 }), // 90% 이상 → 제외
      ],
      CX,
    ).rows;
    const a = rows[0]!;
    expect(a.conv_scope).toBe('complex');
    expect(a.conv_rate).toBeCloseTo(0.04, 6);
    expect(a.conv_n).toBe(3);
    expect(a.jeonse_median_man).toBe(100000);
    expect(a.wolse_n).toBe(4);
  });

  it('조건 미달 → 같은 법정동·평형대(dong) → 그래도 안 되면 null', () => {
    const dongData = [
      rec({ complex_id: 'kapt:B', deposit_man: 100000 }),
      rec({ complex_id: 'kapt:B', deposit_man: 100000 }),
      rec({ complex_id: 'kapt:B', deposit_man: 40000, monthly_man: 200 }),
      rec({ complex_id: 'kapt:B', deposit_man: 40000, monthly_man: 200 }),
    ];
    const r1 = buildRentRows(
      [rec({ deposit_man: 100000 }), rec({ deposit_man: 40000, monthly_man: 200 }), ...dongData],
      CX,
    ).rows;
    const a = r1.find((x) => x.complex_id === 'kapt:A')!;
    expect(a.conv_scope).toBe('dong');
    expect(a.conv_rate).toBeCloseTo(0.04, 6);
    const r2 = buildRentRows([rec({ deposit_man: 100000 })], CX).rows;
    expect(r2[0]!.conv_scope).toBeNull();
    expect(r2[0]!.conv_rate).toBeNull();
  });

  it('신규/갱신: 신규만 쓰고 갱신은 세기만, 필드가 없으면 전체 + renewal_split false', () => {
    const b = buildRentRows(
      [rec(), rec({ contract_kind: '갱신' }), rec({ contract_kind: null })],
      CX,
    );
    expect(b.renewal_split).toBe(true);
    expect(b.rows[0]!.jeonse_n).toBe(1);
    expect(b.rows[0]!.renewal_n).toBe(1);
    expect(b.counts).toEqual({ used_new: 1, renewal: 1, kind_unknown: 1, concentrated_rows: 0 });
    const noField = [rec(), rec()].map((r) => {
      const copy: RentRecord = { ...r };
      delete copy.contract_kind;
      return copy;
    });
    const c = buildRentRows(noField, CX);
    expect(c.renewal_split).toBe(false);
    expect(c.rows[0]!.jeonse_n).toBe(2);
  });

  it('최근 12개월만, 최근 월세 5건은 최근순', () => {
    const b = buildRentRows(
      [
        rec({ contract_date: '2025-10-31', deposit_man: 1 }),
        ...[1, 2, 3, 4, 5, 6].map((d) =>
          rec({ contract_date: `2026-10-0${d}`, deposit_man: 10000, monthly_man: 100 + d }),
        ),
      ],
      CX,
    );
    expect(b.period).toEqual({ from: '2025-11', to: '2026-10' });
    expect(b.rows[0]!.jeonse_n).toBe(0);
    expect(b.rows[0]!.wolse_recent.map((w) => w.contract_date)).toEqual([
      '2026-10-06',
      '2026-10-05',
      '2026-10-04',
      '2026-10-03',
      '2026-10-02',
    ]);
  });

  it('결과 파일 검사(zod·gzip·금지어)', () => {
    const f = toRentFile(
      [rec()],
      [{ complex_id: 'kapt:A', bjd_code: '1168010600' }],
      [{ title: 't', url: 'https://www.data.go.kr/', fetched_at: 'x' }],
      'now',
    );
    expect(checkRentFile(f, JSON.stringify(f))).toEqual([]);
  });

  it('커밋된 rent-compare.json이 스키마를 통과하고 gzip 200KB 이하', () => {
    const p = path.resolve(__dirname, '../public/data/gangnam/rent-compare.json');
    const text = fs.readFileSync(p, 'utf8');
    expect(RentCompareFileSchema.safeParse(JSON.parse(text)).success).toBe(true);
    expect(gzipSync(text).length).toBeLessThan(200 * 1024);
  });
});

describe('예금 기준 금리(B-2)', () => {
  const dp = (id: string, term: number, rate: number | null): DepositProduct => ({
    product_id: id,
    bank: 'b',
    tier: 1,
    name: 'n',
    disclosed_month: '2026-10',
    join_way: '인터넷',
    kind: 'deposit',
    max_amount_man: null,
    term_months: term,
    rate_base: rate,
    rate_max: null,
  });
  it('12개월만, 같은 상품은 단리(S) 우선, 중앙값·상위 5개 중앙값', () => {
    const products = [
      dp('1-A-M-12', 12, 3.0),
      dp('1-A-S-12', 12, 2.9),
      dp('2-B-S-12', 12, 3.5),
      dp('3-C-S-12', 12, 3.6),
      dp('4-D-S-12', 12, 3.7),
      dp('5-E-S-12', 12, 3.8),
      dp('6-F-S-12', 12, 4.0),
      dp('7-G-S-24', 24, 9.9),
    ];
    expect(deposit12mRates(products).sort()).toEqual([2.9, 3.5, 3.6, 3.7, 3.8, 4.0]);
    const rates = JSON.parse(
      fs.readFileSync(path.resolve(__dirname, '../public/data/rates.json'), 'utf8'),
    ) as RatesFile;
    const b = depositBlock(rates, { generated_at: '2026-11-14T00:00:00Z', products });
    expect(b.finlife_12m_bank).toMatchObject({ median: 3.65, top5_median: 3.7, n: 6 });
  });

  it('rates.json deposit: ECOS 저축성수신(121Y002·BEABAA2) 최신 월, 발표치 하나와 시계열이 일치', () => {
    const rates = RatesFileSchema.parse(
      JSON.parse(fs.readFileSync(path.resolve(__dirname, '../public/data/rates.json'), 'utf8')),
    );
    const s = rates.series.find((x) => x.key === 'savings.total')!;
    expect(rates.deposit!.ecos_savings_new).toMatchObject({
      stat_code: '121Y002',
      item_code: 'BEABAA2',
      month: s.latest.month,
      rate: s.latest.value,
    });
    const anchor = loadAnchors().find((a) => a.key === 'savings.total')!;
    expect(s.history.find((h) => h.month === anchor.month)!.value).toBe(anchor.value);
    expect(rates.deposit!.finlife_12m_bank!.n).toBeGreaterThan(0);
  });
});
