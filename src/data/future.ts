/**
 * P36 D-1 미래 자료 결과 파일의 형식(타입만 — 앱은 zod 스키마·스크립트 코드를 싣지 않는다, tests/p36-bundle).
 *  - public/data/gangnam/future-projects.json   사업 목록(숫자마다 값·출처·쪽·원문 주소, 검토 상태, 조감도 기록, 확인된 철거 건물 id)
 *  - public/data/gangnam/future-buildings.geojson 미래 건물 덩어리(A = 구역 하나, B = 동마다 하나)
 * scripts/future/build.ts(npm run future:build)가 만들고 P37 화면(보기 시점·사업 카드·조감도 카드)이 읽는다. P36은 화면에 그리지 않는다.
 */
export const FUTURE_PROJECTS_URL = '/data/gangnam/future-projects.json';
export const FUTURE_BUILDINGS_URL = '/data/gangnam/future-buildings.geojson';

export type FuturePrecision = 'A' | 'B';
export type FutureReviewStatus = '검토 전' | '검토 끝';
/** gosi_m = 고시에 적힌 높이(m), floors_x_rule = 층수 × future.floor_height_m(확인 전 규칙) */
export type FutureHeightBasis = 'gosi_m' | 'floors_x_rule';
export const FUTURE_HEIGHT_BASES: readonly FutureHeightBasis[] = ['gosi_m', 'floors_x_rule'];

export interface FutureNumber {
  value: number;
  /** 사업 파일 sources[].id */
  source: string;
  /** 원문 쪽 */
  page: number;
  /** 원문 주소(출처의 url). 저장소 기록에 주소가 없으면 null(P37 A-3) — 카드는 쪽 번호를 글로만 */
  url: string | null;
  kind?: string;
  /** P41 A-3 숫자 옆 짧은 메모(40자 이하, 사업 파일 그대로). 카드는 숫자 아래 작은 글씨 */
  note?: string;
}

/** P41 A-3 고시 피드 항목에 붙이는 숫자 메모(등록함 고시를 출처로 쓰는 숫자 중 메모가 있는 것만) */
export interface FutureNumberNote {
  field: 'max_floors' | 'height_m' | 'far_percent' | 'bcr_percent' | 'households' | 'area_m2';
  value: number;
  page: number;
  note: string;
}

export interface FutureSourceOut {
  id: string;
  type: 'gosi' | 'notice' | 'permit' | 'press';
  title: string;
  date: string;
  url: string | null;
  /** 등록함 고시 번호(gosi·notice·permit) */
  gosi_no: string | null;
}

export interface FutureRenderingOut {
  id: string;
  title: string;
  publisher: string;
  url: string;
  /** P57 원문 날짜(모르면 null — "날짜 미상") */
  date: string | null;
  rights: 'link_only' | 'kogl_1' | 'permission';
  /** link_only면 늘 null(이미지 없이 출처 카드만) */
  image: string | null;
  permission_scope: string | null;
  caption_note: string;
  /** P57 D199 누가 넣었나(claude면 늘 확인 전). 옛 결과 파일에는 없음 → younghyun */
  added_by?: 'younghyun' | 'claude';
  /** P57 영현 님이 확인했나(false면 '확인 전' 배지). 옛 결과 파일에는 없음 → true */
  confirmed?: boolean;
}

export interface FutureProjectOut {
  id: string;
  name: string;
  kind: string;
  /** 단계 목록(src/domain/projectStages.ts)의 화면 이름과 순서 */
  stage: string;
  stage_index: number;
  precision: FuturePrecision;
  dong_codes: string[];
  numbers: Record<'max_floors' | 'height_m' | 'far_percent' | 'bcr_percent' | 'households' | 'area_m2', FutureNumber | null>;
  sources: FutureSourceOut[];
  review: { status: FutureReviewStatus; by: string | null; on: string | null };
  renderings: FutureRenderingOut[];
  /** 사람이 확인한 철거 건물 id(지금 건물 id, P36 A-2) */
  demolish: string[];
  /** P42 A-0 철거 목록 근거(출처 id·쪽). 없으면 null */
  demolish_basis: { source: string; page: number } | null;
  /** P37 높이(A = 구역 하나 building_id null·floors = 최고 층수, B = 동마다). 빌드 결과 그대로 — 화면에서 다시 계산하지 않는다 */
  heights: FutureHeightOut[];
  /** P37 구역 도형(MultiPolygon 좌표, 소수 6자리) — "1km 안" 거리·라벨 자리에 쓴다(future-buildings.geojson 없이) */
  zone: number[][][][];
  /** P37 도형 출처(사업 파일 geometry.source). existing-layer:propedia_projects면 지금 지도 사업과 같은 곳(id = project_key, 새 결정 4) */
  geometry_source: string;
  geometry_rights: string;
  /** 도형이 공공누리 4유형이고 H-06이 확인 전 — P37은 그리지 않는다 */
  rights_hold: boolean;
  /** 자료 기준일 = 가장 최근 출처 날짜 */
  as_of: string;
}

export interface FutureProjectsFile {
  source: 'data-src/future';
  floor_height_rule: { rule_key: 'future.floor_height_m'; m: number | null; verified: boolean };
  counts: { projects: number; pending: number; review_pending: number; rights_hold: number };
  /** 자료 대기(결과에서 뺀 사업과 빠진 자료). P37: 이름·도형 출처(지금 지도 사업 카드에 "자료 준비 중" 한 줄) */
  pending: FuturePendingOut[];
  projects: FutureProjectOut[];
}

export interface FutureHeightOut {
  building_id: string | null;
  floors: FutureNumber;
  height_m: number;
  height_basis: FutureHeightBasis;
}

export interface FuturePendingOut {
  id: string;
  missing: string[];
  name: string;
  geometry_source: string;
}

/** P37 지도 도형 id(promoteId): A = 사업 id, B = 사업 id/동 id — 숫자만 있는 id를 쓰지 않는다 */
export const futureFid = (projectId: string, buildingId?: string | null): string => (buildingId ? `${projectId}/${buildingId}` : projectId);

export interface FutureBuildingProps {
  /** P37 짧은 글자 id(futureFid) */
  fid: string;
  project_id: string;
  precision: FuturePrecision;
  /** B 수준 동 id(A면 없음) */
  building_id?: string;
  floors: number;
  height_m: number;
  height_basis: FutureHeightBasis;
  review_status: FutureReviewStatus;
  rights_hold: boolean;
}
