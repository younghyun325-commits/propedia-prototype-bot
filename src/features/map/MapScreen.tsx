/**
 * P13 S13 동네 지도 화면 틀(원본 web/src/app/App.tsx를 이 앱 본문 안으로). 원본 상단 바(TopBar)는 쓰지 않는다.
 * - 위: 동 바꾸기 칩(14개 동, 가로 스크롤) · 오른쪽 위: 배경 지도 전환·3D(MapControls)
 * - 좌측 패널 320px(이 동·레이어·사업·고시), 인스펙터 400px(오른쪽)
 * - 반응형(원본 규칙, 창 폭): wide ≥ 1280 / mid 1024~1279 좌측 접힘(아이콘 줄)·인스펙터 겹침 / narrow < 1024 하단 시트
 * 지도 스타일은 .map-scope 아래에만(map.css). 상태는 store(useMapStore, URL sel·c·z·layers·base) + appLayer(화면 메모리).
 */
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import './map.css'
import { UI } from './copy/ui'
import { IconRail } from './panel/IconRail'
import { LeftPanel } from './panel/LeftPanel'
import { BottomSheet, sheetHeight, type SheetSnap, type SheetTab } from './ui/BottomSheet'
import { useViewport, WIDE_MIN, type Viewport } from './ui/useViewport'
import { useMapStore } from './state/useMapStore'
import { useUrlSync } from './state/useUrlSync'
import { useAppLayer } from './state/appLayer'
import { GlassPanel } from './ui/GlassPanel'
import type { Insets } from './map/insets'

const MapView = lazy(() => import('./map/MapView'))
const Inspector = lazy(() => import('./inspector/Inspector'))
const EvidenceModal = lazy(() => import('./ui/EvidenceModal'))

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: 1 } } })

const GAP = 12
const CHIPS_H = 40
const LEFT_W = 320
const RIGHT_W = 400
const RAIL_W = 52

/** 지도 화면 넓이 단계: 창이 1024 미만이면 narrow(하단 시트), 아니면 지도 영역 폭 1280 이상 wide, 그 밖 mid */
export function mapViewport(windowVp: Viewport, boxWidth: number): Viewport {
  if (windowVp === 'narrow') return 'narrow'
  return boxWidth >= WIDE_MIN ? 'wide' : 'mid'
}

function DongChips() {
  const dongs = useAppLayer((s) => s.dongs)
  const bjd = useAppLayer((s) => s.bjd)
  const setBjd = useAppLayer((s) => s.setBjd)
  return (
    <GlassPanel
      as="nav"
      aria-label="법정동 바꾸기"
      data-testid="dong-chips"
      className="absolute flex items-center gap-1 overflow-x-auto px-2"
      style={{ top: GAP, left: GAP, right: GAP, height: CHIPS_H }}
    >
      {dongs.map((d) => (
        <button
          key={d.bjd_code}
          type="button"
          aria-pressed={bjd === d.bjd_code}
          data-bjd={d.bjd_code}
          onClick={() => setBjd(d.bjd_code)}
          className={`h-7 shrink-0 rounded-full px-3 text-xs ${bjd === d.bjd_code ? 'bg-brand-indigo font-semibold text-white' : 'text-ink hover:bg-white/80'}`}
        >
          {d.name}
        </button>
      ))}
    </GlassPanel>
  )
}

function Shell() {
  useUrlSync()
  const s = useMapStore()
  const winVp = useViewport()
  const rootRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 1280, h: 600 })
  // P13: 이 앱 사이드바 안 본문이라 넓이 단계는 지도 영역 폭으로(본문 1280 미만 → mid). 하단 시트는 창 폭 1024 미만(원본·앱 레이아웃 기준)
  const vp = mapViewport(winVp, box.w)
  const mid = vp === 'mid'
  const narrow = vp === 'narrow'
  useEffect(() => {
    // P13: '이 동' 탭이 기본이라 mid에서도 펼쳐 둔다(접으면 아이콘 줄). narrow는 하단 시트
    useMapStore.setState({ leftOpen: vp !== 'narrow' })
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

  const sideTop = GAP + CHIPS_H + GAP
  const sheetH = sheetHeight(sheet.snap, box.h - sideTop)
  const sideBottom = narrow ? sheetH : GAP
  const showInspector = !narrow && s.rightOpen && (!mid || !!selKey)
  const leftW = s.leftOpen ? GAP + LEFT_W + GAP : mid ? GAP + RAIL_W + GAP : GAP
  const insets: Insets = useMemo(
    () => ({
      top: sideTop,
      bottom: narrow ? sideBottom + GAP : sideBottom + 36,
      left: narrow ? GAP : leftW,
      right: !narrow && !mid && s.rightOpen ? GAP + RIGHT_W + GAP : GAP,
    }),
    [sideTop, sideBottom, narrow, mid, leftW, s.rightOpen],
  )

  return (
    <div
      ref={rootRef}
      className={`map-scope relative h-full w-full overflow-hidden text-sm ${s.mapMoving ? 'map-moving' : ''}`}
      data-viewport={vp}
      data-testid="map-screen"
    >
      <Suspense fallback={<div className="map-loading absolute inset-0" data-testid="map-loading" aria-hidden="true" />}>
        <MapView insets={insets} />
      </Suspense>
      <DongChips />
      {!narrow && s.leftOpen && <LeftPanel collapsible={mid} style={{ top: sideTop, bottom: sideBottom, left: GAP, width: LEFT_W }} />}
      {mid && !s.leftOpen && <IconRail style={{ top: sideTop, left: GAP, width: RAIL_W }} />}
      {showInspector && (
        <Suspense
          fallback={
            <GlassPanel as="aside" data-testid="right-panel" aria-label={UI.inspector.title} aria-busy="true" className="absolute"
              style={{ top: sideTop, bottom: sideBottom, right: GAP, width: RIGHT_W }} />
          }
        >
          <Inspector style={{ top: sideTop, bottom: sideBottom, right: GAP, width: RIGHT_W }} />
        </Suspense>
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
