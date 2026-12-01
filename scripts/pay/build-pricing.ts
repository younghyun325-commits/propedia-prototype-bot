/**
 * A10-1 `npm run build:pricing` — data-src/pricing.yaml 검사 → src/data/pay/pricing.json(서버 묶음이 읽음, 손으로 고치지 않음).
 * `-- --check`면 쓰지 않고 같은지만. 네트워크 없음. 검사: 정수 원 단위 양수 단가·최대 건수 1~5·환불 규칙 값.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { ROOT } from '../lib/env';
import type { PricingFile } from '../../src/server/pay/pricingTypes';

export const PRICING_JSON = (root: string) => path.join(root, 'src', 'data', 'pay', 'pricing.json');

export function parsePricing(y: Record<string, unknown>): { file: PricingFile | null; problems: string[] } {
  const problems: string[] = [];
  const unit = y.unit_price_per_item;
  const max = y.max_items;
  const refund = (y.refund ?? {}) as Record<string, unknown>;
  if (typeof y.version !== 'string' || !y.version) problems.push('version이 없어요');
  if (y.currency !== 'KRW') problems.push('currency는 KRW');
  if (typeof unit !== 'number' || !Number.isInteger(unit) || unit <= 0) problems.push('unit_price_per_item은 양의 정수(원)');
  if (typeof max !== 'number' || !Number.isInteger(max) || max < 1 || max > 5) problems.push('max_items는 1~5 정수');
  if (refund.zero_response !== 'full_item') problems.push('refund.zero_response는 full_item');
  if (refund.other !== 'none') problems.push('refund.other는 none');
  if (problems.length) return { file: null, problems };
  return {
    file: { version: String(y.version), currency: 'KRW', unit_price_per_item: unit as number, max_items: max as number, refund: { zero_response: 'full_item', other: 'none' } },
    problems,
  };
}

export const readPricing = (root: string) => parsePricing(YAML.parse(fs.readFileSync(path.join(root, 'data-src', 'pricing.yaml'), 'utf8')) as Record<string, unknown>);
export const pricingJson = (f: PricingFile) => `${JSON.stringify(f, null, 2)}\n`;

function main(): number {
  const { file, problems } = readPricing(ROOT);
  if (!file) {
    for (const p of problems) console.error(`build:pricing 실패: ${p}`);
    return 1;
  }
  const text = pricingJson(file);
  const out = PRICING_JSON(ROOT);
  const cur = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : null;
  if (process.argv.includes('--check')) {
    if (cur !== text) {
      console.error('build:pricing: pricing.json이 yaml과 달라요 — npm run build:pricing');
      return 1;
    }
    console.log('build:pricing: 같아요');
    return 0;
  }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  if (cur !== text) fs.writeFileSync(out, text);
  console.log(`build:pricing: ${file.version} · 1건 ${file.unit_price_per_item}원 · 최대 ${file.max_items}건`);
  return 0;
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) process.exit(main());
