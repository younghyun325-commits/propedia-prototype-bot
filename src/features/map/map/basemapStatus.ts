/**
 * P42f 배경 지도(브이월드 WMTS) 상태: 키가 비면 타일 주소를 만들지 않고(빈 키로 요청하지 않음), 타일이 연속으로 실패하면 안내를 한 번 띄운다.
 * 순수 함수 + 작은 상태 객체(MapView가 쓴다). 새 외부 지도 서비스는 쓰지 않는다 — 키가 없거나 실패하면 회색 바탕 + 우리 레이어만(D86).
 * 키 값은 어디에도 출력하지 않는다(콘솔은 `[basemap]` 접두어로 원인 한 줄만).
 */
import { BASEMAPS, tileUrl, type BasemapId } from './basemaps'

/** 연속 실패가 이만큼이면 안내(표시 규칙 상수, 규제 값 아님) */
export const BASEMAP_FAIL_THRESHOLD = 5
/** 같은 세션에서 닫은 안내를 다시 띄우지 않게(sessionStorage, 실패하면 메모리만) */
export const BASEMAP_NOTICE_SESSION_KEY = 'propedia-basemap-notice-closed'

export type BasemapNoticeKind = 'no_key' | 'tile_failed'

// P59F D224: 타일이 그림이 아니거나(브이월드 점검 때는 302 → 공지 HTML) 연속으로 실패하면, 원인을 사용자에게 떠넘기지 않고
//   "잠시 못 불러왔고 단지 정보는 그대로"라고만 말한다. 원인(점검·키·서비스 URL)은 콘솔 한 줄과 npm run basemap:check·vworld:diag가 맡는다.
export const BASEMAP_NOTICE_TEXT: Record<BasemapNoticeKind, string> = {
  no_key: '배경 지도를 불러오지 못했어요. 지도 열쇠가 설정되지 않았어요.',
  tile_failed: '배경 지도를 잠시 불러오지 못했어요. 단지 정보는 그대로 볼 수 있어요.',
}

/** 콘솔 한 줄(키 값 없음) */
export const BASEMAP_CONSOLE_TEXT: Record<BasemapNoticeKind, string> = {
  no_key: '[basemap] 키 없음: /api/map-config가 키를 주지 않았어요(배포의 배경 지도 키 환경 변수 확인). 배경 없이 그려요',
  tile_failed: `[basemap] 타일 ${BASEMAP_FAIL_THRESHOLD}번 연속 실패(그림이 아닌 응답 포함): 브이월드 점검 공지·키의 서비스 URL 등록을 확인해 주세요(npm run basemap:check)`,
}

export const hasBasemapKey = (key: string | null | undefined): key is string => typeof key === 'string' && key.trim().length > 0

/** 배경 지도 소스 목록. 키가 비면 빈 배열(브이월드 주소를 만들지 않음) */
export function basemapTileSources(key: string | null | undefined, basemap: BasemapId): { id: string; url: string }[] {
  if (!hasBasemapKey(key)) return []
  const k = key.trim()
  return BASEMAPS[basemap].layers.map((l, i) => ({ id: `basemap-${basemap}-${i}`, url: tileUrl(k, l) }))
}

export const isBasemapSource = (sourceId: string | undefined | null): boolean => !!sourceId && sourceId.startsWith('basemap-')

type SessionLike = Pick<Storage, 'getItem' | 'setItem'>

const defaultSession = (): SessionLike | null => {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage
  } catch {
    return null
  }
}

export interface BasemapTracker {
  /** 지금 보일 안내(없으면 null) */
  readonly notice: BasemapNoticeKind | null
  readonly failures: number
  /** 키가 없다고 알게 됨 → 안내(닫은 적 없으면) */
  noKey(): BasemapNoticeKind | null
  /** 배경 타일 하나 실패 → 연속 실패가 기준에 닿으면 안내 */
  failure(): BasemapNoticeKind | null
  /** 배경 타일 하나 성공 → 연속 실패 수를 0으로 */
  success(): void
  /** 안내 닫기(같은 세션에서 다시 안 뜸) */
  dismiss(): void
}

export function createBasemapTracker(
  opts: { threshold?: number; session?: SessionLike | null; log?: (line: string) => void } = {},
): BasemapTracker {
  const threshold = opts.threshold ?? BASEMAP_FAIL_THRESHOLD
  const session = opts.session === undefined ? defaultSession() : opts.session
  const log = opts.log ?? ((line: string) => console.warn(line))
  let closed = false
  try {
    closed = session?.getItem(BASEMAP_NOTICE_SESSION_KEY) === '1'
  } catch {
    closed = false
  }
  let failures = 0
  let notice: BasemapNoticeKind | null = null
  let logged = false
  const show = (kind: BasemapNoticeKind) => {
    if (!logged) {
      logged = true
      log(BASEMAP_CONSOLE_TEXT[kind])
    }
    if (!closed && !notice) notice = kind
    return notice
  }
  return {
    get notice() {
      return notice
    },
    get failures() {
      return failures
    },
    noKey: () => show('no_key'),
    failure() {
      failures += 1
      return failures >= threshold ? show('tile_failed') : notice
    },
    success() {
      failures = 0
    },
    dismiss() {
      notice = null
      closed = true
      try {
        session?.setItem(BASEMAP_NOTICE_SESSION_KEY, '1')
      } catch {
        // 저장 못 하면 이 지도 화면 동안만 닫힘
      }
    },
  }
}
