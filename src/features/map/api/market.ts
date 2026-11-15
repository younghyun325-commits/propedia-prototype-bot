/** 아파트 단지·실거래 API (P17). 값은 db/market.db 그대로 — 화면은 표기만 바꾼다. */
import { useQuery } from '@tanstack/react-query'
import { getJson } from './map'
import { snapshotPaths } from '../infra/snapshotPath'
import type { BandSummary, BasisStatus } from '../market/format'
import type { Monthly, Point } from '../market/chartScales'

export type Impact = { project_id: number; project_name: string; buffer_m: number; label: string }
export type Apartment = {
  id: string
  name: string
  aliases: string[]
  apt_seq: string | null
  pnus: string[]
  jibuns: string[]
  bjd_code: string | null
  lat: number | null
  lon: number | null
  build_year: number | null
  build_year_note: string
  basis: {
    status: BasisStatus
    label: string | null
    kapt_code: string | null
    households: number | null
    buildings: number | null
    approval_date: string | null
    road_addr: string | null
    jibun_addr: string | null
    source: string | null
  }
  trade_summary: {
    bands: BandSummary[]
    default_band: string | null
    count: number
    cancelled_count: number
    last_trade_date: string | null
    since_12m: string
    since_3y: string
    from: string | null
    to: string | null
  }
  impacts: Impact[]
  sources: { kind: 'trade' | 'basis'; label: string; date: string | null; date_label: string }[]
  as_of: string | null
  disclaimer: string
}
export type Trade = {
  contract_date: string
  exclusive_area_m2: number | null
  area_band: string | null
  floor: number | null
  amount_10k_won: number
  deal_type: string | null
  is_cancelled: number
  cancelled_date: string | null
  apt_dong: string | null
}
export type Trades = {
  id: string
  band: string | null
  from: string | null
  /** P19: 계약일 ≤ 기준일 거래만 (null = 전체) */
  as_of: string | null
  monthly: (Monthly & { partial_to?: string })[]
  points: (Point & { exclusive_area_m2: number | null; floor: number | null })[]
  recent: Trade[]
  source: string
  fetched_on: string | null
}

/** P13: 단지마다 면적대별 실거래를 한 파일에 묶었다(public/data/map/apartments/{id}.json, map:export) */
export type TradesBundle = { id: string; by_band: Record<string, Trades> }
export const tradesUrl = (id: string): string => snapshotPaths.apartment(id)
export function pickBand(b: TradesBundle, band: string): Trades {
  const t = b.by_band[band]
  if (!t) throw new Error(`면적대 ${band} 실거래가 없어요`)
  return t
}
const getBundle = (id: string, signal?: AbortSignal) => getJson<TradesBundle>(tradesUrl(id), signal)

/** 인스펙터 차트 (P19: 계약일 ≤ 기준일) */
export const useApartmentTrades = (id: string, band: string | null) => {
  return useQuery({
    queryKey: ['apartment', id, 'trades', band],
    queryFn: ({ signal }) => getBundle(id, signal).then((b) => pickBand(b, band!)),
    enabled: !!band,
    staleTime: 5 * 60_000,
    placeholderData: (prev, q) => (q && q.queryKey[1] === id && q.queryKey[3] === band ? prev : undefined),
  })
}
