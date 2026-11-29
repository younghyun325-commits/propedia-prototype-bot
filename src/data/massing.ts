/**
 * P60 계획 모형(동별 3D, docs/plan/PLAN_v5.3.md "계획 모형 원칙") 결과 파일 형식 — 앱·스크립트 공용 타입(zod 없음, 앱 묶음에 검사 코드를 싣지 않음).
 *
 *  - 사람이 고치는 기록: data-src/manual/massing/<사업 id>.yaml(형식 검사는 scripts/massing/schema.ts)
 *  - `npm run build:massing` → public/data/massing/<사업 id>.json(이 파일의 MassingFile) + public/data/massing/index.json(MassingIndex)
 *  - 모양 좌표는 화면 3D에만 쓴다. MCP에는 좌표를 넣지 않는다(유무·단계·동 수·최고층·출처·확인 상태만).
 *  - 판정(신호등)·충족률·목적별 순서에는 쓰지 않는다(D171).
 */

/** 상세 단계: 0 = 정비구역을 계획 최고층으로 세운 상자(지금, 자료가 없을 때 기본값) · 1 = 동별 바닥 모양 × 층수 · 1.5 = 저층부와 탑 구분 */
export const MASSING_LODS = [0, 1, 1.5] as const;
export type MassingLod = (typeof MASSING_LODS)[number];

export const MASSING_PARTS = ['tower', 'podium', 'facility'] as const;
export type MassingPart = (typeof MASSING_PARTS)[number];

/**
 * 층수 출처: 고시 > 배치도 표기(P61-2 D240 — 배치도에 동마다 적힌 층수, 예: "84-112-29층") > 조감도로 어림 > 자료 없음(고시 최고층수로 통일, 표시함)
 */
export const FLOORS_SOURCES = ['notice', 'site_plan', 'rendering_estimate', 'unknown'] as const;
export type FloorsSource = (typeof FLOORS_SOURCES)[number];

/**
 * P61-1 D234 계획 단계(모형의 근거가 된 계획이 얼마나 확정됐나):
 * concept = 관리계획·구상안의 예시 배치(모아타운 등) · notice = 정비계획 결정고시 단계(은마) · approved = 사업시행인가 이후 설계 · unknown = 확인 못 함
 */
export const PLAN_STAGES = ['concept', 'notice', 'approved', 'unknown'] as const;
export type PlanStage = (typeof PLAN_STAGES)[number];

export const MASSING_SOURCE_KINDS = ['site_plan', 'rendering', 'notice_table'] as const;
export type MassingSourceKind = (typeof MASSING_SOURCE_KINDS)[number];

export interface MassingSourceOut {
  id: string;
  kind: MassingSourceKind;
  title: string;
  publisher: string;
  url: string | null;
  date: string | null;
  /** P60-2 1-4 배치도가 고시보다 앞선 안일 수 있음(카드 출처 줄에 한 줄) */
  pre_notice?: boolean;
}

/** P60-2 D231 층 높이를 어떻게 정했나: 고시 최고 높이 ÷ 최고 층수 · 기록 값 · 기본 3.0m */
export type FloorHeightBasis = 'notice_height' | 'record' | 'default';

export interface MassingBuildingProps {
  /** 사업 id/동 id(promoteId) */
  fid: string;
  project_id: string;
  /** 기록 안 id(임시 번호 "u1" 등 — 화면에 쓰지 않는다, P61-1 2-2) */
  id: string;
  /** P61-1 화면에 보일 이름("101", "어린이집"). 없으면 동 번호 확인 전·부대시설 문구 */
  label?: string;
  part: MassingPart;
  floors: number;
  floors_source: FloorsSource;
  base_floors: number;
  /** (base_floors + floors) × floor_height_m */
  height: number;
  /** base_floors × floor_height_m */
  base_height: number;
}

export interface MassingFile {
  type: 'FeatureCollection';
  project: string;
  lod: MassingLod;
  /** P61-1 D234 */
  plan_stage: PlanStage;
  status: 'draft' | 'confirmed';
  confirmed: boolean;
  traced_by: string;
  traced_on: string;
  floor_height_m: number;
  floor_height_basis: FloorHeightBasis;
  /** P63-2d households: 고시 계획 세대수(기록 notice.households, 없으면 null) — 카드 "고시(…)보다 낮은 이전 안" 문구가 읽는다 */
  notice: { max_floors: number | null; max_height_m: number | null; building_count: number | null; households?: number | null };
  /** 위치 맞추기 결과(변환 종류·오차 m) */
  georef: { transform: 'similarity' | 'affine'; rms_m: number; points: number };
  sources: MassingSourceOut[];
  /** 계획 보기에서 숨길 구역 안 지금 건물 id(바닥의 절반 이상이 구역 안, stale 제외) */
  hide_existing: string[];
  /** [서, 남, 동, 북] — 화면에 들어왔는지 볼 때 */
  bbox: [number, number, number, number];
  features: { type: 'Feature'; properties: MassingBuildingProps; geometry: { type: 'Polygon'; coordinates: number[][][] } }[];
}

export interface MassingIndexEntry {
  project: string;
  lod: MassingLod;
  /** P61-1 D234 */
  plan_stage: PlanStage;
  confirmed: boolean;
  building_count: number;
  tower_count: number;
  max_floors: number | null;
  /** 층수 출처별 동 수 */
  floors_by_source: Record<FloorsSource, number>;
  bbox: [number, number, number, number];
  sources: { title: string; url: string | null }[];
}

export interface MassingIndex {
  projects: MassingIndexEntry[];
}

export const MASSING_URLS = {
  index: '/data/massing/index.json',
  file: (project: string) => `/data/massing/${project}.json`,
} as const;
/** 화면 검사 가상 예시 모드(build:review만) — 실제와 섞지 않는다 */
export const MASSING_FIXTURE_URLS = {
  index: '/data/massing/index.fixture.json',
  file: (project: string) => `/data/massing/${project}.fixture.json`,
} as const;
