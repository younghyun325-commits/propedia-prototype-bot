import { CircleDashed, Compass, X } from 'lucide-react'
import { useEffect, useRef, type KeyboardEvent } from 'react'
import { NARROW_LEGEND_CHIP_H, useNarrowWindow } from './narrowWindow'
import { UI } from '../copy/ui'
import { MAP_FLAGS } from '../flags'
import { useMapStore } from '../state/useMapStore'
import { useAppLayer } from '../state/appLayer'
import { getTilt3dState, tilt3dInput } from '../three/viewState'
import {
  NORTH_UP_LABEL, PERF_3D_START, SLOW_ASK_TEXT, SLOW_ASK_YES, SLOW_FALLBACK_TEXT, SLOW_FORCE_TEXT, VIEW_3D_NO_WEBGL_HINT, VIEW_LABEL,
  type MapView3d,
} from '../three/ids'
import { BASEMAP_ORDER, BASEMAPS } from './basemaps'
import { BASEMAP_NOTICE_TEXT, type BasemapNoticeKind } from './basemapStatus'
import { FUTURE_VIEWS, FUTURE_VIEW_LABEL, type FutureView } from '../future/ids'
import type { Insets } from './insets'
import DashPanel from '../../../components/dash/DashPanel'
import { useDashMode } from '../../../lib/dashMode'

/** P63-2b 결정 B: 창 900px 미만에서만 누름 칸 44×44px(900px 이상 모양은 그대로) */
const TAP44 = 'max-[899px]:min-h-11 max-[899px]:min-w-11 max-[899px]:justify-center'

/** P13·P42f: 배경 지도를 못 불러왔을 때 안내(키 없음 / 타일 연속 실패, 문구는 basemapStatus.ts). 닫을 수 있다 */
function BasemapNotice({ kind, onDismiss, className }: { kind: BasemapNoticeKind; onDismiss: () => void; className: string }) {
  return (
    <div className={`glass flex items-start gap-1 px-3 py-1 text-xs ${className}`} role="status" data-testid="basemap-missing" data-kind={kind}>
      <p className="min-w-0">{BASEMAP_NOTICE_TEXT[kind]}</p>
      <button type="button" onClick={onDismiss} aria-label="배경 지도 안내 닫기" className="shrink-0 rounded-control p-0.5 hover:bg-white/70 max-[899px]:inline-flex max-[899px]:min-h-11 max-[899px]:min-w-11 max-[899px]:items-center max-[899px]:justify-center" data-testid="basemap-missing-close">
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  )
}

/** 3D 버튼을 누른 때(첫 3D 그림 시간 재기 시작, F-1) */
function markStart3d(): void {
  try {
    performance.clearMarks(PERF_3D_START)
    performance.mark(PERF_3D_START)
  } catch {
    /* 계측을 못 해도 바꾸기는 그대로 */
  }
}

/**
 * P35 C-1 [2D | 3D] 두 칸 버튼(배경 지도 버튼 묶음 위). aria-pressed, ←/→·Home·End로 바꾼다.
 * 버튼 모양은 getTilt3dState(P42h): WebGL2가 없으면 숨기고, 3D 자료(목록 파일·고른 동 파일)가 없으면 비활성 + "입체 건물 자료를 준비 중이에요."
 * (레이어 패널에도 "3D 건물 자료 준비 중").
 * 3D일 때 "북쪽이 위로" 버튼(회전만 되돌림, 기울기는 그대로).
 */
export function ViewToggle({ onNorthUp }: { onNorthUp?: () => void }) {
  const view = useMapStore((s) => s.view)
  const setView = useMapStore((s) => s.setView)
  const buildings = useMapStore((s) => s.buildings)
  const webgl2 = useMapStore((s) => s.webgl2)
  const bjd = useAppLayer((s) => s.bjd)
  const refs = useRef<Record<MapView3d, HTMLButtonElement | null>>({ '2d': null, '3d': null })
  // P42h B-2 버튼 상태는 getTilt3dState 하나가 정한다(숨김 · 자료 없음 비활성 · 동 미선택 비활성 · 켬)
  const state = getTilt3dState(tilt3dInput(MAP_FLAGS.tilt3d, buildings, bjd, webgl2))
  if (state === 'hidden') return null
  // P63-1 결정 F: 비활성은 WebGL2가 없는 기기뿐(동 미선택·자료 없음이어도 켤 수 있음)
  if (state !== 'enabled') return <ViewToggleDisabled reason={state} />
  const cur: MapView3d = view === '3d' ? '3d' : '2d'
  const choose = (v: MapView3d) => {
    if (v === cur) return
    if (v === '3d') markStart3d()
    setView(v)
  }
  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const next: MapView3d | null =
      e.key === 'ArrowRight' || e.key === 'End' ? '3d' : e.key === 'ArrowLeft' || e.key === 'Home' ? '2d' : null
    if (!next) return
    e.preventDefault()
    choose(next)
    refs.current[next]?.focus()
  }
  const btn = (on: boolean) => `flex h-7 items-center rounded-control px-2.5 ${TAP44} ${on ? 'map-chip-on font-semibold' : 'hover:bg-white/70'}`
  return (
    <div className="flex items-center gap-1" data-testid="view-toggle-wrap">
      {cur === '3d' && (
        <button type="button" onClick={onNorthUp} className="glass flex h-9 items-center gap-1 px-2 text-xs max-[899px]:h-11 max-[899px]:shrink-0 max-[899px]:whitespace-nowrap" data-testid="north-up" aria-label={NORTH_UP_LABEL} title={NORTH_UP_LABEL}>
          <Compass size={14} aria-hidden="true" />
          {NORTH_UP_LABEL}
        </button>
      )}
      <div className="glass flex items-center gap-0.5 p-1 text-xs" role="group" aria-label="지도 보기" data-testid="view-toggle">
        {(['2d', '3d'] as const).map((v) => (
          <button
            key={v}
            ref={(el) => {
              refs.current[v] = el
            }}
            type="button"
            aria-pressed={cur === v}
            tabIndex={cur === v ? 0 : -1}
            data-view={v}
            data-testid={`view-${v}`}
            onClick={() => choose(v)}
            onKeyDown={onKey}
            className={btn(cur === v)}
          >
            {VIEW_LABEL[v]}
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * 비활성 [2D | 3D]: 2D 눌림, 3D는 aria-disabled. 3D를 누르거나 포커스하거나 마우스를 올리면 안내(role=status, 6초, appLayer.hint3d).
 * - P63-1 결정 F: 비활성은 disabled-no-webgl(WebGL2 없는 기기)뿐 — "이 기기에서는 3D 지도를 그릴 수 없어요(WebGL2 없음)".
 *   (옛 P39 "동을 고르면 3D로 볼 수 있어요"·P42h "입체 건물 자료를 준비 중이에요."는 쓰지 않음)
 */
function ViewToggleDisabled({ reason }: { reason: 'disabled-no-webgl' }) {
  const hint = useAppLayer((s) => s.hint3d)
  useEffect(() => {
    if (!hint) return
    const t = setTimeout(() => useAppLayer.setState({ hint3d: false }), 6000)
    return () => clearTimeout(t)
  }, [hint])
  const show = () => useAppLayer.setState({ hint3d: true })
  const btn = (on: boolean) => `flex h-7 items-center rounded-control px-2.5 ${TAP44} ${on ? 'map-chip-on font-semibold' : 'text-ink-muted'}`
  return (
    <div className="flex flex-col items-stretch gap-1" data-testid="view-toggle-wrap" data-tilt3d={reason}>
      <div className="glass flex items-center gap-0.5 p-1 text-xs" role="group" aria-label="지도 보기" data-testid="view-toggle">
        <button type="button" aria-pressed={true} data-view="2d" data-testid="view-2d" className={btn(true)}>
          {VIEW_LABEL['2d']}
        </button>
        <button
          type="button"
          aria-pressed={false}
          aria-disabled="true"
          aria-describedby={hint ? 'view-3d-hint' : undefined}
          data-view="3d"
          data-testid="view-3d"
          onClick={show}
          onFocus={show}
          onMouseEnter={show}
          className={`${btn(false)} cursor-not-allowed opacity-60`}
        >
          {VIEW_LABEL['3d']}
        </button>
      </div>
      {hint && (
        <p id="view-3d-hint" role="status" className="glass max-w-[180px] px-2 py-1 text-xs" data-testid="view-3d-hint" data-reason={reason}>
          {VIEW_3D_NO_WEBGL_HINT}
        </p>
      )}
    </div>
  )
}

/**
 * P37 C-1 보기 시점 [지금 | 미래 모습(DS10 S8 — 옛 이름 계획대로 지어지면)] 두 칸 버튼([2D | 3D] 옆). aria-pressed, ←/→·Home·End로 바꾼다.
 * 그릴 미래 사업이 0건이면 숨긴다(새 결정 1 — 쓸 수 없는 버튼은 보이지 않음). 3D 자료가 없어도 2D 계획 보기(점선·라벨)는 된다.
 */
export function FutureViewToggle() {
  const futureView = useMapStore((s) => s.futureView)
  const setFutureView = useMapStore((s) => s.setFutureView)
  const status = useMapStore((s) => s.future.status)
  const refs = useRef<Record<FutureView, HTMLButtonElement | null>>({ now: null, plan: null })
  if (status !== 'ready') return null
  const choose = (v: FutureView) => {
    if (v !== futureView) setFutureView(v)
  }
  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const next: FutureView | null = e.key === 'ArrowRight' || e.key === 'End' ? 'plan' : e.key === 'ArrowLeft' || e.key === 'Home' ? 'now' : null
    if (!next) return
    e.preventDefault()
    choose(next)
    refs.current[next]?.focus()
  }
  const btn = (on: boolean) => `flex h-7 items-center whitespace-nowrap rounded-control px-2.5 ${TAP44} ${on ? 'map-chip-on font-semibold' : 'hover:bg-white/70'}`
  return (
    <div className="glass flex shrink-0 items-center gap-0.5 p-1 text-xs" role="group" aria-label="보기 시점" data-testid="future-view-toggle">
      {FUTURE_VIEWS.map((v) => (
        <button
          key={v}
          ref={(el) => {
            refs.current[v] = el
          }}
          type="button"
          aria-pressed={futureView === v}
          tabIndex={futureView === v ? 0 : -1}
          data-future-view={v}
          data-testid={`future-view-${v}`}
          onClick={() => choose(v)}
          onKeyDown={onKey}
          className={btn(futureView === v)}
        >
          {FUTURE_VIEW_LABEL[v]}
        </button>
      ))}
    </div>
  )
}

/** P35 F-2 느린 기기 안내(2D로 돌아옴 / v=3d로 들어왔지만 느린 기기로 기억됨) */
export function Slow3dNotice() {
  const slow = useMapStore((s) => s.slow3d)
  const setView = useMapStore((s) => s.setView)
  const dismiss = useMapStore((s) => s.dismissSlow3d)
  if (!slow) return null
  return (
    <div className="glass flex items-center gap-2 px-3 py-1.5 text-xs" role="status" data-testid="slow-3d" data-kind={slow}>
      <span>{slow === 'fallback' ? SLOW_FALLBACK_TEXT : SLOW_ASK_TEXT}</span>
      <button
        type="button"
        className="rounded-control px-2 py-0.5 font-semibold underline"
        data-testid="slow-3d-force"
        onClick={() => {
          markStart3d()
          setView('3d', { force: true })
        }}
      >
        {slow === 'fallback' ? SLOW_FORCE_TEXT : SLOW_ASK_YES}
      </button>
      <button type="button" className="rounded-control px-1 py-0.5" aria-label="안내 닫기" onClick={dismiss}>
        ✕
      </button>
    </div>
  )
}

/**
 * 지도 오른쪽 위 작은 버튼(P13 D-1): 배경 지도 전환(기본·회색·위성·하이브리드, 원본 상단 바·레이어 패널에서 옮김).
 * P35: 그 위에 [2D | 3D](ViewToggle). 반경 보기는 기능 플래그(MAP_FLAGS.radius)로 끔.
 */
export function MapControls({
  insets,
  basemapNotice,
  onDismissBasemapNotice,
  onNorthUp,
}: {
  insets: Insets
  basemapNotice: BasemapNoticeKind | null
  onDismissBasemapNotice: () => void
  onNorthUp?: () => void
}) {
  const radiusTool = useMapStore((s) => s.radiusTool)
  const setRadiusTool = useMapStore((s) => s.setRadiusTool)
  const basemap = useMapStore((s) => s.basemap)
  const setBasemap = useMapStore((s) => s.setBasemap)
  const btn = (on: boolean) =>
    `flex h-7 items-center gap-1 rounded-control px-2 max-[899px]:whitespace-nowrap ${TAP44} ${on ? 'map-chip-on font-semibold' : 'hover:bg-white/70'}`
  const dash = useDashMode()
  const narrowWin = useNarrowWindow()

  // P63-2b 결정 B: 창 900px 미만 대시보드는 [지금 | 계획대로] · [2D | 3D] · 배경 지도를 지도 맨 위 한 줄로(넘치면 그 줄만 가로로 밀림).
  // 색 기준 줄은 MapScreen이 이 줄 아래(NARROW_CTRL_ROW_H)에 둔다 — 겹치지 않는다.
  if (dash && narrowWin)
    return (
      <div
        className="absolute flex flex-col items-end gap-2"
        style={{ top: insets.top, left: insets.left + 8, right: `calc(${insets.right}px + var(--map-ctrl-shift, 0px))` }}
        data-testid="map-controls"
        data-dash="1"
        data-compact="1"
      >
        <div
          className="glass flex max-w-full items-center gap-1 overflow-x-auto p-1 text-xs"
          role="group"
          aria-label="지도 버튼"
          data-text-budget="map-controls"
          data-testid="view-row"
        >
          <FutureViewToggle />
          <ViewToggle onNorthUp={onNorthUp} />
          <div className="flex shrink-0 items-center gap-0.5" role="group" aria-label="배경 지도" data-testid="basemap-switch">
            {BASEMAP_ORDER.map((id) => (
              <button key={id} type="button" aria-pressed={basemap === id} data-basemap={id} onClick={() => setBasemap(id)} className={btn(basemap === id)}>
                {BASEMAPS[id].label}
              </button>
            ))}
          </div>
        </div>
        {/* 안내는 색 기준 줄(접힌 칩 한 줄) 아래에서 시작 — 왼쪽의 색 기준 칩과 겹치지 않게 */}
        <div className="flex flex-col items-end gap-2" style={{ marginTop: NARROW_LEGEND_CHIP_H }}>
          <Slow3dNotice />
          {basemapNotice && <BasemapNotice kind={basemapNotice} onDismiss={onDismissBasemapNotice} className="max-w-[280px]" />}
        </div>
      </div>
    )

  // P38 F-3 대시보드: 오른쪽 위 버튼(지금/계획 · 2D/3D · 배경 지도 · 반경)을 세로 한 줄짜리 작은 패널 하나로 묶는다.
  // P37 "빈 폭 안에서 두 줄로 접힘"을 대신한다. 인스펙터 왼쪽 끝(insets.right + 비킴) 기준이라 인스펙터를 열고 닫아도 같은 자리에 붙는다
  if (dash)
    return (
      <div
        className="absolute flex flex-col items-end gap-2"
        style={{ top: insets.top, right: `calc(${insets.right}px + var(--map-ctrl-shift, 0px))` }}
        data-testid="map-controls"
        data-dash="1"
      >
        <DashPanel size="compact" as="div" ariaLabel="지도 버튼" textBudget="map-controls" testId="map-controls-panel">
          <div className="flex flex-col items-stretch gap-1.5" data-testid="view-row">
            <FutureViewToggle />
            <ViewToggle onNorthUp={onNorthUp} />
            <div className="flex flex-col gap-0.5 text-xs" role="group" aria-label="배경 지도" data-testid="basemap-switch">
              {BASEMAP_ORDER.map((id) => (
                <button key={id} type="button" aria-pressed={basemap === id} data-basemap={id} onClick={() => setBasemap(id)} className={btn(basemap === id)}>
                  {BASEMAPS[id].label}
                </button>
              ))}
              {MAP_FLAGS.radius && (
                <button type="button" onClick={() => setRadiusTool(!radiusTool)} aria-pressed={radiusTool} data-testid="radius-tool" title={UI.radius.help} className={btn(radiusTool)}>
                  <CircleDashed size={14} aria-hidden="true" />
                  {UI.radius.tool}
                </button>
              )}
            </div>
          </div>
        </DashPanel>
        <Slow3dNotice />
        {MAP_FLAGS.radius && radiusTool && (
          <p className="glass px-3 py-1 text-xs" role="status" data-testid="radius-help">
            {UI.radius.help}
          </p>
        )}
        {basemapNotice && <BasemapNotice kind={basemapNotice} onDismiss={onDismissBasemapNotice} className="max-w-[220px]" />}
      </div>
    )

  return (
    <div
      className="absolute flex flex-col items-end gap-2"
      // P37: 좌측 패널·인스펙터 사이 빈 폭 안에서만(넘치면 아래 보기 줄이 두 줄로 접힌다 — 좌측 패널과 겹치지 않게)
      style={{
        top: insets.top,
        right: `calc(${insets.right}px + var(--map-ctrl-shift, 0px))`,
        maxWidth: `calc(100% - ${insets.left + insets.right + 16}px - var(--map-ctrl-shift, 0px))`,
      }}
      data-testid="map-controls"
    >
      {/* P37: [지금 | 미래 모습] + [2D | 3D] 한 줄, 자리가 모자라면 두 줄(둘 다 없으면 빈 줄을 그리지 않음) */}
      <div className="flex flex-wrap items-center justify-end gap-1 empty:hidden" data-testid="view-row">
        <FutureViewToggle />
        <ViewToggle onNorthUp={onNorthUp} />
      </div>
      <div className="glass flex items-center gap-0.5 p-1 text-xs" role="group" aria-label="배경 지도" data-testid="basemap-switch">
        {BASEMAP_ORDER.map((id) => (
          <button key={id} type="button" aria-pressed={basemap === id} data-basemap={id} onClick={() => setBasemap(id)} className={btn(basemap === id)}>
            {BASEMAPS[id].label}
          </button>
        ))}
        {MAP_FLAGS.radius && (
          <button type="button" onClick={() => setRadiusTool(!radiusTool)} aria-pressed={radiusTool} data-testid="radius-tool" title={UI.radius.help} className={btn(radiusTool)}>
            <CircleDashed size={14} aria-hidden="true" />
            {UI.radius.tool}
          </button>
        )}
      </div>
      <Slow3dNotice />
      {MAP_FLAGS.radius && radiusTool && (
        <p className="glass px-3 py-1 text-xs" role="status" data-testid="radius-help">
          {UI.radius.help}
        </p>
      )}
      {basemapNotice && <BasemapNotice kind={basemapNotice} onDismiss={onDismissBasemapNotice} className="max-w-[280px]" />}
    </div>
  )
}
