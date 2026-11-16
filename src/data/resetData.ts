/** P11 C-3 "다시 시도": 정적 데이터(/data/*.json) 캐시를 모두 비운다(다음 화면 그리기에서 다시 불러온다) */
import { resetGangnamCache } from './loadGangnam';
import { resetProductsCache } from './loadProducts';
import { resetRatesCache } from './loadRates';
import { resetRulesCache } from './loadRules';
import { resetMapCache } from './mapData';
import { clearAllDataErrors } from '../store/dataErrors';

export function resetAllDataCaches(): void {
  resetRulesCache();
  resetRatesCache();
  resetProductsCache();
  resetGangnamCache();
  resetMapCache();
  clearAllDataErrors();
}
