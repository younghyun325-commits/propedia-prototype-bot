/**
 * A10-1 가격 계산(서버가 정함). 단가·최대 건수는 src/data/pay/pricing.json(`npm run build:pricing`, data-src/pricing.yaml)에서만.
 * 클라이언트가 보낸 금액은 대조용으로만 받고, 이 함수 결과와 다르면 거부한다(confirm 400 AMOUNT_MISMATCH).
 */
import pricingJson from '../../data/pay/pricing.json';
import type { PricingFile } from './pricingTypes';

export const PRICING: PricingFile = pricingJson as PricingFile;

export type AmountResult = { ok: true; amount: number; count: number } | { ok: false; code: 'NO_ITEMS' | 'TOO_MANY_ITEMS' };

/** 금액 = 개수 × 단가(정수 원). 0개·최대 초과는 거부 */
export function amountFor(count: number, pricing: PricingFile = PRICING): AmountResult {
  if (!Number.isInteger(count) || count < 1) return { ok: false, code: 'NO_ITEMS' };
  if (count > pricing.max_items) return { ok: false, code: 'TOO_MANY_ITEMS' };
  return { ok: true, amount: count * pricing.unit_price_per_item, count };
}

/** 화면·주문 이름 */
export const orderNameFor = (count: number) => `확인 요청 ${count}건`;
