/**
 * P13 S13 동네 지도 화면 틀(원본 web/src/app/App.tsx를 이 앱 본문 안으로). 원본 상단 바(TopBar)는 쓰지 않는다.
 * - 위: 동 바꾸기 칩(14개 동, 가로 스크롤) · 오른쪽 위: 배경 지도 전환·3D(MapControls)
 * - 좌측 패널 320px(이 동·레이어·사업·고시), 인스펙터 400px(오른쪽)
 * - 반응형(P14 A-1, 지도 영역 폭): wide ≥ 1100 / mid 760~1099 좌측 접을 수 있음·인스펙터는 고를 때만 겹침 / narrow < 760 하단 시트
 * 지도 스타일은 .map-scope 아래에만(map.css). 상태는 store(useMapStore, URL sel·c·z·layers·base) + appLayer(화면 메모리).
 */
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import './map.css'
import { UI } from './copy/ui'
import { IconRail } from './panel/IconRail'
import { LeftPanel } from './panel/LeftPanel'
import { BottomSheet, sheetHeight, type SheetSnap, type SheetTab } from './ui/BottomSheet'
import { mapAreaViewport, type Viewport } from './ui/useViewport'
import { useMapStore } from './state/useMapStore'
import { useUrlSync } from './state/useUrlSync'
import { useAutoLayers } from './state/useAutoLayers'
import { focusComplex } from './state/focusComplex'
import { setSearchFocusHandler } from '../../lib/mapFocusBridge'
import { useAppLayer } from './state/appLayer'
import { GlassPanel } from './ui/GlassPanel'
import {
  MAP_CHIPS_H,
  MAP_GAP,
  MAP_INSPECTOR_BAR_W,
  MAP_RAIL_W,
  MAP_REG_CHIPS_H,
  MAP_TOP_STACK_MERGE_PX,
  mapControlShift,
  mapLayout,
  type Insets,
} from './map/insets'
import { RegulationChips } from './panel/RegulationChips'
import { PanelRightClose, PanelRightOpen } from 'lucide-react'
import { ResizeHandle } from '../../components/ResizablePanel'
import { PANEL_LIMITS, useUiPrefs } from '../../store/uiPrefs'
import { useDashMode } from '../../lib/dashMode'

const MapView = lazy(() => import('./map/MapView'))
const Inspector = lazy(() => import('./inspector/Inspector'))
const EvidenceModal = lazy(() => import('./ui/EvidenceModal'))

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: 1 } } })

const GAP = MAP_GAP
const CHIPS_H = MAP_CHIPS_H
// P28 좌측 패널·인스펙터 너비는 uiPrefs(기본 320·400, 220~480·300~640)
const RAIL_W = MAP_RAIL_W

/** 지도 화면 넓이 단계(P14 A-1): 지도 영역 폭(본문 폭) 하나로 정한다 */
export function mapViewport(boxWidth: number): Viewport {
  return mapAreaViewport(boxWidth)
}

/** 지도 여백(값이 같으면 같은 객체 — 지도가 여백 바뀔 때만 움직이게) */
function useInsets(top: number, bottom: number, left: number, right: number): Insets {
  return useMemo(() => ({ top, bottom, left, right }), [top, bottom, left, right])
}

/** P31 지도 위 줄 높이·배경 지도 버튼 비킴(CSS 변수) */
function rootVars(stackH: number, ctrlShift: number): CSSProperties {
  return { '--map-top-stack': `${stackH}px`, '--map-ctrl-shift': `${ctrlShift}px` } as CSSProperties
}

function DongChips({ style }: { style?: CSSProperties }) {
  const dongs = useAppLayer((s) => s.dongs)
  const bjd = useAppLayer((s) => s.bjd)
  const setBjd = useAppLayer((s) => s.setBjd)
  return (
    <GlassPanel
      as="nav"
      aria-label="법정동 바꾸기"
      data-testid="dong-chips"
      className="relative flex min-w-0 items-center gap-1 overflow-x-auto px-2"
      style={{ height: CHIPS_H, ...style }}
    >
      {dongs.map((d) => (
        <button
          key={d.bjd_code}
          type="button"
          aria-pressed={bjd === d.bjd_code}
          data-bjd={d.bjd_code}
          onClick={() => setBjd(d.bjd_code)}
          className={`h-7 shrink-0 whitespace-nowrap rounded-full px-3 text-xs ${bjd === d.bjd_code ? 'bg-brand-indigo font-semibold text-white' : 'text-ink hover:bg-white/80'}`}
        >
          {d.name}
        </button>
      ))}
    </GlassPanel>
  )
}

/** P38 C-2 대시보드 지도 위 왼쪽 위 작은 카드(첫 방문 안내). 높이를 재서 신호등 범례가 그 아래에서 시작하게 한다(겹침 0) */
function DashOverlay({ top, left, children }: { top: number; left: number; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const on = () => useAppLayer.setState({ dashOverlayH: el.offsetHeight })
    on()
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(on)
    ro?.observe(el)
    return () => {
      ro?.disconnect()
      useAppLayer.setState({ dashOverlayH: 0 })
    }
  }, [])
  return (
    <div ref={ref} className="absolute z-10 w-[260px] max-w-[calc(100%-16px)]" style={{ top, left }} data-testid="dash-overlay">
      {children}
    </div>
  )
}

function Shell() {
  useUrlSync()
  const s = useMapStore()
  const rootRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 1280, h: 600 })
  // P14 A-1: 이 앱 사이드바 안 본문이라 넓이 단계는 지도 영역 폭으로
  const vp = mapViewport(box.w)
  const mid = vp === 'mid'
  const narrow = vp === 'narrow'
  useEffect(() => {
    // P13: '이 동' 탭이 기본이라 mid에서도 펼쳐 둔다(접으면 아이콘 줄). narrow는 하단 시트
    // P28: 접어 둔 좌측 패널(uiPrefs collapsed.mapLeft)은 접힌 채로
    useMapStore.setState({ leftOpen: vp !== 'narrow' && !useUiPrefs.getState().collapsed.mapLeft })
  }, [vp])
  useEffect(() => {
    const el = rootRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const [sheet, setSheet] = useState<{ snap: SheetSnap; tab: SheetTab }>({ snap: 'collapsed', tab: 'dong' })
  const selKey = s.selected ? `${s.selected.kind}:${s.selected.id}` : s.parcel.status !== 'idle' ? 'parcel' : ''
  useEffect(() => {
    if (narrow && selKey) setSheet((v) => ({ tab: 'info', snap: v.snap === 'collapsed' ? 'half' : v.snap }))
  }, [narrow, selKey])

  // P31 C-6 지도 위 줄: ① 조건 칩 바 ② 동 칩 ③ 규제 칩(P30). 좌측 패널·인스펙터는 위 줄들의 실제 높이(ResizeObserver) 아래에서 시작한다.
  // 세 줄 높이 합이 MAP_TOP_STACK_MERGE_PX(150)를 넘으면 규제 칩을 동 칩 줄 오른쪽 끝으로 합친다(한 번 클릭 → 인스펙터는 그대로)
  // P38 대시보드: 조건 칩 바는 상단 바 '내 조건'으로, 규제 칩은 상단 바 짧은 칩으로 옮겨 지도 위에는 동 칩 한 줄만
  // P40 A-2(0-C 3): 대시보드는 동 칩 줄도 그리지 않는다(동은 '동별' 탭 줄·동 배지로 고른다). 지도 위 줄이 비어 패널은 GAP에서 시작
  const dash = useDashMode()
  // P48 B-2·B-3 대시보드: 단지를 고르면 관련 레이어 켜기·해제하면 되돌리기(옛 흐름 S13은 그대로)
  useAutoLayers(dash)
  // P48 D130 검색 결과("지도에서 보기") → 대시보드 지도가 떠 있으면 단지 고르는 길 하나로
  useEffect(() => {
    if (!dash) return
    setSearchFocusHandler((id) => focusComplex(id, { from: 'search' }))
    return () => setSearchFocusHandler(null)
  }, [dash])
  const conditionBar = useAppLayer((st) => (dash ? null : st.conditionBar))
  const dashOverlay = useAppLayer((st) => st.dashOverlay)
  const stackRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const [stack, setStack] = useState<{ h: number; bar: number }>({ h: CHIPS_H + GAP + MAP_REG_CHIPS_H, bar: 0 })
  useEffect(() => {
    const el = stackRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const on = () => {
      const h = el.offsetHeight
      const bar = barRef.current?.offsetHeight ?? 0
      setStack((v) => (v.h === h && v.bar === bar ? v : { h, bar }))
    }
    on()
    const ro = new ResizeObserver(on)
    ro.observe(el)
    if (barRef.current) ro.observe(barRef.current)
    return () => ro.disconnect()
  }, [conditionBar])
  const merged = !dash && stack.bar + CHIPS_H + MAP_REG_CHIPS_H > MAP_TOP_STACK_MERGE_PX
  const sideTop = dash ? GAP : GAP + stack.h + GAP
  const sheetH = sheetHeight(sheet.snap, box.h - sideTop)
  const sideBottom = narrow ? sheetH : GAP
  const showInspector = !narrow && s.rightOpen && (!mid || !!selKey)

  // P28 패널 너비(uiPrefs, 지도 화면 종류)·인스펙터 접힘. 끄는 동안은 live 너비로 그리고, 지도 여백(insets)은 놓을 때 저장된 너비로 한 번 바꾼다
  const prefs = useUiPrefs()
  const [live, setLive] = useState<{ mapLeft?: number; mapRight?: number }>({})
  const inspectorCollapsed = prefs.collapsed.mapRight
  // 새로 고르면 접힌 인스펙터를 편다(고른 것이 안 보이지 않게)
  useEffect(() => {
    if (selKey && useUiPrefs.getState().collapsed.mapRight) useUiPrefs.getState().setCollapsed('mapRight', false)
  }, [selKey])
  // 좌측 패널 접힘은 지도 store(leftOpen)가 그린다. 넓이 단계가 바뀔 때 저장된 접힘을 다시 맞추고, 바뀌면 저장한다
  useEffect(() => {
    if (!narrow) prefs.setCollapsed('mapLeft', !s.leftOpen)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.leftOpen])
  // P38 F-3 대시보드 mid(지도 760~1099px, 900px 창)에서 인스펙터가 펼쳐지면 좌측 패널은 아이콘 줄로(지도 버튼 묶음이 들어갈 자리를 만든다).
  // 화면에서만 바꾸고 저장된 접힘(uiPrefs)은 그대로 — 인스펙터를 닫으면 다시 펼쳐진다
  const leftShown = s.leftOpen && !(dash && mid && showInspector && !inspectorCollapsed)
  const layoutBase = { boxW: box.w, vp, leftOpen: leftShown, inspectorShown: showInspector, inspectorCollapsed, sideTop, sideBottom }
  const drawn = mapLayout({ ...layoutBase, leftW: live.mapLeft ?? prefs.widths.mapLeft, rightW: live.mapRight ?? prefs.widths.mapRight })
  const committed = mapLayout({ ...layoutBase, leftW: prefs.widths.mapLeft, rightW: prefs.widths.mapRight })
  const insets = useInsets(committed.insets.top, committed.insets.bottom, committed.insets.left, committed.insets.right)
  const onWidth = (k: 'mapLeft' | 'mapRight') => (w: number, final: boolean) => {
    if (final) {
      prefs.setWidth(k, w)
      setLive((v) => ({ ...v, [k]: undefined }))
    } else setLive((v) => ({ ...v, [k]: w }))
  }
  const LEFT_W = drawn.leftW
  const RIGHT_W = drawn.rightW
  // P31 C-7 배경 지도 버튼이 인스펙터·접기 버튼을 피한다(MapControls가 right에 더함)
  const ctrlShift = mapControlShift({ vp, inspectorShown: showInspector, inspectorCollapsed, rightW: RIGHT_W })
  const sideHeight = { top: sideTop, bottom: sideBottom, height: 'auto' }

  return (
    <div
      ref={rootRef}
      className={`map-scope relative h-full w-full overflow-hidden text-sm ${s.mapMoving ? 'map-moving' : ''}`}
      data-viewport={vp}
      data-testid="map-screen"
      data-top-merged={merged ? 'true' : 'false'}
      style={rootVars(stack.h, ctrlShift)}
    >
      <Suspense fallback={<div className="map-loading absolute inset-0" data-testid="map-loading" aria-hidden="true" />}>
        <MapView insets={insets} />
      </Suspense>
      <div
        ref={stackRef}
        className="pointer-events-none absolute flex flex-col"
        style={{ top: GAP, left: GAP, right: GAP, gap: GAP }}
        data-testid="map-top-stack"
      >
        {conditionBar && (
          <div ref={barRef} className="pointer-events-auto" data-testid="map-condition-bar">
            {conditionBar}
          </div>
        )}
        {merged ? (
          <div className="pointer-events-auto flex min-w-0 items-stretch" style={{ gap: GAP }}>
            <DongChips style={{ flex: '1 1 auto' }} />
            <RegulationChips style={{ position: 'relative', height: CHIPS_H, flex: '0 1 50%', minWidth: 0 }} />
          </div>
        ) : (
          <>
            {!dash && (
              <div className="pointer-events-auto">
                <DongChips />
              </div>
            )}
            {!dash && (
              <div className="pointer-events-auto">
                <RegulationChips style={{ position: 'relative', height: MAP_REG_CHIPS_H }} />
              </div>
            )}
          </>
        )}
      </div>
      {dash && dashOverlay && <DashOverlay top={committed.insets.top + 8} left={committed.insets.left + 8}>{dashOverlay}</DashOverlay>}
      {!narrow && leftShown && (
        <>
          <LeftPanel collapsible style={{ top: sideTop, bottom: sideBottom, left: GAP, width: LEFT_W }} />
          <ResizeHandle
            side="left"
            width={LEFT_W}
            min={PANEL_LIMITS.mapLeft.min}
            max={PANEL_LIMITS.mapLeft.max}
            defaultWidth={PANEL_LIMITS.mapLeft.def}
            onWidth={onWidth('mapLeft')}
            onCollapsedChange={() => useMapStore.getState().toggleLeft()}
            label="왼쪽 패널 너비"
            controls="map-left-panel"
            testId="resize-map-left"
            style={{ ...sideHeight, left: GAP + LEFT_W - 4 }}
          />
        </>
      )}
      {!narrow && !leftShown && <IconRail style={{ top: sideTop, left: GAP, width: RAIL_W }} />}
      {showInspector && inspectorCollapsed && (
        <GlassPanel as="aside" data-testid="inspector-collapsed" aria-label={UI.inspector.title} className="absolute flex flex-col items-center py-2"
          style={{ top: sideTop, bottom: sideBottom, right: GAP, width: MAP_INSPECTOR_BAR_W }}>
          <button
            type="button"
            data-testid="inspector-expand"
            onClick={() => prefs.setCollapsed('mapRight', false)}
            aria-label="인스펙터 펼치기"
            title="인스펙터 펼치기"
            className="inline-flex h-8 w-8 items-center justify-center rounded-control text-ink-muted hover:bg-white/80"
          >
            <PanelRightOpen size={18} aria-hidden="true" />
          </button>
        </GlassPanel>
      )}
      {showInspector && !inspectorCollapsed && (
        <>
          <Suspense
            fallback={
              <GlassPanel as="aside" id="map-inspector" data-testid="right-panel" aria-label={UI.inspector.title} aria-busy="true" className="absolute"
                style={{ top: sideTop, bottom: sideBottom, right: GAP, width: RIGHT_W }} />
            }
          >
            <Inspector style={{ top: sideTop, bottom: sideBottom, right: GAP, width: RIGHT_W }} />
          </Suspense>
          <ResizeHandle
            side="right"
            width={RIGHT_W}
            min={PANEL_LIMITS.mapRight.min}
            max={PANEL_LIMITS.mapRight.max}
            defaultWidth={PANEL_LIMITS.mapRight.def}
            collapsed={false}
            onWidth={onWidth('mapRight')}
            onCollapsedChange={(c) => prefs.setCollapsed('mapRight', c)}
            label="인스펙터 너비"
            controls="map-inspector"
            testId="resize-map-right"
            style={{ ...sideHeight, right: GAP + RIGHT_W - 4 }}
          />
          <button
            type="button"
            data-testid="inspector-collapse"
            onClick={() => prefs.setCollapsed('mapRight', true)}
            aria-label="인스펙터 접기"
            title="인스펙터 접기"
            className="glass absolute inline-flex h-8 w-8 items-center justify-center rounded-control text-ink-muted hover:bg-white/80"
            style={{ top: sideTop, right: GAP + RIGHT_W + 6 }}
          >
            <PanelRightClose size={16} aria-hidden="true" />
          </button>
        </>
      )}
      {narrow && (
        <BottomSheet
          style={{ left: 0, right: 0, bottom: 0, height: sheetH }}
          snap={sheet.snap}
          tab={sheet.tab}
          onSnap={(snap) => setSheet((v) => ({ ...v, snap }))}
          onTab={(tab) => setSheet((v) => ({ ...v, tab }))}
        />
      )}
      {s.evidence && (
        <Suspense fallback={null}>
          <EvidenceModal />
        </Suspense>
      )}
      {/* 툴팁·모달 포털(원본 #portal-root): 지도 스타일이 적용되도록 .map-scope 안, 글래스 밖 */}
      <div id="portal-root" className="map-scope" />
    </div>
  )
}

/** S13 본문. initialSearch = 들어올 때 주소(sel·c·z·layers·base를 store에 다시 맞춘다) */
export default function MapScreen({ initialSearch }: { initialSearch: string }) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    useMapStore.getState().resetFromUrl(initialSearch)
    setReady(true)
    // 처음 들어올 때만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return <QueryClientProvider client={queryClient}>{ready ? <Shell /> : null}</QueryClientProvider>
}
