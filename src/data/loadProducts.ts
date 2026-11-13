/** /data/products.json(금감원 금융상품통합비교공시) 1회 로드·캐시 */
import { createJsonLoader, type LoadState } from './loadJson';
import { ProductsFileSchema, type ProductsFile } from './types';

export const PRODUCTS_URL = '/data/products.json';

const loader = createJsonLoader<ProductsFile>(PRODUCTS_URL, ProductsFileSchema, 'products.json');

export type ProductsState = LoadState<ProductsFile>;
export const loadProducts = loader.load;
export const resetProductsCache = loader.reset;
export const useProducts = loader.useData;
