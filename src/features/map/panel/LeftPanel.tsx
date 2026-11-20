/** 좌측 패널 320px (원본 P14 → P13): 이 동 · 즐겨찾기(P14) · 레이어 · 사업 · 고시. 스크롤은 패널 안에서만. '상태'는 /dev/map-status. */
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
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
import { TAB_FADE_PX, fadeEdges, fadeMask } from './tabFade'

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

/** 탭 줄이 패널 폭보다 넓을 때 실제로 가려진 쪽 가장자리만 흐리게(P28.2, fadeEdges).
 *  흐림은 탭 줄 자체의 mask라 덮는 요소가 없어 가장자리 밑 탭도 그대로 눌린다(pointer-events를 막는 층 없음).
 *  스크롤·탭 줄 크기(창·패널 폭)·탭 크기(글자 배율) 변화 때 다시 잰다. */
function useEdgeFade<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [edge, setEdge] = useState({ left: false, right: false })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const on = () => {
      const next = fadeEdges(el)
      setEdge((v) => (v.left === next.left && v.right === next.right ? v : next))
    }
    on()
    el.addEventListener('scroll', on, { passive: true })
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(on)
    if (ro) {
      ro.observe(el)
      for (const c of Array.from(el.children)) ro.observe(c)
    }
    return () => {
      el.removeEventListener('scroll', on)
      ro?.disconnect()
    }
  }, [])
  const mask = fadeMask(edge)
  const style: CSSProperties & Record<'--tab-fade', string> = {
    '--tab-fade': `${TAB_FADE_PX}px`,
    scrollPaddingInline: `${TAB_FADE_PX}px`,
    ...(mask ? { maskImage: mask, WebkitMaskImage: mask } : {}),
  }
  return { ref, edge, style }
}

/** P28: 접기 버튼은 넓이 단계와 상관없이(접으면 아이콘 줄 IconRail). 탭 이름은 한 줄(nowrap), 넘치면 탭 줄만 가로로 넘김.
 *  P28.2: 탭 좌우 padding 8px·간격 2px(고정 px, 배율이 커져도 여백은 그대로) — 기본 폭 320·보통에서 5개가 스크롤 없이 들어간다.
 *  ←/→·Home/End로 탭을 옮기고(고른 탭만 Tab 순서에), 고른 탭이 가려져 있으면 보이게 넘긴다. */
export function LeftPanel({ style, collapsible = false }: { style: CSSProperties; collapsible?: boolean }) {
  const tab = useMapStore((s) => s.panelTab)
  const setTab = useMapStore((s) => s.setPanelTab)
  const fade = useEdgeFade<HTMLDivElement>()

  useEffect(() => {
    const el = document.getElementById(`left-tab-${tab}`)
    if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ inline: 'nearest', block: 'nearest' })
  }, [tab])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = MAP_LEFT_TABS.indexOf(tab)
    const n = MAP_LEFT_TABS.length
    const next =
      e.key === 'ArrowRight' ? MAP_LEFT_TABS[(i + 1) % n] : e.key === 'ArrowLeft' ? MAP_LEFT_TABS[(i - 1 + n) % n] : e.key === 'Home' ? MAP_LEFT_TABS[0] : e.key === 'End' ? MAP_LEFT_TABS[n - 1] : undefined
    if (!next) return
    e.preventDefault()
    setTab(next)
    document.getElementById(`left-tab-${next}`)?.focus()
  }

  return (
    <GlassPanel as="aside" id="map-left-panel" data-testid="left-panel" aria-label={UI.left.panelLabel} className="absolute flex flex-col text-sm" style={style}>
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
          {MAP_LEFT_TABS.map((t) => (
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
