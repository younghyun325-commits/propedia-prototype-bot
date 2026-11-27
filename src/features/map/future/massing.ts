/**
 * P60 계획 모형(동별 3D) 불러오기(같은 출처 정적 파일, 세션 메모리) — FutureLayer 묶음에서만 쓴다(새 공용 묶음을 만들지 않아 첫 화면 묶음의 미리 받기 목록이 바뀌지 않게).
 * 화면 규칙(레이어·동 누름 글·필터·라벨·숨김·카드 문구)은 여러 묶음이 함께 쓰는 future/model.ts에 있고, 테스트 편의로 여기서 다시 내보낸다.
 * 불러오기: 계획 보기를 켜면 목록(index) 한 번, 그 사업 상자(bbox)가 화면에 들어오면 그 사업 파일 한 번.
 */
import { MASSING_FIXTURE_URLS, MASSING_URLS, type MassingFile, type MassingIndex } from '../../../data/massing'
import { futureFixtureMode } from './ids'

export {
  MASSING_COPY,
  MASSING_LAYERS,
  MASSING_SOURCE,
  bboxInView,
  boxFilterExcluding,
  massingCollection,
  massingHiddenIds,
  massingLayers,
  massingPopupText,
  massingVisibility,
  tallestBuilding,
} from './model'

export type MassingFetch = (url: string) => Promise<{ ok: boolean; json: () => Promise<unknown> }>
const defaultFetch: MassingFetch = (url) => fetch(url)
let indexP: Promise<MassingIndex | null> | null = null
const fileP = new Map<string, Promise<MassingFile | null>>()
/** 테스트·계측: 보낸 요청 주소 */
export const massingRequestLog: string[] = []

export const massingUrls = () => (__FUTURE_FIXTURE__ && futureFixtureMode() ? MASSING_FIXTURE_URLS : MASSING_URLS)

export function loadMassingIndex(fetchFn: MassingFetch = defaultFetch): Promise<MassingIndex | null> {
  if (!indexP) {
    const url = massingUrls().index
    massingRequestLog.push(url)
    indexP = fetchFn(url)
      .then(async (r) => {
        if (!r.ok) return null
        const j = (await r.json()) as MassingIndex
        return j && Array.isArray(j.projects) ? j : null
      })
      .catch(() => null)
  }
  return indexP
}

export function loadMassingFile(project: string, fetchFn: MassingFetch = defaultFetch): Promise<MassingFile | null> {
  let p = fileP.get(project)
  if (!p) {
    const url = massingUrls().file(project)
    massingRequestLog.push(url)
    p = fetchFn(url)
      .then(async (r) => {
        if (!r.ok) return null
        const j = (await r.json()) as MassingFile
        return j && j.type === 'FeatureCollection' && Array.isArray(j.features) && j.project === project ? j : null
      })
      .catch(() => null)
    fileP.set(project, p)
  }
  return p
}

/** 테스트용 */
export function resetMassingCache(): void {
  indexP = null
  fileP.clear()
  massingRequestLog.length = 0
}
