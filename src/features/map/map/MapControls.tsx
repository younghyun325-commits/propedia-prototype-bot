import { Box, CircleDashed } from 'lucide-react'
import { UI } from '../copy/ui'
import { MAP_FLAGS } from '../flags'
import { useMapStore } from '../state/useMapStore'
import { BASEMAP_ORDER, BASEMAPS } from './basemaps'
import type { Insets } from './insets'

/** P13: 배경 지도를 못 불러왔을 때(키 없음·등록되지 않은 주소·타일 오류) */
export const BASEMAP_MISSING = '배경 지도를 불러오지 못했어요'

/**
 * 지도 오른쪽 위 작은 버튼(P13 D-1): 배경 지도 전환(기본·회색·위성·하이브리드, 원본 상단 바·레이어 패널에서 옮김) + 3D.
 * 반경 보기는 기능 플래그(MAP_FLAGS.radius)로 끔.
 */
export function MapControls({ insets, keyState }: { insets: Insets; keyState: 'loading' | 'ok' | 'none' }) {
  const tilt3d = useMapStore((s) => s.tilt3d)
  const toggleTilt3d = useMapStore((s) => s.toggleTilt3d)
  const radiusTool = useMapStore((s) => s.radiusTool)
  const setRadiusTool = useMapStore((s) => s.setRadiusTool)
  const basemap = useMapStore((s) => s.basemap)
  const setBasemap = useMapStore((s) => s.setBasemap)
  const btn = (on: boolean) =>
    `flex h-7 items-center gap-1 rounded-control px-2 ${on ? 'map-chip-on font-semibold' : 'hover:bg-white/70'}`

  return (
    <div className="absolute flex flex-col items-end gap-2" style={{ top: insets.top, right: `calc(${insets.right}px + var(--map-ctrl-shift, 0px))` }} data-testid="map-controls">
      <div className="glass flex items-center gap-0.5 p-1 text-xs" role="group" aria-label="배경 지도" data-testid="basemap-switch">
        {BASEMAP_ORDER.map((id) => (
          <button key={id} type="button" aria-pressed={basemap === id} data-basemap={id} onClick={() => setBasemap(id)} className={btn(basemap === id)}>
            {BASEMAPS[id].label}
          </button>
        ))}
        {MAP_FLAGS.tilt3d && (
          <button type="button" onClick={toggleTilt3d} aria-pressed={tilt3d} data-testid="tilt-toggle" className={btn(tilt3d)}>
            <Box size={14} aria-hidden="true" />
            3D
          </button>
        )}
        {MAP_FLAGS.radius && (
          <button type="button" onClick={() => setRadiusTool(!radiusTool)} aria-pressed={radiusTool} data-testid="radius-tool" title={UI.radius.help} className={btn(radiusTool)}>
            <CircleDashed size={14} aria-hidden="true" />
            {UI.radius.tool}
          </button>
        )}
      </div>
      {MAP_FLAGS.radius && radiusTool && (
        <p className="glass px-3 py-1 text-xs" role="status" data-testid="radius-help">
          {UI.radius.help}
        </p>
      )}
      {keyState === 'none' && (
        <p className="glass px-3 py-1 text-xs" role="status" data-testid="basemap-missing">
          {BASEMAP_MISSING} · 동 경계와 레이어만 보여요
        </p>
      )}
    </div>
  )
}
