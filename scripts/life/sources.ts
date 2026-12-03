/**
 * DS5-3 B 생활 시설 원자료 목록(fetch:life · build:life-near · docs/data/SOURCES.md가 같은 표를 쓴다). 키 값은 없다 — 키 이름만.
 */
import path from 'node:path';

export type LifeSourceKey = 'bus' | 'mart' | 'hospital' | 'park';

export interface LifeSource {
  title: string;
  dataset_id: string;
  url: string;
  /** 서울 열린데이터광장 OpenAPI 서비스 이름(공원은 없음 — 파일 내려받기) */
  service: string | null;
  key_name: string | null;
  license: string;
  file: string;
}

export const LIFE_SOURCES: Record<LifeSourceKey, LifeSource> = {
  bus: {
    title: '서울시 버스정류소 위치정보',
    dataset_id: 'OA-15067',
    url: 'https://data.seoul.go.kr/dataList/OA-15067/S/1/datasetView.do',
    service: 'busStopLocationXyInfo',
    key_name: 'SEOUL_OPEN_DATA_KEY',
    license: '이용허락범위 제한 없음(데이터셋 페이지 표기)',
    file: 'bus_stops.json',
  },
  mart: {
    title: '서울시 대규모점포 인허가 정보',
    dataset_id: 'OA-16096',
    url: 'https://data.seoul.go.kr/dataList/OA-16096/S/1/datasetView.do',
    service: 'LOCALDATA_082501',
    key_name: 'SEOUL_OPEN_DATA_KEY',
    license: '이용허락범위 제한 없음(데이터셋 페이지 표기)',
    file: 'large_stores.json',
  },
  hospital: {
    title: '서울시 병원 인허가 정보',
    dataset_id: 'OA-16479',
    url: 'https://data.seoul.go.kr/dataList/OA-16479/S/1/datasetView.do',
    service: 'LOCALDATA_010101',
    key_name: 'SEOUL_OPEN_DATA_KEY',
    license: '이용허락범위 제한 없음(데이터셋 페이지 표기)',
    file: 'hospitals.json',
  },
  park: {
    title: '전국도시공원정보표준데이터',
    dataset_id: '15012890',
    url: 'https://www.data.go.kr/data/15012890/standard.do',
    service: null,
    key_name: null,
    license: '이용허락범위 제한 없음',
    file: 'parks.json',
  },
};

/** DS5-5 B(D506) 서울 밖 시설(성남 등) — 키 없는 공공데이터포털 파일, 서울 자료에 더한다(강남구 경계 2km 안만) */
export type LifeExtraKey = 'bus_kr' | 'hospital_kr';
export const LIFE_EXTRA_SOURCES: Record<LifeExtraKey, LifeSource & { adds: 'bus' | 'hospital' }> = {
  bus_kr: {
    title: '국토교통부 전국 버스정류장 위치정보',
    dataset_id: '15067528',
    url: 'https://www.data.go.kr/data/15067528/fileData.do',
    service: null,
    key_name: null,
    license: '이용허락범위 제한 없음',
    file: 'bus_stops_kr.json',
    adds: 'bus',
  },
  hospital_kr: {
    title: '건강보험심사평가원 전국 병의원 및 약국 현황',
    dataset_id: '15051059',
    url: 'https://www.data.go.kr/data/15051059/fileData.do',
    service: null,
    key_name: null,
    license: '공공저작물 출처표시(공공누리 제1유형)',
    file: 'hospitals_kr.json',
    adds: 'hospital',
  },
};

export interface LifeRawFile {
  source: LifeSource;
  fetched_on: string;
  total: number;
  rows: Record<string, unknown>[];
}

export const LIFE_RAW_DIR = (root: string) => path.join(root, 'data-src', 'raw', 'life');
