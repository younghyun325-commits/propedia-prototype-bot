/** 좌측 패널 320px (원본 P14 → P13): 이 동 · 즐겨찾기(P14) · 레이어 · 사업 · 고시. 스크롤은 패널 안에서만. '상태'는 /dev/map-status. */
import { lazy, Suspense, useEffect, type CSSProperties, type KeyboardEvent } from 'react'
import { PanelLeftClose } from 'lucide-react'
import { useManifest, useMapProjects } from '../api/map'
import { UI } from '../copy/ui'
import { useAppLayer } from '../state/appLayer'
import { useMapStore } from '../state/useMapStore'
import { MAP_LEFT_TABS, type MapLeftTab } from '../state/url'
import { GlassPanel } from '../ui/GlassPanel'
import { LayersTab } from './LayersTab'
import { NoticesTab } from './NoticesTab'
import { ProjectsTab } from './ProjectsTab'
import { useEdgeFade } from './useEdgeFade'
import { DashProjectsTab } from './DashProjectsTab'
import { DongTab } from './DongTab'
import { useDashMode } from '../../../lib/dashMode'
import { DASH_LEFT_TABS, DASH_TAB_LABEL, dashTabOf } from '../../../lib/dashCopy'

const InterestTab = lazy(() => import('../../interest/InterestTab'))

export const TAB_LABEL: Record<MapLeftTab, string> = { dong: '이 동', favorites: '즐겨찾기', layers: '레이어', projects: '사업', notices: '고시' }
function Pending({ error }: { error?: unknown }) {
  return (
    <p className="text-ink-muted" role={error ? 'alert' : 'status'}>
      {error ? `${UI.left.loadError} (${error instanceof Error ? error.message : ''})` : UI.left.loading}
    </p>
  )
}

/** 탭 본문 (하단 시트에서도 쓴다) */
export function LeftPanelBody({ tab: t }: { tab: MapLeftTab }) {
  const manifest = useManifest()
  const projects = useMapProjects()
  const dongPanel = useAppLayer((s) => s.dongPanel)
  const favoritesPanel = useAppLayer((s) => s.favoritesPanel)
  const dash = useDashMode()
  if (dash) {
    // P39 E '동별'(기본 탭)
    if (dashTabOf(t) === 'dong') return <DongTab />
    // P43 C '관심'(동별 다음): 관심 단지를 모아 보기(지연 묶음)
    if (dashTabOf(t) === 'favorites')
      return (
        <Suspense fallback={<Pending />}>
          <InterestTab />
        </Suspense>
      )
    if (dashTabOf(t) === 'projects') return <DashProjectsTab />
    return manifest.data ? <LayersTab manifest={manifest.data} /> : <Pending error={manifest.error} />
  }
  if (t === 'dong') return <div data-testid="dong-tab">{dongPanel}</div>
  if (t === 'favorites') return <div data-testid="favorites-tab">{favoritesPanel}</div>
  if (t === 'notices') return <NoticesTab />
  if (t === 'projects')
    return projects.data ? <ProjectsTab projects={projects.data.projects} /> : <Pending error={projects.error} />
  return manifest.data ? <LayersTab manifest={manifest.data} /> : <Pending error={manifest.error} />
}


/** P28: 접기 버튼은 넓이 단계와 상관없이(접으면 아이콘 줄 IconRail). 탭 이름은 한 줄(nowrap), 넘치면 탭 줄만 가로로 넘김.
 *  P28.2: 탭 좌우 padding 8px·간격 2px(고정 px, 배율이 커져도 여백은 그대로) — 기본 폭 320·보통에서 5개가 스크롤 없이 들어간다.
 *  ←/→·Home/End로 탭을 옮기고(고른 탭만 Tab 순서에), 고른 탭이 가려져 있으면 보이게 넘긴다. */
export function LeftPanel({ style, collapsible = false }: { style: CSSProperties; collapsible?: boolean }) {
  const dash = useDashMode()
  const rawTab = useMapStore((s) => s.panelTab)
  const setTab = useMapStore((s) => s.setPanelTab)
  const fade = useEdgeFade<HTMLDivElement>()
  const TABS: readonly MapLeftTab[] = dash ? DASH_LEFT_TABS : MAP_LEFT_TABS
  const tab: MapLeftTab = dash ? dashTabOf(rawTab) : rawTab
  const labelOf = (t: MapLeftTab) => (dash ? DASH_TAB_LABEL[dashTabOf(t)] : TAB_LABEL[t])

  useEffect(() => {
    const el = document.getElementById(`left-tab-${tab}`)
    if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ inline: 'nearest', block: 'nearest' })
  }, [tab])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = TABS.indexOf(tab)
    const n = TABS.length
    const next =
      e.key === 'ArrowRight' ? TABS[(i + 1) % n] : e.key === 'ArrowLeft' ? TABS[(i - 1 + n) % n] : e.key === 'Home' ? TABS[0] : e.key === 'End' ? TABS[n - 1] : undefined
    if (!next) return
    e.preventDefault()
    setTab(next)
    document.getElementById(`left-tab-${next}`)?.focus()
  }

  return (
    <GlassPanel
      as="aside"
      id="map-left-panel"
      data-testid="left-panel"
      data-text-budget={dash ? 'left-panel' : undefined}
      aria-label={UI.left.panelLabel}
      className="absolute flex flex-col text-sm"
      style={style}
    >
      <div className="flex items-end gap-1 border-b border-ink/10 pl-3 pr-2 pt-1.5">
        <div
          ref={fade.ref}
          role="tablist"
          aria-label={UI.left.panelLabel}
          data-testid="left-tablist"
          data-fade={fade.edge.left || fade.edge.right ? 'on' : 'off'}
          data-fade-left={fade.edge.left ? 'on' : 'off'}
          data-fade-right={fade.edge.right ? 'on' : 'off'}
          onKeyDown={onKeyDown}
          className="no-scrollbar flex min-w-0 flex-1 gap-0.5 overflow-x-auto"
          style={fade.style}
        >
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              id={`left-tab-${t}`}
              aria-selected={tab === t}
              aria-controls="left-tabpanel"
              tabIndex={tab === t ? 0 : -1}
              data-testid={`left-tab-${t}`}
              onClick={() => setTab(t)}
              className={`left-tab shrink-0 whitespace-nowrap rounded-t-lg px-2 pb-2 pt-1.5 text-sm ${tab === t ? 'font-semibold' : 'text-ink-muted'}`}
            >
              {labelOf(t)}
            </button>
          ))}
        </div>
        {collapsible && (
          <button
            type="button"
            data-testid="left-collapse"
            onClick={() => useMapStore.getState().toggleLeft()}
            aria-label={UI.left.closePanel}
            title={UI.left.closePanel}
            className="mb-1.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-control text-ink-muted hover:bg-white/80"
          >
            <PanelLeftClose size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      <div id="left-tabpanel" role="tabpanel" aria-labelledby={`left-tab-${tab}`} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
        <LeftPanelBody tab={tab} />
      </div>
    </GlassPanel>
  )
}
