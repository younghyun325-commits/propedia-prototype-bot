/**
 * P35 D-1 3D 건물 파일 불러오기(tests/p35-loading).
 * - 목록 파일(manifest.json) 하나를 먼저 받는다. 없거나 형식이 틀리면 3D 버튼을 비활성 + 준비 중 안내로 보인다(P42h, 오류 안내 띠를 띄우지 않음 — 배포본에는 원래 없다).
 * - 3D를 처음 켤 때만 고른 동 + 인접 동(bjd-adjacency.json) 파일을 받고, 동을 바꾸면 새로 필요한 파일만 더 받는다.
 * - 받은 파일은 이 모듈의 메모리에만 둔다(localStorage·IndexedDB에 저장하지 않음). 2D에서는 아무것도 요청하지 않는다.
 * 모두 같은 출처 정적 파일(/data/gangnam/buildings/)이다.
 */
import type { Feature, FeatureCollection, Geometry } from 'geojson'
import {
  BUILDINGS_MANIFEST_URL, BuildingsManifestSchema, buildingFileUrl, type BuildingFeatureProps, type BuildingsManifest,
} from '../../../data/buildingFiles'

export type FetchFn = (url: string) => Promise<{ ok: boolean; status?: number; json: () => Promise<unknown> }>
export type BuildingFC = FeatureCollection<Geometry, BuildingFeatureProps>

const defaultFetch: FetchFn = (url) => fetch(url)

let manifestPromise: Promise<BuildingsManifest | null> | null = null
const files = new Map<string, Promise<BuildingFC>>()
/** 테스트·계측: 지금까지 보낸 요청 주소 */
export const requestLog: string[] = []

/**
 * 목록 파일(세션에 한 번만 요청). 없거나 틀리면 null — 실패 결과도 이 약속에 남아 동을 바꿔도 다시 요청하지 않는다(P42h).
 * 못 읽으면 콘솔에 `[3d]` 한 줄(약속이 한 번만 만들어져 세션당 1번).
 */
export function loadManifest(fetchFn: FetchFn = defaultFetch): Promise<BuildingsManifest | null> {
  if (!manifestPromise) {
    requestLog.push(BUILDINGS_MANIFEST_URL)
    manifestPromise = fetchFn(BUILDINGS_MANIFEST_URL)
      .then(async (r) => {
        if (!r.ok) {
          note3dMissing(`HTTP ${r.status ?? '?'}`)
          return null
        }
        const p = BuildingsManifestSchema.safeParse(await r.json())
        if (!p.success) note3dMissing('모양이 달라요')
        return p.success ? p.data : null
      })
      .catch(() => {
        note3dMissing('네트워크 실패')
        return null
      })
  }
  return manifestPromise
}

function note3dMissing(why: string): void {
  console.info(`[3d] 건물 목록 파일을 읽지 못했어요(${why}) — 3D 버튼을 비활성으로 보여요`)
}

/** 순수: 받아야 할 동(고른 동 먼저, 그다음 인접 동) — 목록 파일에 있는 동만 */
export function wantedDongs(bjd: string | null, adjacency: Readonly<Record<string, readonly string[]>>, available: readonly string[]): string[] {
  if (!bjd) return []
  const have = new Set(available)
  return [bjd, ...(adjacency[bjd] ?? [])].filter((d, i, a) => have.has(d) && a.indexOf(d) === i)
}

/**
 * P63-1 결정 F 순수: **화면에 보이는 동**(상자가 화면과 겹치는 동) 중 목록 파일에 있는 동을 최대 max개.
 * 고른 동(first)이 있으면 그 동 먼저, 그다음 화면 가운데에 가까운 순(동 상자 가운데까지 거리), 같으면 코드 순.
 */
export type LonLatBox = [number, number, number, number]
export function viewportDongs(
  view: LonLatBox,
  center: [number, number],
  dongBoxes: readonly { code: string; box: LonLatBox }[],
  available: readonly string[],
  first: string | null,
  max: number,
): string[] {
  const have = new Set(available)
  const [w, s, e, n] = view
  const cos = Math.cos((center[1] * Math.PI) / 180)
  const hits = dongBoxes
    .filter((d) => have.has(d.code) && d.box[0] < e && d.box[2] > w && d.box[1] < n && d.box[3] > s)
    .map((d) => {
      const dx = ((d.box[0] + d.box[2]) / 2 - center[0]) * cos
      const dy = (d.box[1] + d.box[3]) / 2 - center[1]
      return { code: d.code, dist: d.code === first ? -1 : dx * dx + dy * dy }
    })
    .sort((a, b) => a.dist - b.dist || a.code.localeCompare(b.code))
  return hits.slice(0, Math.max(0, max)).map((h) => h.code)
}

/** P63-1 결정 F 순수: 최근에 쓴 순서(앞이 오래됨)에서 keep개를 넘는 동 중 지금 원하는 동이 아닌 것부터 뺄 목록 */
export function dongsToForget(recent: readonly string[], wanted: readonly string[], keep: number): string[] {
  const want = new Set(wanted)
  const over = recent.length - keep
  if (over <= 0) return []
  return recent.filter((d) => !want.has(d)).slice(0, over)
}

/** P63-1 결정 F: 메모리에서 그 동 파일을 뺀다(다시 필요하면 다시 받음) */
export function forgetDongFile(bjd: string): void {
  files.delete(bjd)
}

/** 순수: 아직 받지 않은 동 */
export function missingDongs(wanted: readonly string[], loaded: Iterable<string>): string[] {
  const l = new Set(loaded)
  return wanted.filter((d) => !l.has(d))
}

/** 동 파일 하나(한 번만 받는다, 세션 메모리) */
export function loadDongFile(bjd: string, manifest: BuildingsManifest, fetchFn: FetchFn = defaultFetch): Promise<BuildingFC> {
  const hit = files.get(bjd)
  if (hit) return hit
  const entry = manifest.dongs[bjd]
  if (!entry) return Promise.reject(new Error(`동 ${bjd} 건물 파일이 목록에 없어요`))
  const url = buildingFileUrl(entry.file)
  requestLog.push(url)
  const p = fetchFn(url).then(async (r) => {
    if (!r.ok) throw new Error(`건물 파일을 받지 못했어요(${bjd})`)
    return (await r.json()) as BuildingFC
  })
  // 실패하면 다음에 다시 받을 수 있게 캐시에서 뺀다
  p.catch(() => files.delete(bjd))
  files.set(bjd, p)
  return p
}

/** 이미 받아 둔 동(세션 메모리) */
export function cachedDongs(): string[] {
  return [...files.keys()]
}

export interface MergedBuildings {
  fc: FeatureCollection<Geometry, BuildingFeatureProps & { bjd: string }>
  /** 단지 id → 그 단지 건물 id(feature-state를 넣을 곳) */
  byComplex: Map<string, string[]>
  counts: { total: number; stale: number; byDong: Record<string, number> }
}

/** 순수: 동별 파일을 한 소스로 합친다(bjd 속성을 붙임). stale 건물도 넣고 레이어 필터에서 뺀다 */
export function mergeBuildings(byDong: ReadonlyMap<string, BuildingFC>): MergedBuildings {
  const features: Feature<Geometry, BuildingFeatureProps & { bjd: string }>[] = []
  const byComplex = new Map<string, string[]>()
  const byDongCount: Record<string, number> = {}
  let stale = 0
  for (const [bjd, fc] of [...byDong].sort(([a], [b]) => (a < b ? -1 : 1))) {
    byDongCount[bjd] = fc.features.length
    for (const f of fc.features) {
      features.push({ ...f, properties: { ...f.properties, bjd } })
      if (f.properties.stale) stale++
      const c = f.properties.complex_id
      if (c && !f.properties.stale) byComplex.set(c, [...(byComplex.get(c) ?? []), f.properties.id])
    }
  }
  return { fc: { type: 'FeatureCollection', features }, byComplex, counts: { total: features.length, stale, byDong: byDongCount } }
}

/** 테스트용: 메모리 캐시 비우기 */
export function resetBuildingCache(): void {
  manifestPromise = null
  files.clear()
  requestLog.length = 0
}
