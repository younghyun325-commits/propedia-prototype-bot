/**
 * P50 단지 영역 상태(MapView 한 곳에서 쓴다): 켤 때(대시보드 · 2D · 색 기준 '조건 비교' · 줌 15 이상 · 동 배지 화면 아님) 처음 한 번 파일을 받고,
 * 핀과 **같은 목록**(appCx 점 — 범례 신호등 필터·관심 단지만 보기·범위를 거친 것)에서 영역이 있는 단지를 원천·신호등별로 나눈다.
 * 영역으로 그린 단지(drawn)는 줌 15 이상에서 핀을 그리지 않는다. 영역이 없는 단지는 핀 그대로.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import type { FeatureCollection } from 'geojson'
import type { FitStatus } from '../../../engine/fit'
import { pickAreaSources, type AreaPick } from '../../../lib/areaSource'
import type { AppPoint } from '../state/appLayer'
import { selectionFor } from '../state/appLayer'
import { loadAreaFiles, type AreaFiles } from './loader'
import { areaGroups, areaSourceData, type AreaPointRef } from './model'

export interface FitAreasInput {
  /** 지금 영역을 그리는가 */
  on: boolean
  appCx: FeatureCollection
  appPoints: readonly AppPoint[]
}

export const fidOf = (p: AppPoint): string => {
  const s = selectionFor(p)
  return `${s.kind}:${s.id}`
}

/** appCx 점 → {fid, cid, status}(핀과 같은 목록) */
export function shownOf(appCx: FeatureCollection, byFid: ReadonlyMap<string, AppPoint>): { fid: string; cid: string; status: FitStatus }[] {
  return appCx.features.flatMap((f) => {
    const fid = String(f.properties?.id)
    const p = byFid.get(fid)
    return p ? [{ fid, cid: p.complexId, status: (f.properties?.status as FitStatus) ?? p.status }] : []
  })
}

export function useFitAreas({ on, appCx, appPoints }: FitAreasInput) {
  const [files, setFiles] = useState<AreaFiles | null>(null)
  // 처음 켤 때 한 번만 받는다(같이 부르면 같은 약속 — loader). 다시 그려도 받은 결과를 버리지 않게 ref로 막는다
  const asked = useRef(false)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  useEffect(() => {
    if (!on || asked.current) return
    asked.current = true
    void loadAreaFiles().then((f) => {
      if (mounted.current) setFiles(f)
    })
  }, [on])
  const picks = useMemo(() => (files ? pickAreaSources(files.parcels, files.footprints) : new Map<string, AreaPick>()), [files])
  const byFid = useMemo(() => new Map(appPoints.map((p) => [fidOf(p), p] as const)), [appPoints])
  const refs = useMemo(() => new Map<string, AreaPointRef>(appPoints.map((p) => [p.complexId, { fid: fidOf(p), name: p.name }] as const)), [appPoints])
  // 원천 자료는 파일·점 목록이 바뀔 때만(신호등이 바뀌어도 그대로)
  const data = useMemo(() => (files ? areaSourceData(files, picks, refs) : null), [files, picks, refs])
  const { groups, drawn } = useMemo(() => areaGroups(on && files ? shownOf(appCx, byFid) : [], picks), [on, files, appCx, byFid, picks])
  const counts = useMemo(() => {
    let parcel = 0
    let building = 0
    for (const fid of drawn) {
      const p = byFid.get(fid)
      const s = p ? picks.get(p.complexId)?.source : undefined
      if (s === 'parcel') parcel++
      else if (s === 'building') building++
    }
    return { parcel, building }
  }, [drawn, byFid, picks])
  return {
    files,
    picks,
    data,
    groups,
    drawn,
    counts,
    dates: { parcel: files?.parcels?.source?.fetched_on ?? null, building: files?.footprints?.source?.as_of ?? null },
  }
}
