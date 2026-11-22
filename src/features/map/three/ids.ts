/**
 * P35 3D 건물 상수(작은 파일 — 지도 셸이 늘 읽는다). 레이어 정의·불러오기·조명은 지연 로드 묶음(three/Buildings3D.tsx)에 있다.
 * 레이어 표·불러오기 규칙·대체 규칙: docs/plan/P35-3d.md
 */
export type MapView3d = '2d' | '3d'

/** 모든 동 건물을 한 소스에 합친다(불러올 때 bjd 속성을 붙임). promoteId 'id'로 단지 건물 색을 feature-state에 넣는다 */
export const BLD_SOURCE = 'bld'

/** MapLibre는 3D 건물 투명도를 레이어 단위로만 준다 → 대상별로 레이어를 나눈다(D-2) */
export const BLD_LAYERS = {
  /** 높이 자료 없음(height_basis 'none'): 높이 0 바닥 면 */
  flat: 'bld-flat',
  /** 고른 동의 일반 건물 */
  existing: 'bld-existing',
  /** 인접 동 건물 전부(흐리게) */
  context: 'bld-context',
  /** 고른 동의 단지 건물(색 기준에 따라 신호등 또는 나이 색) */
  complex: 'bld-complex',
  /** 고른 단지 건물 바닥 굵은 테두리 */
  selected: 'bld-selected-line',
} as const
export const BLD_LAYER_IDS = [BLD_LAYERS.flat, BLD_LAYERS.existing, BLD_LAYERS.context, BLD_LAYERS.complex, BLD_LAYERS.selected] as const
/** 눌렀을 때 건물을 찾는 레이어(선 레이어 제외) */
export const BLD_HIT_LAYERS = [BLD_LAYERS.complex, BLD_LAYERS.existing, BLD_LAYERS.flat] as const

/** 이 줌 미만에서는 건물을 그리지 않는다 */
export const BLD_MIN_ZOOM = 14.5

/** 3D로 바꿀 때 카메라(C-2). 줌이 minZoom보다 작으면 minZoom으로 */
export const VIEW_3D_CAMERA = { pitch: 60, bearing: -20, minZoom: 15, duration: 600 } as const
/** 3D 최대 기울기 */
export const MAX_PITCH_3D = 70
/** 첫 3D 그림이 이보다 오래 걸리면 2D로 돌아간다(F-2) */
export const SLOW_3D_MS = 3000

/** performance.mark 이름(F-1): 3D 버튼 클릭 → 첫 idle */
export const PERF_3D_START = 'propedia-3d-start'
export const PERF_3D_IDLE = 'propedia-3d-idle'
export const PERF_3D_MEASURE = 'propedia-3d-click-to-idle'

export const VIEW_LABEL: Record<MapView3d, string> = { '2d': '2D', '3d': '3D' }
export const NORTH_UP_LABEL = '북쪽이 위로'
/** P39 F-3 강남구 전체에서 비활성 3D 버튼 안내(3D는 동 범위에서만) */
export const VIEW_3D_SCOPE_HINT = '동을 고르면 3D로 볼 수 있어요'
/** P42h 건물 목록 파일이 없을 때(배포본, H-54 확인 전) 비활성 3D 버튼 안내 */
export const VIEW_3D_NO_DATA_HINT = '입체 건물 자료를 준비 중이에요.'
export const BUILDINGS_PREPARING = '3D 건물 자료 준비 중'
export const SLOW_FALLBACK_TEXT = '이 기기에서는 2D로 볼게요'
export const SLOW_FORCE_TEXT = '그래도 3D로 보기'
export const SLOW_ASK_TEXT = '이 기기에서는 3D가 느렸어요. 3D로 볼까요?'
export const SLOW_ASK_YES = '3D로 보기'

/** 건물 레이어를 넣을 자리: 동 흐림 덮개 위, 선(동 경계·통학구역·핀·라벨) 아래(D-2 레이어 순서).
 *  P37: 미래 덩어리(future-fill)가 먼저 들어가 있으면 그 아래(지금 건물 → 철거 표시 → 미래 덩어리 → 선 순서) */
export const BLD_BEFORE = ['future-fill', 'focus-dong-line', 'app-zone-line'] as const

/** E-2 범례 '3D 건물' 줄 */
export const LEGEND_3D_TITLE = '3D 건물'
export const LEGEND_3D_NOTE =
  '높이는 건축물대장·GIS건물통합정보 기준이고, 없는 건물은 층수로 추정했어요. 단지가 아닌 곳에는 철거된 옛 건물이 남아 있을 수 있어요.'
