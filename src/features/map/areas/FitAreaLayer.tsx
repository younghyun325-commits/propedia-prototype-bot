/**
 * P50 D-2 단지 영역 층을 지도에 넣고 맞춘다(그리는 것 없음 — null을 돌려줌).
 * - 원천 자료는 파일을 받은 뒤 한 번 넣는다(setData 다시 안 함). 신호등·필터·고르기·마우스가 바뀌면 areaFilterPlan의 setFilter·setPaintProperty만.
 * - 스타일을 다시 만들면(배경 바꾸기) 빠진 그림·소스·층을 다시 넣는다(styledata). 3D·줌 14 이하·색 기준 '건물 나이'면 visible=false로 숨긴다.
 */
import { useEffect, useRef } from 'react'
import type * as maplibregl from 'maplibre-gl'
import type { FeatureCollection, MultiPolygon } from 'geojson'
import type { AreaSource } from '../../../lib/areaSource'
import { AREA_BEFORE, AREA_SOURCES, ALL_AREA_LAYERS, areaFilterPlan, areaLayers, type AreaGroups } from './model'
import { ensurePatternImages } from './patternImages'

export interface FitAreaLayerProps {
  getMap: () => maplibregl.Map | undefined
  loaded: boolean
  data: Record<AreaSource, FeatureCollection<MultiPolygon>> | null
  groups: AreaGroups
  selectedFid: string | null
  hoveredFid: string | null
  visible: boolean
  selectedColor: string
}

export default function FitAreaLayer({ getMap, loaded, data, groups, selectedFid, hoveredFid, visible, selectedColor }: FitAreaLayerProps) {
  const st = useRef({ groups, selectedFid, hoveredFid, visible })
  st.current = { groups, selectedFid, hoveredFid, visible }

  const apply = () => {
    const map = getMap()
    if (!map || !map.getLayer(ALL_AREA_LAYERS[0]!)) return
    const s = st.current
    const plan = areaFilterPlan(s.groups, s.selectedFid, s.hoveredFid)
    for (const [id, f] of plan.filters) if (map.getLayer(id)) map.setFilter(id, f as never)
    for (const [id, p, v] of plan.paints) if (map.getLayer(id)) map.setPaintProperty(id, p as never, v as never)
    const vis = s.visible ? 'visible' : 'none'
    for (const id of ALL_AREA_LAYERS) if (map.getLayer(id) && map.getLayoutProperty(id, 'visibility') !== vis) map.setLayoutProperty(id, 'visibility', vis)
  }

  const ensure = () => {
    const map = getMap()
    if (!map || !data) return
    try {
      ensurePatternImages(map as never, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1)
      for (const k of ['parcel', 'building'] as const)
        if (!map.getSource(AREA_SOURCES[k])) map.addSource(AREA_SOURCES[k], { type: 'geojson', data: data[k] as never, promoteId: 'id' })
      const before = map.getLayer(AREA_BEFORE) ? AREA_BEFORE : undefined
      for (const spec of areaLayers(selectedColor)) if (!map.getLayer(spec.id)) map.addLayer({ ...spec, layout: { visibility: st.current.visible ? 'visible' : 'none' } } as never, before)
    } catch {
      map.once('idle', ensure)
      return
    }
    apply()
  }

  useEffect(() => {
    if (loaded && data) ensure()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, data])

  useEffect(() => {
    const map = getMap()
    if (!loaded || !map) return
    const onStyle = () => {
      if (data && (!map.getSource(AREA_SOURCES.parcel) || !map.getLayer(ALL_AREA_LAYERS[0]!))) ensure()
    }
    const onMissing = (e: { id: string }) => {
      if (e.id.startsWith('fit-pat-')) ensurePatternImages(map as never, window.devicePixelRatio || 1)
    }
    map.on('styledata', onStyle)
    map.on('styleimagemissing', onMissing)
    return () => {
      map.off('styledata', onStyle)
      map.off('styleimagemissing', onMissing)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, data])

  useEffect(() => {
    if (loaded) apply()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, groups, selectedFid, hoveredFid, visible])

  return null
}
