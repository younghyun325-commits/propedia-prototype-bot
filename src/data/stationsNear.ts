/**
 * A07b B-1 단지 → 직선거리 2km 안 역(가까운 순 최대 5곳) 파일 형식(data-src/derived/stations-near.json, `npm run build:stations-near`가 만든다).
 * 역 = 서울시 역사마스터 정보(OA-21232) 원본을 역 이름으로 합친 것(노선 여러 개면 노선 목록). 단지 점 = complex-points.json(앱 지도와 같은 점).
 * 기존 '가까운 역'(complex-transit.json, 역 31곳)과는 다른 자료다 — 리스트 조건 station_near는 그대로 기존 자료를 쓴다.
 */
export interface NearStation {
  /** 역 이름(괄호 앞부분, 예: '대치') */
  name: string;
  /** 노선 목록(역사_ID 작은 순) */
  lines: string[];
  /** 단지 대표점 → 역 대표 좌표 직선거리(m, 반올림) */
  m: number;
}

export interface StationsNearFile {
  _note: string;
  source: { title: string; dataset_id: string; url: string; license: string; file: string; sha256: string; fetched_on: string };
  rule: string;
  /** 역 수(합친 뒤) */
  stations: number;
  /** 단지 id → 2km 안 역(가까운 순, 0~6곳). 단지 점이 없으면 null */
  complexes: Record<string, NearStation[] | null>;
}

/** DS5-3 C 상세 교통 '자세히'가 2km 안 역을 최대 6곳 보여 줘서 5 → 6(D485) */
export const STATIONS_NEAR_MAX = 6;
export const STATIONS_NEAR_RADIUS_M = 2000;
