/** 접힌 좌측 패널의 아이콘 줄 (1024~1279px): 탭 아이콘을 누르면 그 탭으로 패널을 연다. */
import type { CSSProperties } from 'react'
import { Layers, List, MapPin, Newspaper, Star, type LucideIcon } from 'lucide-react'
import { UI } from '../copy/ui'
import { useMapStore } from '../state/useMapStore'
import { MAP_LEFT_TABS, type MapLeftTab } from '../state/url'
import { GlassPanel } from '../ui/GlassPanel'
import { TAB_LABEL } from './LeftPanel'
import { useDashMode } from '../../../lib/dashMode'
import { DASH_LEFT_TABS, DASH_TAB_LABEL, dashTabOf } from '../../../lib/dashCopy'

export const TAB_ICONS: Record<MapLeftTab, LucideIcon> = { dong: MapPin, favorites: Star, layers: Layers, projects: List, notices: Newspaper }

export function IconRail({ style }: { style: CSSProperties }) {
  const rawTab = useMapStore((s) => s.panelTab)
  // P39 대시보드: 대시보드 탭(동별 · 사업·고시 · 레이어)만, 이름도 대시보드 이름(900px에서 인스펙터가 펼쳐질 때 같은 규칙)
  const dash = useDashMode()
  const tabs: readonly MapLeftTab[] = dash ? DASH_LEFT_TABS : MAP_LEFT_TABS
  const tab: MapLeftTab = dash ? dashTabOf(rawTab) : rawTab
  const labelOf = (t: MapLeftTab) => (dash ? DASH_TAB_LABEL[dashTabOf(t)] : TAB_LABEL[t])
  const open = (t: MapLeftTab) => {
    const s = useMapStore.getState()
    s.setPanelTab(t)
    if (!s.leftOpen) s.toggleLeft()
  }
  return (
    <GlassPanel as="nav" data-testid="icon-rail" aria-label={UI.left.panelLabel} className="absolute flex flex-col items-center gap-1 py-2" style={style}>
      {tabs.map((t) => {
        const Icon = TAB_ICONS[t]
        return (
          <button
            key={t}
            type="button"
            data-testid={`rail-${t}`}
            aria-label={`${labelOf(t)} ${UI.left.openPanel}`}
            title={labelOf(t)}
            aria-current={tab === t ? 'true' : undefined}
            onClick={() => open(t)}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-control hover:bg-white/80 ${tab === t ? 'text-brand-indigo' : 'text-ink-muted'}`}
          >
            <Icon size={18} aria-hidden="true" />
          </button>
        )
      })}
    </GlassPanel>
  )
}
