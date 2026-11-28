/**
 * P13 이 앱 → 지도 연결 상태(화면 메모리만, 저장·URL 없음). S13 화면이 채우고 MapView·좌측 패널·인스펙터가 읽는다.
 * - bjd: 고른 법정동(덮개·필터·이동 범위). P39: 지도 범위 상태(state/mapScope.ts) 그 자체 — null = 강남구 전체, 코드 = 그 동
 * - points: 이 앱 단지(아파트·오피스텔) 위치와 조건 상태(joinComplexes 결과)
 * - dongPanel: 좌측 '이 동' 탭 내용, card: 인스펙터 맨 위 이 앱 카드
 * - P14 favoritesPanel: 좌측 '즐겨찾기' 탭, favoriteIds: 지도 위 별(즐겨찾기 자체는 앱 store, URL·네트워크로 나가지 않음)
 * 사용자 입력 값(자산·소득·대출 등)은 여기서 URL·링크로 나가지 않는다(계산된 표시만).
 */
import type { ReactNode } from 'react'
import type { FeatureCollection } from 'geojson'
import { create } from 'zustand'
import type { AgeClass } from '../../../engine/age'

/** P32 단지 조건 비교(신호등) 상태. engine/fit.ts FitStatus와 같다 */
export type AppPointStatus = 'green' | 'blue' | 'yellow' | 'red' | 'gray'
export type AppPoint = {
  /** 이 앱 complex_id(kapt:…, aptseq:…) 또는 officetel_id(OF-…) */
  complexId: string
  /** P14 대표 PNU("필지 보기"), 없으면 null */
  pnu?: string | null
  assetType: 'apartment' | 'officetel'
  name: string
  bjd: string
  lon: number
  lat: number
  /** 위치 출처: 원본 단지 대표점(필지 경계) / 이 앱 GIS 건물 중심점 */
  coord: 'origin' | 'gis_building'
  /** 원본 지도 단지 id(apt:11680-1). 없으면 이 앱에만 있는 단지 */
  originId: string | null
  /** P49 A-2 원본 기록이 같은 자리의 이전 단지(재건축 전)면 그 이름·건축연도. 카드는 그 기록을 접힌 줄로만 보인다 */
  originPrevious?: { name: string; year: number }
  status: AppPointStatus
  /** P34 건물 나이 구분(색 기준 '건물 나이'·줌 16 배지). 없으면 'unknown' */
  age?: AgeClass
  /** P62 D238 지도 위치가 없는 단지(검색에서 골라 카드만 연다 — lon·lat은 NaN, 지도에 그리지 않음) */
  noLocation?: true
}
/** P43 D-1 흐름 카드 ① 단지 확인: 계획된 사업(구역 안일 때만) · "더 보기"에 함께 넣을 인스펙터 섹션(주변 미래 사업·실거래) */
export type AppCardOpts = { flow?: { planned: ReactNode; more: ReactNode } }
export type NoLocation ={ complexId: string; name: string; assetType: 'apartment' | 'officetel'; bjd: string }

export type AppLayerState = {
  bjd: string | null
  dongs: { bjd_code: string; name: string }[]
  points: AppPoint[]
  noLocation: NoLocation[]
  dongPanel: ReactNode
  /** P14 C-2 좌측 '즐겨찾기' 탭 내용(S13 화면이 채움) */
  favoritesPanel: ReactNode
  /** P14 C-2 즐겨찾기한 단지 id(지도 위 작은 별) */
  favoriteIds: string[]
  /** 고른 단지의 이 앱 카드(없으면 null). P43 opts.flow = 관심 단지 흐름 카드 ① 단지 확인 모양(계획된 사업 자리 + "더 보기" 안에 넣을 것) */
  card: (p: AppPoint, opts?: AppCardOpts) => ReactNode
  setBjd: (code: string) => void
  /** P32 C-3 범례 필터: 고른 상태만 보이기(비면 모두). 화면 메모리만 */
  fitFilter: AppPointStatus[]
  /** P34 E-2 색 기준 '건물 나이'일 때 범례 필터(비면 모두). 화면 메모리만 */
  ageFilter: AgeClass[]
  /** P32 C-3 범례 "예산을 넣으면 가격도 비교해요"(예산 미입력일 때만 S13이 채움) */
  noBudget: boolean
  /** P32 C-3 범례 조건 요약 한 줄(칩 바와 같은 함수) */
  conditionLine: string
  /**
   * P17 B-5 초등학교 통학구역(참고): 레이어(기본 꺼짐)와 그릴 도형. 자료가 없으면 zoneLayer null(레이어 패널에 행 없음).
   * zones = 레이어를 켜면 이 동과 겹치는 구역 전체(all) + 고른 단지가 들어간 구역(selected, 레이어와 상관없이 옅게)
   */
  zoneLayer: { on: boolean; toggle: () => void; source: string } | null
  zones: FeatureCollection | null
  /** P31 C-6 지도 맨 위 조건 칩 바(S13 화면이 채움). 위에서부터 조건 칩 바 · 동 칩 · 규제 칩 */
  conditionBar: ReactNode
  /** P38 C-2 대시보드 지도 위 왼쪽 위(보이는 지도 영역 왼쪽 위) 작은 카드 자리 — 첫 방문 안내 */
  dashOverlay: ReactNode
  /** 그 카드의 실제 높이(px, MapScreen ResizeObserver). 신호등 범례가 그만큼 아래에서 시작해 겹치지 않는다 */
  dashOverlayH: number
  /** P39 F-3 구 전체에서 3D 버튼 안내("동을 고르면 3D로 볼 수 있어요")를 보이는 중(v=3d로 구 전체를 열었거나 비활성 3D를 누름) */
  hint3d: boolean
  /** P39 D-2 사람이 채운 조건이 있는가(없으면 동별 탭·동 배지는 "단지 n"만) */
  conditionsFilled: boolean
  /** P39 D-2 [질문으로 채우기](대시보드가 첫 방문 카드와 같은 모달을 연다). 없으면 버튼을 그리지 않음 */
  openQuestions: (() => void) | null
  /** P41 E-1 [내 AI로 채우기](대시보드가 '내 AI로 채우기' 시트를 연다). 없으면 버튼을 그리지 않음 */
  openAiFill: (() => void) | null
  /** P39 E-1 지도 ↔ 동 목록 강조(마우스를 올린 동 코드) */
  hoverDong: string | null
  /** P39 동 이웃(bjd-adjacency.json). 동 범위에서 그 동과 이웃 동의 단지 핀을 보인다 */
  adjacency: Record<string, readonly string[]>
  /** P43 C-3 레이어 탭 "관심 단지만 보기"(기본 끔, 화면 메모리만): 켜면 지도 핀을 관심 단지(favoriteIds)만 */
  interestOnly: boolean
  /** P43 D-2 '근처 중개사' 카드가 펼쳐져 있는 동안만 지도에 그릴 사무소 위치(작은 회색 점, 번호 없음). 접거나 다른 단지를 고르면 빈 배열 */
  brokerDots: { id: string; lon: number; lat: number }[]
}

export const useAppLayer = create<AppLayerState>()(() => ({
  dashOverlay: null,
  dashOverlayH: 0,
  hint3d: false,
  conditionsFilled: false,
  openQuestions: null,
  openAiFill: null,
  hoverDong: null,
  adjacency: {},
  interestOnly: false,
  brokerDots: [],
  bjd: null,
  dongs: [],
  points: [],
  noLocation: [],
  dongPanel: null,
  favoritesPanel: null,
  favoriteIds: [],
  card: () => null,
  setBjd: () => {},
  fitFilter: [],
  ageFilter: [],
  noBudget: false,
  conditionLine: '',
  zoneLayer: null,
  zones: null,
  conditionBar: null,
}))

/**
 * 선택 → 이 앱 단지(원본 단지 apt:{id}는 originId로, 이 앱에만 있는 단지는 cx:{complexId}).
 * P62 D238 noLocation을 주면 위치 없는 단지(cx)도 카드용 점으로(lon·lat NaN, noLocation true) — 지도 그리기·이동에는 넘기지 않는다.
 */
export function appPointFor(points: readonly AppPoint[], sel: { kind: string; id: string } | null, noLocation?: readonly NoLocation[]): AppPoint | null {
  if (!sel) return null
  if (sel.kind === 'apt') return points.find((p) => p.originId === `apt:${sel.id}`) ?? null
  if (sel.kind === 'cx') {
    const p = points.find((x) => x.complexId === sel.id)
    if (p) return p
    const n = noLocation?.find((x) => x.complexId === sel.id)
    return n ? noLocationPoint(n) : null
  }
  return null
}

/** P62 D238 위치 없는 단지를 카드용 점으로(지도에는 그리지 않음 — 위치가 필요한 줄은 "위치 확인 전") */
export function noLocationPoint(n: NoLocation): AppPoint {
  return { complexId: n.complexId, pnu: null, assetType: n.assetType, name: n.name, bjd: n.bjd, lon: NaN, lat: NaN, coord: 'gis_building', originId: null, status: 'gray', noLocation: true }
}

/** 단지 점을 누르면: 원본 단지와 이어져 있으면 원본 인스펙터(apt), 아니면 이 앱 카드만(cx) */
export function selectionFor(p: AppPoint): { kind: 'apt' | 'cx'; id: string } {
  return p.originId ? { kind: 'apt', id: p.originId.replace(/^apt:/, '') } : { kind: 'cx', id: p.complexId }
}
