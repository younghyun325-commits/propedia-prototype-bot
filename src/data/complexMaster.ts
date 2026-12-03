/**
 * A03 B-2 강남구 단지 마스터(public/data/gangnam/complex-master.json — `npm run build:complex-master`).
 *
 * 계획서는 `public/data/gangnam/complexes.json`이라는 이름을 썼지만 그 이름은 이미 기존 단지 목록(아파트 713, /pro·MCP가 읽음)이 쓰고 있어
 * 바꾸면 안 되므로 새 파일 이름을 쓴다(D284). 단지 하나에 한 줄, 아파트 + 오피스텔. 첫 화면 묶음에 넣지 않고 `/list`에서만 받는다(check:dist).
 * 요약 칸(summary)은 사실 묶음(engine/facts buildComplexFacts) 값을 그대로 옮긴 것이다(새로 계산하지 않음, 값이 없으면 null).
 */
export type MasterType = 'apt' | 'officetel';

export interface MasterSummary {
  /** 평형대(10·20·30·40p·O1~O4) → 추정 중앙값·80% 하한·상한(만 원). 추정이 하나도 없으면 null */
  est: Record<string, { p50: number | null; low: number | null; high: number | null; grade?: 'A' | 'B' | 'C' | null }> | null;
  /**
   * A04 D293 추정 범위가 없는 평형대의 36개월 매매 기록 [계약일, 가격(만 원)](해제·직거래 제외, 사실 trade.{band}.sales_36m 그대로).
   * 리스트업이 오늘 기준 24개월 중앙값을 만든다. 추정 범위가 있는 평형대·기록이 없는 평형대는 칸 없음.
   */
  trades_36m?: Record<string, [string, number][]>;
  /**
   * DS5-1(D448) 평형대 → 최근 12개월 매매 요약(사실 trade.{band}.recent.1·count_12m·range_12m 그대로 옮김).
   * d 가장 최근 계약일 · p 그 가격(만 원) · m2 전용면적 · n 12개월 건수 · lo/hi 12개월 가장 낮은·높은 가격(2건 이상일 때만). 거래가 없으면 칸 없음
   */
  trade_recent?: Record<string, { d: string; p: number; m2: number; n: number; lo?: number; hi?: number }>;
  /**
   * DS5-3 A(D486) 최근 1년 매매가 없을 때만 — 평형대 → 36개월 안 가장 최근 매매(직거래 뺌, 사실 trade.{band}.points_36m 그대로).
   * y = 자료 끝 달 기준 몇 년 전(domain/priceGap lastTradeOf). trade_recent가 있으면 칸 없음
   */
  trade_last?: Record<string, { d: string; p: number; m2: number; y: number }>;
  /** DS5-3 A(D487) 36개월 안 매매가 하나도 없을 때 까닭(domain/priceGap priceGapOf). 거래가 있으면 칸 없음 */
  price_gap?: 'direct_only' | 'new' | 'no_sale_3y' | 'no_data';
  /** 가까운 역과 직선거리(m) */
  station: { name: string; dist_m: number } | null;
  /** A04 가장 가까운 역이 2 km 밖(사실 transit.station.beyond_2km — 그때 station은 null). 역 가까움 기준(최대 1,000m)을 넘으므로 미충족 */
  station_beyond_2km?: true;
  /** 1km 안 학원 수 */
  academy_r1km: number | null;
  /** 배정(통학구역) 초등학교와 직선거리(m, 걸어서 재는 거리가 아님) */
  school: { name: string; dist_m: number | null } | null;
  /** 정비사업 표시: notice(계획 사업 구역 안 — 고시 있음) · none(고시를 모은 동인데 해당 없음) · out(고시를 모으지 않은 동) */
  redevelopment: 'notice' | 'none' | 'out' | null;
  /** DS5-4 C 카드 배지 — 이 단지의 정비사업 종류 + 쉬운 단계 이름(사실 redev.self, 단계 확인 불가면 stage null). 사업이 없으면 칸 없음 */
  redev_badge?: { kind: string; stage: string | null };
  /** 이 단지에 걸리는 규제 id(regulations.json) */
  regulation_ids: string[];
  /** 공동주택 공시가격 자료가 있는지(지금 받지 않아 모두 false — H-67) */
  pub_price: boolean;
  /** A03b 관리비: ㎡당 월 공용관리비(원, 사실 fee.per_m2 — unknown이면 null) */
  fee_per_m2: number | null;
  /** 장기수선충당금 적립요율(%, fee.ltrf.rate) */
  fee_ltrf_rate: number | null;
  /** 관리비 기준 월(YYYY-MM, fee.as_of) */
  fee_as_of: string | null;
  /** 값이 partial(6~11개월)·stale(4개월 넘게 지남)일 때만 */
  fee_status?: 'partial' | 'stale';
  /** A03b 공시가격 기준연도(pub_price.year) */
  pubprice_year: number | null;
  /** 호 수가 가장 많은 평형대의 공시가격 중앙값(원, 5호 미만이면 없음 — 호 단위 값 아님) */
  pubprice_median_main: number | null;
}

export interface MasterRow {
  /** 정식 단지 id(D282 — 바꾸지 않음) */
  cx_id: string;
  /** 주소용 id(domain/complexId toUrlId) */
  url_id: string;
  type: MasterType;
  name: string;
  aliases: string[];
  bjd_code: string;
  dong_name: string;
  /** 대표 지번(대표 PNU에서) — "540", "1014-3", "산12" */
  jibun: string | null;
  pnu_list: string[];
  kapt_code: string | null;
  households: number | null;
  approved_ym: string | null;
  /** A04 대표 사용승인일(YYYY-MM-DD, 사실 complex.approved_date — 새 아파트 판정이 기존 judgeNewBuild와 같은 날짜를 쓰게) */
  approved_date: string | null;
  approved_year: number | null;
  dong_count: number | null;
  parking: number | null;
  /** 대표점(앱 지도와 같은 점) + 출처(map_origin 원본 지도 필지 경계 대표점 · gis_center GIS 건물 중심점) — 지오코더 없음 */
  // DS5-4(D490) area_center = 연속지적도 필지 도형 중심(위치 점이 없던 단지만, complex-points-filled.json)
  center: { lat: number; lng: number; source: 'map_origin' | 'gis_center' | 'area_center' } | null;
  area_types_m2: number[] | null;
  trade_keys: { apt_seqs: string[]; bjd_jibun: string[] };
  /** 2D 단지 영역 원천(P50 pickAreaSources): parcel 필지 경계 · building 건물 윤곽 · null 핀 */
  area_source: 'parcel' | 'building' | null;
  summary: MasterSummary;
  /** 단지가 자료에서 사라지면 줄을 지우지 않고 true로 남긴다 */
  retired?: true;
}

export interface ComplexMasterFile {
  version: 1;
  note: string;
  /** 입력 자료 기준일 중 가장 늦은 날(실행 시각 아님) */
  built_at: string;
  data_as_of: Record<string, string | null>;
  counts: { apt: number; officetel: number; retired: number };
  /** A04 오피스텔 추정 신뢰도 최고 등급(officetel-estimates.json grade_cap — 공시가격이 없어 A 없음, P10 B) */
  est_grade_cap: { officetel: 'B' | null };
  complexes: MasterRow[];
}

/** 받는 주소(public/data 아래) */
export const COMPLEX_MASTER_PATH = '/data/gangnam/complex-master.json';
export const complexFactsPath = (urlId: string): string => `/data/gangnam/complex-facts/${urlId}.json`;
