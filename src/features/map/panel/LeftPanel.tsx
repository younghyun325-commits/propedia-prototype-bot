/** 좌측 패널 320px (원본 P14 → P13): 이 동 · 즐겨찾기(P14) · 레이어 · 사업 · 고시. 스크롤은 패널 안에서만. '상태'는 /dev/map-status. */
import { useEffect, useRef, useState, type CSSProperties } from 'react'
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
  if (t === 'dong') return <div data-testid="dong-tab">{dongPanel}</div>
  if (t === 'favorites') return <div data-testid="favorites-tab">{favoritesPanel}</div>
  if (t === 'notices') return <NoticesTab />
  if (t === 'projects')
    return projects.data ? <ProjectsTab projects={projects.data.projects} /> : <Pending error={projects.error} />
  return manifest.data ? <LayersTab manifest={manifest.data} /> : <Pending error={manifest.error} />
}

/** 탭 줄이 패널 폭보다 넓을 때 넘친 쪽 가장자리를 흐리게(P28 G-2) */
function useEdgeFade<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [edge, setEdge] = useState({ left: false, right: false })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const on = () => {
      const left = el.scrollLeft > 1
      const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1
      setEdge((v) => (v.left === left && v.right === right ? v : { left, right }))
    }
    on()
    el.addEventListener('scroll', on, { passive: true })
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(on)
    ro?.observe(el)
    return () => {
      el.removeEventListener('scroll', on)
      ro?.disconnect()
    }
  }, [])
  const mask =
    edge.left || edge.right
      ? `linear-gradient(to right, ${edge.left ? 'transparent 0, #000 20px' : '#000 0'}, ${edge.right ? '#000 calc(100% - 20px), transparent 100%' : '#000 100%'})`
      : undefined
  return { ref, edge, style: mask ? { maskImage: mask, WebkitMaskImage: mask } : undefined }
}

/** P28: 접기 버튼은 넓이 단계와 상관없이(접으면 아이콘 줄 IconRail). 탭 이름은 한 줄(nowrap), 넘치면 탭 줄만 가로로 넘김 */
export function LeftPanel({ style, collapsible = false }: { style: CSSProperties; collapsible?: boolean }) {
  const tab = useMapStore((s) => s.panelTab)
  const setTab = useMapStore((s) => s.setPanelTab)
  const fade = useEdgeFade<HTMLDivElement>()

  return (
    <GlassPanel as="aside" id="map-left-panel" data-testid="left-panel" aria-label={UI.left.panelLabel} className="absolute flex flex-col text-sm" style={style}>
      <div className="flex items-end gap-1 border-b border-ink/10 pl-3 pr-2 pt-3">
        <div
          ref={fade.ref}
          role="tablist"
          aria-label={UI.left.panelLabel}
          data-testid="left-tablist"
          data-fade={fade.edge.left || fade.edge.right ? 'on' : 'off'}
          className="no-scrollbar flex min-w-0 flex-1 gap-0.5 overflow-x-auto"
          style={fade.style}
        >
          {MAP_LEFT_TABS.map((t) => (
            <button
              key={t}
              role="tab"
              id={`left-tab-${t}`}
              aria-selected={tab === t}
              aria-controls="left-tabpanel"
              data-testid={`left-tab-${t}`}
              onClick={() => setTab(t)}
              className={`left-tab shrink-0 whitespace-nowrap rounded-t-lg px-1.5 pb-2 text-sm ${tab === t ? 'font-semibold' : 'text-ink-muted'}`}
            >
              {TAB_LABEL[t]}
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
