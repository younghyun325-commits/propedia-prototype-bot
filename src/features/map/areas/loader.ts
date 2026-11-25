/**
 * P50 D-6 단지 영역 파일 받기: 대시보드 2D 지도가 줌 15에 처음 들어갈 때 한 번씩(첫 화면 요청 0), 세션 메모리. 실패하면 그 파일만 null(핀 그대로, 오류 띠 없음).
 */
import type { MultiPolygon } from 'geojson'
import type { FootprintFileLite, ParcelFileLite } from '../../../lib/areaSource'

export const FOOTPRINTS_URL = '/data/gangnam/complex-footprints.json'
export const PARCELS_URL = '/data/gangnam/complex-parcels.json'

export type FootprintFile = Omit<FootprintFileLite, 'features'> & { features: (FootprintFileLite['features'][number] & { geometry: MultiPolygon })[] }
export type ParcelFile = Omit<ParcelFileLite, 'features'> & { features: (ParcelFileLite['features'][number] & { geometry: MultiPolygon })[] }
export interface AreaFiles {
  footprints: FootprintFile | null
  parcels: ParcelFile | null
}

type Fetcher = (url: string) => Promise<{ ok: boolean; json(): Promise<unknown> }>

let pending: Promise<AreaFiles> | null = null
let done: AreaFiles | null = null

/** 이미 받은 파일(없으면 null — 새로 받지 않음) */
export const peekAreaFiles = (): AreaFiles | null => done
/** 받는 중이면 그 약속(없으면 null — 새로 받지 않음) */
export const pendingAreaFiles = (): Promise<AreaFiles> | null => pending

async function getOne<T>(url: string, f: Fetcher): Promise<T | null> {
  try {
    const r = await f(url)
    return r.ok ? ((await r.json()) as T) : null
  } catch {
    return null
  }
}

/** 두 파일을 한 번만 받는다(같이 부르면 같은 약속) */
export function loadAreaFiles(f: Fetcher = (u) => fetch(u)): Promise<AreaFiles> {
  if (!pending)
    pending = Promise.all([getOne<FootprintFile>(FOOTPRINTS_URL, f), getOne<ParcelFile>(PARCELS_URL, f)]).then(([footprints, parcels]) => (done = { footprints, parcels }))
  return pending
}

/** 테스트용 */
export function resetAreaFilesForTest(): void {
  pending = null
  done = null
}
