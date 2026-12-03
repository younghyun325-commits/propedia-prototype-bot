/**
 * P48 D131 단지를 고르면 켜는 레이어(한 곳). 레이어 탭 스위치 "단지를 고르면 관련 레이어 켜기"(기본 켬, uiPrefs autoLayers)가 켜져 있을 때만.
 *
 * 1) 공식 참고 묶음: 아래 5개 중 manifest 상태가 '준비됨'(ready)인 것만 켠다. 지금은 0개다 — 서울플랜+·의제처리구역은 H-06으로 꺼 둔 '준비 중'
 *    (FEATURES.refLayers false → api/map applyRefLayerSwitch), 용도지역·지구단위계획구역·지적도는 P51에서 이었지만 운영은 FEATURES.wmsLayers false라 '준비 중'
 *    (api/map applyWmsSwitch — 브이월드 WMS CORS 없음·운영 주소 키 미등록). 화면 검사 빌드는 셋이 ready라 자동으로 켜진다(D154).
 *    레이어가 준비되면 이 목록에 있어 자동으로 들어온다(준비 중 레이어를 켜는 척하지 않는다).
 * 2) 생활 인프라: 사용자 조건(선호·교육 '꼭'·'있으면 좋음' 모두, 출처는 가리지 않음)에 있는 것만. 대응이 없는 조건(신축·대단지·GTX 등)은 켜지 않는다.
 *    도서관 가까움은 지도에 도서관 레이어가 없어 켤 것이 없다(교육 판정 자료에만 있음). 어린이집·유치원은 자료 확보 전.
 *    초등학교 관련 조건의 '고른 단지 통학구역 외곽선'은 P17부터 단지를 고르면 레이어와 상관없이 옅게 그려져 따로 켜지 않는다.
 * 3) 사용자가 이미 켜 둔 레이어는 그대로, 자동으로 켠 레이어는 주소(layers=)에 넣지 않는다(lib/autoLayerSession).
 */
import type { PanelLayerId } from '../features/map/state/url'

/** 공식 참고 레이어 id(manifest reference 묶음). 실제로 켜는 건 ready인 것만 */
export const OFFICIAL_REF_AUTO: readonly PanelLayerId[] = ['ref-seoulplan', 'ref-uije', 'ref-zoning', 'ref-district', 'ref-cadastral']

/** 켤 대상: 패널 레이어 id + 편의시설 분류 key(infra/poiSelect POI_TREE) */
export interface AutoTarget {
  layers: PanelLayerId[]
  poi: string[]
}

/** 조건(선호 id, config/preferences PREFERENCES) → 생활 인프라 레이어 */
export const CONDITION_INFRA_MAP: Readonly<Record<string, AutoTarget>> = {
  // 초품아·초등학교 가까움 → 학교(초·중·고 한 레이어)
  elementary: { layers: ['schools'], poi: [] },
  elementary_walk: { layers: ['schools'], poi: [] },
  // 중학교 가까움 → 학교
  middle_walk: { layers: ['schools'], poi: [] },
  // 학원가 가까움 → 편의시설 '학원' 분류(하위 분류 모두)
  academy: { layers: [], poi: ['academy'] },
  // 역 가까움 → 지하철역
  station_near: { layers: ['stations'], poi: [] },
  // 광역버스 정류장(판정은 아직 안 하지만 고를 수 있음) → 버스정류장
  express_bus: { layers: ['bus_stops'], poi: [] },
}

/** 고른 조건 + 준비된 공식 참고 레이어 → 켤 대상(순서·중복 정리) */
export function autoTargetFor(prefIds: readonly string[], readyLayerIds: readonly string[]): AutoTarget & { official: PanelLayerId[] } {
  const ready = new Set(readyLayerIds)
  const official = OFFICIAL_REF_AUTO.filter((id) => ready.has(id))
  const layers = new Set<PanelLayerId>(official)
  const poi = new Set<string>()
  for (const id of prefIds) {
    const t = CONDITION_INFRA_MAP[id]
    if (!t) continue
    for (const l of t.layers) layers.add(l)
    for (const k of t.poi) poi.add(k)
  }
  return { layers: [...layers], poi: [...poi], official }
}

export const AUTO_LAYERS_COPY = {
  switch: '단지를 고르면 관련 레이어 켜기',
  help: '공식 참고 중 지금 볼 수 있는 레이어와, 내 조건에 있는 생활 인프라를 켜요.',
  noOfficial: '지금 켤 수 있는 공식 참고 레이어가 없어요',
  autoMark: '단지 선택으로 켬',
} as const
