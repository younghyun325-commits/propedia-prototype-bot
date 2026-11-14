/**
 * P7 B-2 예금 기준 금리 → public/data/rates.json의 deposit
 *   npm run build:deposit   (네트워크 없음. rates.json + products/deposit.json에서 계산)
 *   fetch:rates도 끝에 같은 함수로 deposit을 붙인다.
 *
 * - ECOS: 이미 받은 savings.total(예금은행 가중평균금리 수신금리 신규취급액 기준 저축성수신, 121Y002·BEABAA2)의 최신 월.
 *   발표치 대조는 fetch:rates의 anchors(2026-08 저축성수신 3.21%)가 맡는다.
 * - finlife: 정기예금 12개월 상품의 기본금리(우대 전, rate_base). 같은 상품(금융회사·상품코드)에 단리·복리 행이 있으면
 *   단리(S) 행을 쓴다. P8 A-3: 은행권(권역 020000 → tier 1)만. 중앙값과 금리 높은 상위 5개의 중앙값(finlife_12m_bank).
 *   저축은행 값은 계산하지 않는다.
 * 검증에 실패하면 rates.json을 바꾸지 않는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  RatesFileSchema,
  type DepositProduct,
  type DepositRates,
  type RatesFile,
} from '../src/data/types';
import { median } from '../src/engine/stats';
import { commitOutputs } from './lib/atomic';

const ROOT = process.cwd();
export const RATES_PATH = path.join(ROOT, 'public', 'data', 'rates.json');
export const DEPOSIT_PRODUCTS_PATH = path.join(ROOT, 'public', 'data', 'products', 'deposit.json');

const r2 = (x: number) => Math.round(x * 100) / 100;

/** 은행권 정기예금 12개월 상품별 기본금리(상품 하나에 한 값) */
export function deposit12mRates(products: readonly DepositProduct[]): number[] {
  const byProduct = new Map<string, { type: string; rate: number }>();
  for (const p of products) {
    if (p.kind !== 'deposit' || p.term_months !== 12 || p.rate_base === null) continue;
    if (p.tier !== 1) continue; // 은행권(020000)만
    const parts = p.product_id.split('-');
    const key = `${parts[0]}-${parts[1]}`;
    const type = parts[2] ?? '';
    const prev = byProduct.get(key);
    if (!prev || (prev.type !== 'S' && type === 'S'))
      byProduct.set(key, { type, rate: p.rate_base });
  }
  return [...byProduct.values()].map((v) => v.rate);
}

export function depositBlock(
  rates: Pick<RatesFile, 'series'>,
  deposit: { generated_at: string; products: readonly DepositProduct[] } | null,
): DepositRates {
  const s = rates.series.find((x) => x.key === 'savings.total') ?? null;
  const ecos = s
    ? {
        series_key: 'savings.total' as const,
        stat_code: s.stat_code,
        item_code: s.item_code,
        label: '예금은행 가중평균금리 수신금리(신규취급액) 저축성수신',
        month: s.latest.month,
        rate: s.latest.value,
      }
    : null;
  let fin: DepositRates['finlife_12m_bank'] = null;
  if (deposit) {
    const xs = deposit12mRates(deposit.products);
    if (xs.length) {
      const top5 = [...xs].sort((a, b) => b - a).slice(0, 5);
      const months = new Map<string, number>();
      for (const p of deposit.products)
        if (p.term_months === 12 && p.tier === 1)
          months.set(p.disclosed_month, (months.get(p.disclosed_month) ?? 0) + 1);
      fin = {
        median: r2(median(xs)),
        top5_median: r2(median(top5)),
        n: xs.length,
        disclosed_month: [...months].sort((a, b) => b[1] - a[1])[0]![0],
        fetched_on: deposit.generated_at.slice(0, 10),
        basis: '은행 정기예금 12개월 기본금리(우대 전), 상품별 단리 우선, 은행권(020000)만',
      };
    }
  }
  return { ecos_savings_new: ecos, finlife_12m_bank: fin };
}

export function readDepositProducts(): { generated_at: string; products: DepositProduct[] } | null {
  return fs.existsSync(DEPOSIT_PRODUCTS_PATH)
    ? (JSON.parse(fs.readFileSync(DEPOSIT_PRODUCTS_PATH, 'utf8')) as {
        generated_at: string;
        products: DepositProduct[];
      })
    : null;
}

function main() {
  const rates = JSON.parse(fs.readFileSync(RATES_PATH, 'utf8')) as RatesFile;
  const block = depositBlock(rates, readDepositProducts());
  const next: RatesFile = { ...rates, deposit: block };
  commitOutputs([{ file: RATES_PATH, content: JSON.stringify(next, null, 2) + '\n' }], (tmp) => {
    const p = RatesFileSchema.safeParse(JSON.parse(fs.readFileSync(tmp.get(RATES_PATH)!, 'utf8')));
    const errs = p.success ? [] : p.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
    if (!block.ecos_savings_new) errs.push('savings.total 시계열이 없어요(fetch:rates 먼저)');
    return errs;
  });
  const e = block.ecos_savings_new;
  const f = block.finlife_12m_bank;
  console.log(`ECOS 저축성수신(신규): ${e ? `${e.month} ${e.rate}%` : '없음'}`);
  console.log(
    `finlife 은행 정기예금 12개월: ${f ? `중앙값 ${f.median}%, 상위 5개 중앙값 ${f.top5_median}%, ${f.n}개(공시 ${f.disclosed_month})` : '없음'}`,
  );
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  try {
    main();
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}
