/**
 * P37 B-1 미래 자료 불러오기(tests/p37-loading).
 * - 앱 시작 때 받지 않는다. 지도가 처음 idle이 된 뒤 future-projects.json만 받는다(보기 시점 버튼을 보일지 정함).
 *   그릴 사업이 0건이면 이후 아무것도 받지 않는다.
 * - future-buildings.geojson은 계획 보기를 처음 켤 때 한 번 받는다(2D·지금 보기에서는 요청 0).
 * - 받은 것은 이 모듈 메모리에만(저장하지 않음). 같은 출처 정적 파일이다. 가상 예시 모드면 가상 파일만(futureUrls).
 */
import type { FutureBuildingProps, FutureProjectsFile } from '../../../data/future'
import { futureUrls } from './ids'
import { drawableFeatures } from './model'

export type FutureFetch = (url: string) => Promise<{ ok: boolean; json: () => Promise<unknown> }>
export type FutureFC = {
  type: 'FeatureCollection'
  features: { type: 'Feature'; properties: FutureBuildingProps; geometry: { type: 'Polygon' | 'MultiPolygon'; coordinates: unknown } }[]
}

const defaultFetch: FutureFetch = (url) => fetch(url)
let projectsP: Promise<FutureProjectsFile | null> | null = null
let buildingsP: Promise<FutureFC | null> | null = null
/** 테스트·계측: 지금까지 보낸 요청 주소 */
export const futureRequestLog: string[] = []

const isProjectsFile = (x: unknown): x is FutureProjectsFile =>
  !!x && typeof x === 'object' && Array.isArray((x as FutureProjectsFile).projects) && Array.isArray((x as FutureProjectsFile).pending)

/** 사업 목록(한 번만). 없거나 형식이 틀리면 null(오류 안내 띠 없음 — 미래 기능만 숨김) */
export function loadFutureProjects(fetchFn: FutureFetch = defaultFetch): Promise<FutureProjectsFile | null> {
  if (!projectsP) {
    const url = futureUrls().projects
    futureRequestLog.push(url)
    projectsP = fetchFn(url)
      .then(async (r) => {
        if (!r.ok) return null
        const j = await r.json()
        return isProjectsFile(j) ? j : null
      })
      .catch(() => null)
  }
  return projectsP
}

/** 미래 도형(계획 보기를 처음 켤 때 한 번). 권리 보류 사업 도형은 빼고 돌려준다 */
export function loadFutureBuildings(fetchFn: FutureFetch = defaultFetch): Promise<FutureFC | null> {
  if (!buildingsP) {
    const url = futureUrls().buildings
    futureRequestLog.push(url)
    buildingsP = fetchFn(url)
      .then(async (r) => {
        if (!r.ok) return null
        const j = (await r.json()) as FutureFC
        return j && Array.isArray(j.features) ? (drawableFeatures(j) as FutureFC) : null
      })
      .catch(() => null)
    // 실패하면 다음에 다시 받을 수 있게
    void buildingsP.then((x) => {
      if (!x) buildingsP = null
    })
  }
  return buildingsP
}

/** 테스트용: 메모리 비우기 */
export function resetFutureCache(): void {
  projectsP = null
  buildingsP = null
  futureRequestLog.length = 0
}
