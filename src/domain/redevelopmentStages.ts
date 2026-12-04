/**
 * DS5-4 A(D492) 정비사업 단계 표 한 곳 `redevelopmentStages` — 원자료(서울 열린데이터광장 OA-22856 "서울시 정비사업 추진현황")의
 * '사업추진단계' 이름 → 쉬운 이름 → 순서 번호(8칸 막대 자리) → 그 단계 날짜가 적힌 원자료 열.
 * 원자료에 이 표에 없는 단계 이름이 나오면 build:redev가 실패하고 그 이름을 출력한다(tests/ds5-4).
 * '건축심의'는 지시의 8단계에 없는 원자료 단계라 조합 설립(3)과 사업 허가(4) 사이 — 막대는 3칸까지 채우고 이름은 그대로 보인다(D492).
 */

/** 지도 '개발 계획' 레이어 파일(build:redev — 켤 때만 받음) */
export const REDEV_GEOJSON_PATH = '/data/gangnam/redev/projects.geojson';
/** DS12-C C1(D598) 개발 계획 패널 자료(build:redev — 패널을 열 때만 받음) */
export const REDEV_PLANS_PATH = '/data/gangnam/redev/plans.json';

/** 8칸 막대 이름(순서 1~8) */
export const REDEV_BAR = ['구역 지정', '추진위 승인', '조합 설립', '사업 허가', '분양 계획 확정', '이주·철거', '공사 시작', '완공'] as const;

export interface RedevStage {
  /** 원자료 '사업추진단계' 값 */
  source: string;
  /** 안정된 코드(화면 설명·시험이 쓰는 키) */
  code: 'zone' | 'committee' | 'union' | 'design_review' | 'project_ok' | 'mgmt_plan' | 'relocation' | 'construction' | 'done';
  /** 화면에 쓰는 쉬운 이름 */
  plain: string;
  /** 막대에서 채울 칸 수(1~8) */
  bar: number;
  /** 그 단계 날짜가 있는 원자료 열(엑셀 열 글자, 최초 날짜) — 완공은 원자료에 열이 없음 */
  dateCol: string | null;
}

export const REDEV_STAGES: readonly RedevStage[] = [
  { source: '구역지정', code: 'zone', plain: '구역 지정', bar: 1, dateCol: 'L' },
  { source: '추진위', code: 'committee', plain: '추진위 승인', bar: 2, dateCol: 'N' },
  { source: '조합설립', code: 'union', plain: '조합 설립', bar: 3, dateCol: 'O' },
  { source: '건축심의', code: 'design_review', plain: '건축 심의', bar: 3, dateCol: 'P' },
  { source: '사업시행', code: 'project_ok', plain: '사업 허가', bar: 4, dateCol: 'Q' },
  { source: '관리처분', code: 'mgmt_plan', plain: '분양 계획 확정', bar: 5, dateCol: 'S' },
  { source: '이주', code: 'relocation', plain: '이주·철거', bar: 6, dateCol: 'U' },
  { source: '착공', code: 'construction', plain: '공사 시작', bar: 7, dateCol: 'W' },
  { source: '준공', code: 'done', plain: '완공', bar: 8, dateCol: null },
];

export type RedevStageCode = RedevStage['code'];

export const stageBySource = (name: string): RedevStage | null => REDEV_STAGES.find((s) => s.source === name.trim()) ?? null;
export const stageByCode = (code: string): RedevStage | null => REDEV_STAGES.find((s) => s.code === code) ?? null;

/** 원자료 '사업유형' → 쉬운 종류 이름(모르면 '정비사업') */
export function redevKindOf(type: string): '재건축' | '재개발' | '정비사업' {
  if (type.includes('재건축')) return '재건축';
  if (type.includes('재개발')) return '재개발';
  return '정비사업';
}
