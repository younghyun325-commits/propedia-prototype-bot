/**
 * P14 B-3 지도 필지 조회 흐름. 빈 곳 클릭 → 좌표로, 단지·사업 카드의 "필지 보기"·즐겨찾기 → PNU로 서버 함수(/api/parcel-at)를 부르고,
 * 정적 자료(parcel-context.json·참고 레이어 2종)와 합쳐 원본 ParcelAt 모양을 만든다(compose.ts).
 *
 * - 서버로 보내는 값은 lon·lat 또는 pnu 하나뿐(parcelAtUrl). 자산·소득·대출·즐겨찾기·조건은 보내지 않는다.
 * - 고른 동 밖을 누르면 조회하지 않고 "고른 동 밖이에요"와 동 바꾸기 버튼(store parcel.status 'outside_dong').
 * - 빠르게 여러 번 누르면 이전 요청을 취소한다(LatestRequest, AbortController — 원본 방식).
 * - 결과는 화면 메모리에만 둔다(store, sessionParcels). 저장하지 않는다.
 */
import type { FeatureCollection, Geometry, MultiPolygon, Polygon } from 'geojson'
import { getJson, getJsonWithStatus } from '../api/map'
import { LatestRequest, parcelAtUrl, parcelByPnuUrl, type ParcelAt } from '../api/parcel'
import { UI } from '../copy/ui'
import { snapshotPaths } from '../infra/snapshotPath'
import { useAppLayer } from '../state/appLayer'
import { useMapStore } from '../state/useMapStore'
import { FEATURES } from '../../../config/features'
import { buildRefIndex, composeParcelAt, geoContains, REF_LAYERS, type ParcelContext, type RefIndexEntry, type ServerParcel } from './compose'

const latest = new LatestRequest()

// ---- 정적 자료(한 번 받아 메모리에) ----
let ctxP: Promise<ParcelContext> | null = null
let refP: Promise<RefIndexEntry[]> | null = null
let dongsP: Promise<FeatureCollection<Polygon | MultiPolygon, { bjd_code: string; name: string }>> | null = null
export const PARCEL_CONTEXT_URL = snapshotPaths.parcelContext

export function loadParcelContext(): Promise<ParcelContext> {
  ctxP ??= getJson<ParcelContext>(PARCEL_CONTEXT_URL).catch((e: unknown) => {
    ctxP = null
    throw e
  })
  return ctxP
}
function loadRefIndex(): Promise<RefIndexEntry[]> {
  if (!FEATURES.refLayers) return Promise.resolve([]) // P26 H-06: 참고 레이어를 꺼 두면 판정하지 않는다
  refP ??= Promise.all(
    REF_LAYERS.map(async (name) => ({ name, fc: await getJson<{ title?: string; features: { geometry: Geometry | null; properties: Record<string, unknown> | null }[] }>(snapshotPaths.layer(`${name}.geojson`)) })),
  )
    .then(buildRefIndex)
    .catch(() => {
      refP = null
      return [] // 참고 구역을 못 읽어도 필지 조회는 보여 준다
    })
  return refP
}
function loadDongs() {
  dongsP ??= getJson<FeatureCollection<Polygon | MultiPolygon, { bjd_code: string; name: string }>>(snapshotPaths.base('bjd.geojson')).catch((e: unknown) => {
    dongsP = null
    throw e
  })
  return dongsP
}
/** 테스트용: 메모리 자료 비우기 */
export function resetParcelLookupCache(): void {
  ctxP = null
  refP = null
  dongsP = null
  sessionParcels.clear()
}

/** 이번 화면 세션에서 조회한 필지 요약(S14 필지 즐겨찾기 표시용, 메모리만) */
export const sessionParcels = new Map<string, { jibun: string | null; zone: string | null; area_m2: number | null }>()

/** 점이 든 강남구 법정동(없으면 null) */
export function dongAt(fc: FeatureCollection<Polygon | MultiPolygon, { bjd_code: string; name: string }>, lon: number, lat: number) {
  const f = fc.features.find((x) => geoContains(x.geometry, lon, lat))
  return f ? { bjd: f.properties.bjd_code, name: f.properties.name } : null
}

function nameOf(bjd: string): string | null {
  return useAppLayer.getState().dongs.find((d) => d.bjd_code === bjd)?.name ?? null
}

function outsideDong(target: { bjd: string; name: string | null } | null, retry: { point: [number, number] } | { pnu: string }) {
  const st = useMapStore.getState()
  latest.cancel()
  useMapStore.setState({ parcel: { status: 'outside_dong', reqId: st.parcel.reqId + 1, target, retry }, rightOpen: true, selected: null })
}

/** '동 바꾸기': 그 동으로 바꾸고, 지도 연결(appLayer.bjd)이 바뀌면 같은 곳을 다시 조회한다 */
export function switchDongAndRetry(bjd: string, retry: { point: [number, number] } | { pnu: string }): void {
  const again = () => ('pnu' in retry ? void lookupParcelByPnu(retry.pnu) : void lookupParcelAt(retry.point[1], retry.point[0]))
  const app = useAppLayer.getState()
  if (app.bjd === bjd) return again()
  const unsub = useAppLayer.subscribe((s) => {
    if (s.bjd !== bjd) return
    unsub()
    again()
  })
  app.setBjd(bjd)
}

async function run(url: string, point: { lat: number; lon: number } | null, pnu: string | null, fit: boolean): Promise<void> {
  const st = useMapStore.getState()
  const reqId = st.parcel.reqId + 1
  useMapStore.setState({
    parcel: { status: 'loading', reqId, point: point ? [point.lon, point.lat] : null, pnu },
    rightOpen: true,
    ...(pnu ? {} : { selected: null }),
  })
  const res = await latest.run(async (signal) => {
    const [server, ctx, ref] = await Promise.all([getJsonWithStatus<ServerParcel>(url, signal), loadParcelContext(), loadRefIndex()])
    return { server, ctx, ref }
  })
  if (!res || useMapStore.getState().parcel.reqId !== reqId) return // 취소됐거나 다른 선택으로 바뀜
  if (!res.ok) {
    useMapStore.setState({ parcel: { status: 'error', reqId, message: UI.parcel.failed } })
    return
  }
  const { server, ctx, ref } = res.value
  if (server.status !== 200 || !server.body) {
    // 429는 서버 문구("잠시 뒤 다시 눌러 주세요"), 그 밖(400·500)은 원본 실패 문구
    const msg = server.status === 429 ? (server.body?.message ?? UI.parcel.failed) : UI.parcel.failed
    useMapStore.setState({ parcel: { status: 'error', reqId, message: msg } })
    return
  }
  const data: ParcelAt = composeParcelAt(server.body, ctx, ref, point)
  if (data.status === 'ok' && data.pnu)
    sessionParcels.set(data.pnu, { jibun: data.jibun_address, zone: data.land?.land_use_zone ?? null, area_m2: data.land?.area_m2 ?? null })
  useMapStore.setState({
    parcel: { status: 'done', reqId, data, fit },
    ...(data.status === 'ok' && data.pnu ? { selected: { kind: 'parcel' as const, id: data.pnu } } : {}),
  })
}

/** 지도 빈 곳 클릭 → 좌표로 조회. 고른 동 밖이면 조회하지 않는다 */
export async function lookupParcelAt(lat: number, lon: number): Promise<void> {
  const bjd = useAppLayer.getState().bjd
  if (bjd) {
    let inDong: { bjd: string; name: string } | null
    try {
      inDong = dongAt(await loadDongs(), lon, lat)
    } catch {
      inDong = null
    }
    if (!inDong || inDong.bjd !== bjd) return outsideDong(inDong ? { bjd: inDong.bjd, name: inDong.name } : null, { point: [lon, lat] })
  }
  return run(parcelAtUrl(lat, lon), { lat, lon }, null, false)
}

/** 필지번호로 조회(카드의 "필지 보기", 즐겨찾기, URL sel=parcel:{pnu} 복원). 고른 동 밖이면 조회하지 않는다 */
export function lookupParcelByPnu(pnu: string): Promise<void> {
  const bjd = useAppLayer.getState().bjd
  const own = pnu.slice(0, 10)
  if (bjd && own !== bjd) {
    outsideDong(/^11680\d{5}$/.test(own) ? { bjd: own, name: nameOf(own) } : null, { pnu })
    return Promise.resolve()
  }
  return run(parcelByPnuUrl(pnu), null, pnu, true)
}

export function cancelParcelLookup(): void {
  latest.cancel()
}

/** 화면에서 쓰는 묶음 */
export function useParcelLookup() {
  return { lookupAt: lookupParcelAt, lookupPnu: lookupParcelByPnu, cancel: cancelParcelLookup }
}

/** 원본 PARCEL_BOUNDARY_NOTE(core/map.py) */
export const PARCEL_BOUNDARY_NOTE = '필지 경계를 지금 불러오지 못해 미리 받아 둔 자료로 보여 줍니다'

/**
 * 사업 필지 인스펙터(원본 feature_parcel, id = '{사업}:{PNU}'): PNU로 서버 함수를 부르고 같은 조합을 한다.
 * 실시간 조회가 실패하면 경계·토지 정보 없이 정적 자료만으로 조합하고 boundary_note를 단다(원본과 같음).
 */
export async function parcelFeature(fid: string, signal?: AbortSignal): Promise<import('../api/feature').ParcelFeature> {
  const pnu = fid.split(':').at(-1) ?? ''
  if (!/^\d{19}$/.test(pnu)) throw new Error(`필지 ${fid}을(를) 찾을 수 없습니다 (PNU 19자리 또는 사업번호:PNU)`)
  const [server, ctx, ref] = await Promise.all([getJsonWithStatus<ServerParcel>(parcelByPnuUrl(pnu), signal), loadParcelContext(), loadRefIndex()])
  let body = server.status === 200 ? server.body : null
  let boundaryNote: string | null = null
  if (!body || body.status === 'unavailable' || body.status === 'timeout') {
    body = { status: 'ok', message: null, pnu, jibun_address: null, boundary: null, centroid: null, land: null, as_of: null, source: null }
    boundaryNote = PARCEL_BOUNDARY_NOTE
  }
  if (body.status === 'not_found' || body.status === 'outside') throw new Error(body.message ?? `필지 ${fid}을(를) 찾을 수 없습니다`)
  const r = composeParcelAt(body, ctx, ref, null)
  const banner = r.project_banner
  return {
    kind: 'parcel',
    id: fid,
    kind_label: '필지',
    title: r.jibun_address ?? pnu,
    subtitle: pnu,
    badges: banner.map((b) => ({ text: b.inclusion_label, tone: b.verified ? 'brand' : 'warn', inclusion: b.inclusion })),
    unverified: banner.some((b) => !b.verified),
    as_of: (body.as_of ?? '') || new Date().toISOString().slice(0, 10),
    data_as_of: r.as_of,
    bbox: null,
    sections: { parcel: { ...r, boundary_note: boundaryNote }, project_banner: banner },
    evidence: r.evidence,
    disclaimer: r.disclaimer,
  } as unknown as import('../api/feature').ParcelFeature
}
