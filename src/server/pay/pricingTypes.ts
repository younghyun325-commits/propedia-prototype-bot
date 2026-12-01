/** A10-1 가격표 형식(data-src/pricing.yaml → src/data/pay/pricing.json). */
export interface PricingFile {
  version: string;
  currency: 'KRW';
  /** 확인 1건 단가(원, 정수) — H-72 */
  unit_price_per_item: number;
  max_items: number;
  refund: { zero_response: 'full_item'; other: 'none' };
}
