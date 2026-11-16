/**
 * P20 C-5 자료 파일(/data/*.json) 불러오기 실패 모음. 로더(loadJson·loadRules)가 실패하면 여기에 남기고, 다시 받으면 지운다.
 * AppShell의 DataErrorBanner가 "자료를 불러오지 못했어요 + 어떤 자료 + 다시 시도"를 화면 위에 보인다(화면이 하얗게 되지 않게).
 * 저장하지 않는다(메모리만).
 */
import { create } from 'zustand';

export interface DataErrorItem {
  url: string;
  file: string;
  /** 사람이 읽는 자료 이름 */
  label: string;
  message: string;
}

/** 파일 → 자료 이름(없으면 파일 이름 그대로) */
export const DATA_FILE_LABEL: Record<string, string> = {
  'rules.json': '규제·비율 규칙',
  'rates.json': '한국은행 금리',
  'indices.json': '주가지수 통계',
  'products/mortgage.json': '주택담보대출 상품',
  'products/credit.json': '신용대출 상품',
  'products/deposit.json': '예금 상품',
  'products/savings.json': '적금 상품',
  'gangnam/complexes.json': '단지 목록',
  'gangnam/trades.json': '아파트 실거래',
  'gangnam/estimates.json': '추정 시세',
  'gangnam/index.json': '시점 지수',
  'gangnam/rent-compare.json': '전월세 비교',
  'gangnam/rent-ranges.json': '동네 전월세 범위',
  'gangnam/gosi.json': '계획·사업 고시',
  'gangnam/officetels-complexes.json': '오피스텔 단지',
  'gangnam/officetel-estimates.json': '오피스텔 추정 시세',
  'gangnam/officetel-rent-compare.json': '오피스텔 전월세 비교',
  'gangnam/officetel-trades.json': '오피스텔 실거래',
  'gangnam/officetels.json': '오피스텔 건물 위치',
  'gangnam/complex-education.json': '교육 시설',
  'gangnam/brokers.json': '중개사무소 목록',
  'gangnam/brokers-detail.json': '중개사무소 상세',
  'gangnam/bjd-adjacency.json': '인접 동',
  'gangnam/complex-pnu-overrides.json': '단지 필지 결정',
  'map/layers/apartments.geojson': '지도 단지',
  'map/snapshot-summary.json': '지도 기준일',
  'map/SNAPSHOT.json': '지도 스냅샷 기록',
};

export const DATA_ERROR_TITLE = '자료를 불러오지 못했어요';
export const DATA_RETRY_LABEL = '다시 시도';

interface State {
  errors: Record<string, DataErrorItem>;
}

export const useDataErrors = create<State>()(() => ({ errors: {} }));

export function reportDataError(url: string, file: string, message: string): void {
  useDataErrors.setState((s) => ({
    errors: { ...s.errors, [url]: { url, file, label: DATA_FILE_LABEL[file] ?? file, message } },
  }));
}

export function clearDataError(url: string): void {
  if (!useDataErrors.getState().errors[url]) return;
  useDataErrors.setState((s) => {
    const next = { ...s.errors };
    delete next[url];
    return { errors: next };
  });
}

export function clearAllDataErrors(): void {
  useDataErrors.setState({ errors: {} });
}
