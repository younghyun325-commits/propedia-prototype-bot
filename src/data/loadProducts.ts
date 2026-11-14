/**
 * /data/products/{kind}.json(금감원 금융상품통합비교공시) 종류별 1회 로드·캐시.
 * S07은 credit만, S08은 mortgage만 받는다. deposit·savings는 P7(기회비용)에서 쓴다.
 */
import { createJsonLoader, type JsonLoader, type LoadState } from './loadJson';
import {
  PRODUCT_KINDS,
  productKindFileSchema,
  type DataSource,
  type Product,
  type ProductKind,
  type ProductKindFile,
} from './types';

export const productsUrl = (kind: ProductKind) => `/data/products/${kind}.json`;

const loaders = Object.fromEntries(
  PRODUCT_KINDS.map((kind) => [
    kind,
    createJsonLoader(productsUrl(kind), productKindFileSchema(kind), `products/${kind}.json`),
  ]),
) as { [K in ProductKind]: JsonLoader<ProductKindFile<K>> };

export type ProductsState<K extends ProductKind> = LoadState<ProductKindFile<K>>;

export function loadProducts<K extends ProductKind>(kind: K): Promise<ProductKindFile<K>> {
  return (loaders[kind] as JsonLoader<ProductKindFile<K>>).load();
}

/** enabled가 false면 요청하지 않고 지금 캐시 상태만 돌려준다 */
export const useMortgageProducts = (enabled = true) => loaders.mortgage.useData(enabled);
export const useCreditProducts = (enabled = true) => loaders.credit.useData(enabled);
export const useDepositProducts = (enabled = true) => loaders.deposit.useData(enabled);
export const useSavingsProducts = (enabled = true) => loaders.savings.useData(enabled);

export function resetProductsCache(): void {
  for (const k of PRODUCT_KINDS) loaders[k].reset();
}

export interface AllProducts {
  generated_at: string;
  source: DataSource;
  products: Product[];
}

/** 네 종류를 모두 받아 합친 상태(/dev/data 확인용) */
export function useAllProducts(): LoadState<AllProducts> {
  const parts = [
    useMortgageProducts(),
    useCreditProducts(),
    useDepositProducts(),
    useSavingsProducts(),
  ];
  const err = parts.find((p) => p.status === 'error');
  if (err) return { status: 'error', data: null, error: err.error };
  if (parts.some((p) => p.status !== 'ready'))
    return { status: 'loading', data: null, error: null };
  const ready = parts.map((p) => p.data!);
  return {
    status: 'ready',
    data: {
      generated_at: ready[0]!.generated_at,
      source: ready[0]!.source,
      products: ready.flatMap((f) => f.products as Product[]),
    },
    error: null,
  };
}
