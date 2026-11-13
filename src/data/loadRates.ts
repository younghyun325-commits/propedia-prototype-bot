/** /data/rates.json(한국은행 ECOS 가중평균금리) 1회 로드·캐시 */
import { createJsonLoader, type LoadState } from './loadJson';
import { RatesFileSchema, type RatesFile } from './types';

export const RATES_URL = '/data/rates.json';

const loader = createJsonLoader<RatesFile>(RATES_URL, RatesFileSchema, 'rates.json');

export type RatesState = LoadState<RatesFile>;
export const loadRates = loader.load;
export const resetRatesCache = loader.reset;
export const useRates = loader.useData;
