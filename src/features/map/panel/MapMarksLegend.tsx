/**
 * P33 C-1 '지도 위 표시' 범례(요청 14·8): 신호등 범례 아래 접는 영역. 켜진 레이어만 보인다.
 * - 세 구역(도시계획사업·의제처리구역·지구단위계획구역): ZONE_STYLE 그림(지도와 같은 상수)
 * - 고시 연결 선 3종(포함·포함될 수 있음·참고) + "포함될 수 있음은 지도에서 겹쳐 본 결과라 확인이 필요해요"
 * - 버스 노선 선(노선을 골랐을 때, P33 F)
 * 줌 때문에 안 보이는 줄에는 레이어 패널과 같은 안내(ZoomHint, 줌 숫자 없음)를 붙인다.
 */
import { useState } from 'react'
import { useManifest } from '../api/map'
import { GOSI_LINK_STYLE, ZONE_STYLE } from '../../../config/mapStyles'
import { WMS, isRefGeo } from '../map/reference'
import { LINKS, shownMarks } from './mapMarksModel'
import { PARCEL_MIN_ZOOM } from '../map/layers'
import { useMapStore } from '../state/useMapStore'
import { LinkSwatch, ZoneSwatch } from './LayerSwatch'
import { ZoomHint } from './ZoomHint'
import { BusRouteLegendRow } from './BusRouteLegendRow'

export function MapMarksLegend() {
  const layers = useMapStore((s) => s.layers)
  const route = useMapStore((s) => s.route)
  const manifest = useManifest()
  const [open, setOpen] = useState(false)
  const ready = (id: string) => manifest.data?.layers.some((l) => l.id === id && l.status === 'ready') ?? false
  const m = shownMarks(layers, ready)
  const n = m.zones.length + (m.links ? 1 : 0) + (route ? 1 : 0)
  if (!n) return null
  return (
    <div className="mt-1.5 border-t border-ink/10 pt-1.5" data-testid="map-marks-legend">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-2 whitespace-nowrap rounded-control px-0.5 py-0.5 text-left font-semibold text-ink hover:bg-white/70"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        data-testid="map-marks-toggle"
      >
        <span>지도 위 표시</span>
        <span className="font-normal text-ink-sub">{open ? '접기' : '펴기'}</span>
      </button>
      {open && (
        <ul className="mt-1 space-y-1" data-testid="map-marks-list">
          {m.zones.map((z) => (
            <li key={z.id} data-testid={`map-marks-zone-${z.zone}`}>
              <span className="flex items-center gap-1.5">
                <ZoneSwatch zone={z.zone} />
                <span className="text-ink">{ZONE_STYLE[z.zone].label}</span>
              </span>
              {!isRefGeo(z.id) && z.id in WMS && <ZoomHint minZoom={WMS[z.id as keyof typeof WMS].minZoom} testId={`map-marks-zoomhint-${z.zone}`} />}
            </li>
          ))}
          {m.links && (
            <li data-testid="map-marks-links">
              <p className="text-ink-sub">고시 연결(필지 외곽선)</p>
              {LINKS.map((k) => (
                <span key={k} className="flex items-center gap-1.5" data-testid={`map-marks-link-${k}`}>
                  <LinkSwatch link={k} />
                  <span className="text-ink">{GOSI_LINK_STYLE[k].label}</span>
                </span>
              ))}
              <p className="text-ink-muted">{GOSI_LINK_STYLE.maybe.note}</p>
              <ZoomHint minZoom={PARCEL_MIN_ZOOM} testId="map-marks-zoomhint-links" />
            </li>
          )}
          {route && <BusRouteLegendRow />}
        </ul>
      )}
    </div>
  )
}
