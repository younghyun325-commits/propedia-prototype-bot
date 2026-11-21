/**
 * P37 미래 사업 상수(작은 파일 — 지도 셸이 늘 읽는다). 레이어 정의·불러오기·카드는 지연 로드 묶음(future/FutureLayer.tsx·FutureCard.tsx)에 있다.
 * 레이어 표·불러오기 규칙·철거 흐리게 방법·카드 구조·가상 예시 모드: docs/plan/P37-future-view.md
 */
export const FUTURE_VIEWS = ['now', 'plan'] as const
export type FutureView = (typeof FUTURE_VIEWS)[number]
export const FUTURE_VIEW_LABEL: Record<FutureView, string> = { now: '지금', plan: '계획대로 지어지면' }

/** 미래 덩어리·구역 소스(promoteId 'fid' — 사업 id 또는 사업 id/동 id) */
export const FUTURE_SOURCE = 'future'
export const FUTURE_LAYERS = {
  /** A·B 덩어리(3D + 계획 보기) */
  fill: 'future-fill',
  /** 구역 경계(A)·동 바닥(B) 점선(계획 보기, 2D·3D) */
  outline: 'future-outline',
  /** 사업마다 라벨 하나(계획 보기). 지도 라벨은 HTML 마커(P28) — 이 이름은 마커의 data-testid */
  label: 'future-label',
} as const
/** 철거될 지금 건물(사람이 확인한 demolish만, 계획 보기 + 3D) — 지금 건물 소스 'bld'를 같이 쓴다 */
export const BLD_DEMOLISH = 'bld-demolish'

/** 계획 보기 고지(닫기 없음) */
export const FUTURE_NOTICE = '계획은 바뀔 수 있어요. 정확한 내용은 원문에서 확인하세요.'
export const REVIEW_PENDING_BADGE = '검토 전 자료 포함'

/** 근거 수준 배지와 뜻 */
export const PRECISION_LABEL = { A: '계획 범위', B: '동 배치' } as const
export const PRECISION_HELP = { A: '건물 배치는 아직 정해지지 않았어요', B: '배치도 기준이에요. 바뀔 수 있어요' } as const
export const PENDING_LABEL = '자료 대기'

/** "1km 안" 거리 기준(새 결정 2: 단지 대표점 → 구역 경계 최단 거리, 안이면 0m) */
export const NEARBY_M = 1000
export const NEARBY_BASIS = '단지 중심에서 구역 경계까지'

/** 범례 줄 */
export const LEGEND_FUTURE = '미래(계획)'
export const LEGEND_DEMOLISH = '철거 예정(확인된 것만)'
/** 층고 숫자는 코드에 쓰지 않고 빌드 결과(future-projects.json floor_height_rule = rules.yaml future.floor_height_m)에서 읽는다 */
export const legendFutureNote = (floorHeightM: number | null): string =>
  `계획 숫자는 고시 기준이에요. 층수만 있으면 층고 ${floorHeightM ?? '(규칙 값 없음)'}m로 높이를 정했어요(확인 전).`
export const FLOOR_HEIGHT_RULE_KEY = 'future.floor_height_m'

/** 가상 예시 모드 카드 띠 */
export const FIXTURE_BANNER = '가상 예시 — 화면 검사용'

/** 이 앱 지금 지도 사업 레이어(propedia_projects)를 가리키는 도형 출처(새 결정 4: 같은 곳이면 그 사업 카드에 '미래 모습' 섹션) */
export const EXISTING_PROJECTS_SOURCE = 'existing-layer:propedia_projects'

export const FUTURE_URLS = {
  projects: '/data/gangnam/future-projects.json',
  buildings: '/data/gangnam/future-buildings.geojson',
  feed: '/data/gangnam/gosi-feed-inbox.json',
} as const
/** P37 F 화면 검사 전용(build:review만, 배포 빌드에서는 이 분기가 묶음에서 빠진다) */
const FIXTURE_URLS = {
  projects: '/data/gangnam/future-projects.fixture.json',
  buildings: '/data/gangnam/future-buildings.fixture.geojson',
  feed: '/data/gangnam/gosi-feed-inbox.fixture.json',
} as const
/** 화면 검사에서 "실제 자료 0건" 모양을 찍을 때만(가상 예시 모드 빌드 안에서만 읽음) */
const REVIEW_REAL_KEY = 'propedia-review-real-future'

/** 가상 예시 모드가 켜져 있는가(배포 빌드는 늘 false) */
export function futureFixtureMode(): boolean {
  if (!__FUTURE_FIXTURE__) return false
  try {
    return localStorage.getItem(REVIEW_REAL_KEY) !== '1'
  } catch {
    return true
  }
}

export function futureUrls(): { projects: string; buildings: string; feed: string } {
  if (__FUTURE_FIXTURE__ && futureFixtureMode()) return FIXTURE_URLS
  return FUTURE_URLS
}
