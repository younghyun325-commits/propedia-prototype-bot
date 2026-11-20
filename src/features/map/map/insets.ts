import { fitPanels } from '../../../lib/panelLayout'
import { PANEL_LIMITS } from '../../../store/uiPrefs'
import type { Viewport } from '../ui/useViewport'

/** 지도 위에서 패널이 가리지 않는 영역의 여백(px) */
export type Insets = { top: number; right: number; bottom: number; left: number }

/** P13 배치 상수(MapScreen) */
export const MAP_GAP = 12
export const MAP_CHIPS_H = 40
/** P30 E-1 규제 칩 줄(동 칩 줄 아래 전체 폭). 좌측 패널·인스펙터는 그 아래에서 시작한다 */
export const MAP_REG_CHIPS_H = 36
/** 접힌 좌측 패널의 아이콘 줄 */
export const MAP_RAIL_W = 52
/** P28 접힌 인스펙터 막대 */
export const MAP_INSPECTOR_BAR_W = 40
/** 가려지지 않은 지도 영역의 최소 폭 */
export const MAP_MIN_OPEN_W = 400

export interface MapLayoutInput {
  /** 지도 영역(본문) 폭·높이 */
  boxW: number
  vp: Viewport
  /** 좌측 패널이 펼쳐져 있는지(store leftOpen) */
  leftOpen: boolean
  /** 저장된(또는 끄는 중인) 좌측 패널·인스펙터 너비 */
  leftW: number
  rightW: number
  /** 인스펙터를 그리는지(wide는 늘, mid는 고른 것이 있을 때) */
  inspectorShown: boolean
  /** P28 인스펙터를 접었는지(접으면 40px 막대) */
  inspectorCollapsed: boolean
  sideTop: number
  sideBottom: number
}

export interface MapLayout {
  /** 화면에 그릴 좌측 패널·인스펙터 너비(가려지지 않은 영역이 400px보다 좁아지면 인스펙터부터 줄인 값) */
  leftW: number
  rightW: number
  insets: Insets
}

/**
 * P28 패널 너비·접힘 → 그릴 너비와 지도 여백(insets, 순수 함수).
 * 패널은 지도 위에 겹쳐 있어 지도 캔버스 크기는 그대로이고, 가려진 영역만 insets로 알린다(fitBounds padding·컨트롤 위치).
 * mid(760~1099)의 인스펙터는 고를 때만 겹쳐 뜨므로 지금처럼 여백에 넣지 않는다. narrow(< 760)는 하단 시트.
 */
export function mapLayout(x: MapLayoutInput): MapLayout {
  const G = MAP_GAP
  const narrow = x.vp === 'narrow'
  const mid = x.vp === 'mid'
  const leftPanel = !narrow && x.leftOpen
  // 접으면 아이콘 줄(P28: wide에서도 접을 수 있음)
  const leftOccupied = leftPanel ? x.leftW : !narrow && !x.leftOpen ? MAP_RAIL_W : 0
  const rightPanel = !narrow && x.inspectorShown
  if (mid && rightPanel) {
    // mid: 인스펙터는 고를 때만 지도 위에 떠서 좌측 패널을 줄이지 않는다. 지도 영역 안에 들어오게만 자른다
    const leftOnly = mapLayout({ ...x, inspectorShown: false })
    const room = x.boxW - leftOnly.insets.left - 2 * G
    return { ...leftOnly, rightW: x.inspectorCollapsed ? x.rightW : Math.max(PANEL_LIMITS.mapRight.min, Math.min(x.rightW, room)) }
  }
  const rightOccupied = rightPanel ? (x.inspectorCollapsed ? MAP_INSPECTOR_BAR_W : x.rightW) : 0
  const extra = (leftOccupied ? 2 * G : G) + (rightOccupied ? 2 * G : G)
  const fit = fitPanels({
    available: x.boxW,
    left: leftOccupied,
    right: rightOccupied,
    leftMin: leftPanel ? PANEL_LIMITS.mapLeft.min : leftOccupied,
    rightMin: rightPanel && !x.inspectorCollapsed ? PANEL_LIMITS.mapRight.min : rightOccupied,
    leftResizable: leftPanel,
    rightResizable: rightPanel && !x.inspectorCollapsed,
    minContent: MAP_MIN_OPEN_W,
    extra,
  })
  const rightCountsInInsets = rightPanel
  return {
    leftW: leftPanel ? fit.left : x.leftW,
    rightW: rightPanel && !x.inspectorCollapsed ? fit.right : x.rightW,
    insets: {
      top: x.sideTop,
      bottom: narrow ? x.sideBottom + G : x.sideBottom + 36,
      left: narrow ? G : leftOccupied ? G + fit.left + G : G,
      right: rightCountsInInsets ? G + fit.right + G : G,
    },
  }
}
