/**
 * DS4 새 리스트 화면(`/list` — 지도 + 목록) 문구 한 곳(D412 — 화면 묶음별 파일). 점수·순위·추천 말 없이(D400), 거리는 "직선"만.
 * 전문 용어는 열린 더보기(MoreRow) 안에서만. 숫자가 들어가는 문구는 함수.
 */
import type { ExcludeCode, ListupCondId } from '../engine/listup/types';
import type { Purpose } from '../domain/purpose';

export type LensPurpose = Exclude<Purpose, 'unset'>;

/**
 * D456 건물 나이 한 곳(새 화면 — 카드·고른 카드·찜·상세 단지 정보). "n년 차"는 쓰지 않는다(D311 — 셈법이 사람마다 달라서).
 * n = 자료 기준 해 − 사용승인 해(listV2Model builtYears — 설명 문장 "준공 후 n년"과 같은 셈).
 */
export const builtAgoText = (n: number): string => `${n.toLocaleString('ko-KR')}년 됐어요`;
/** "2018년에 지었어요 · 8년 됐어요" */
export const builtText = (year: number, n: number): string => `${year}년에 지었어요 · ${builtAgoText(n)}`;

/** DS5-1 G(D463) 허가 구역 한 문장 — 배지·주의 줄·조건 "아니에요" 줄이 같은 글(전에는 "필요"·"필요해요"·"필요한 곳이에요" 세 가지) */
const PERMIT_SENTENCE = '살 때 구청 허가를 받아야 해요';
/** 렌즈(누구 기준) 설명 — 제목과 더보기가 같은 뜻을 두 번 쓰지 않게 한 곳 */
const LENS_NOTE = '보는 기준만 바뀌고 목록 순서는 그대로예요';

export const plainList = {
  count: (n: number) => `단지 ${n.toLocaleString('ko-KR')}곳`,
  sortLabel: '맞는 순',
  /** 더보기(MoreRow) 개조식 — 전문 용어는 여기서만 */
  more: {
    sort: ['조건을 많이 맞춘 단지부터 보여줘요'],
    reg: ['아파트는 토지거래허가구역이에요', '직접 살 집만 살 수 있어요'],
    lens: ['고른 사람에게 중요한 점을 앞에 보여 줘요'],
  },
  changeCond: '조건 바꾸기',
  tabs: { apt: '아파트', officetel: '오피스텔' },
  tabsLabel: '집 종류',
  allMatch: '모두 맞아요',
  someMatch: (n: number) => (n > 0 ? `${n}개 맞아요` : '확인할 게 있어요'),
  dividerTitle: '여기까지 모두 맞아요',
  dividerSub: (n: number) => `일부만 맞는 단지 ${n}곳`,
  excludedOpen: (n: number) => `안 맞는 단지 ${n}곳 보기`,
  excludedTitle: (n: number) => `안 맞는 단지 ${n}곳`,
  excludedBack: '맞는 단지 보기',
  /** 엔진 이유 코드 → 쉬운 말(지시 표 그대로) */
  reasons: {
    TYPE: '원하는 집 종류가 아니에요',
    NO_AREA: '원하는 평수가 없어요',
    PRICE: '예산보다 비싸요',
    REG: '살 때 구청 허가가 필요한 곳이에요',
    COMMUTE: '자주 가는 곳에서 멀어요',
    MUST: '꼭 원한 조건이 없어요',
  } as Record<ExcludeCode, string>,
  relaxTitle: '조건을 조금 넓혀 볼까요?',
  relaxApply: '바꿔 보기',
  changed: '조건을 바꿨어요',
  undo: '되돌리기',
  emptyTitle: '조건을 먼저 넣어 주세요',
  emptyStart: '조건 넣기',
  loading: '단지를 찾고 있어요',
  loadFail: '단지 자료를 받지 못했어요',
  retry: '다시 받기',
  pinNoPrice: '가격 ?',
  /** DS5-5 P0-2(D500): 지도 점이 없는 단지(9곳) — 카드 작은 글씨 */
  noLocation: '지도 위치를 확인하고 있어요',
  /** DS5-4 C 카드 이름 옆 배지 — 이 단지의 정비사업 종류 + 쉬운 단계(plainZoning.redev.badge와 같은 모양) */
  redevBadge: (kind: string, stage: string | null) => `${kind} ${stage ?? '단계 확인 불가'}`,
  stationTag: (name: string, m: number) => `${name}역 직선 ${m.toLocaleString('ko-KR')}m`,
  /** D456 건물 나이 짧은 꼴(카드 이름 뒤) — builtText와 같은 셈 */
  builtAgo: (n: number) => builtAgoText(n),
  priceRange: (a: string, b: string) => `매매 ${a}~${b}`,
  priceAbout: (a: string) => `매매 약 ${a}`,
  headerPill: '내 조건에 맞는 단지',
  homeLabel: '홈으로',
  layersOpen: '지도에 같이 보기',
  cartAdd: '확인 담기',
  cartAdded: '담았어요 ✓',
  detail: '자세히 보기',
  cartFull: '확인은 5곳까지 담을 수 있어요',
  whyTitle: (n: number) => `왜 ${n}개만 맞나요?`,
  whyRest: "나머지는 '자세히 보기'에서 볼 수 있어요",
  unknownCount: (n: number) => `확인 못 한 조건 ${n}개`,
  layersTitle: '지도에 같이 보기',
  /** DS10 S11(D540) 지도 위 레이어 상자 단추: 눈에는 짧게(앞말은 읽기 프로그램에) */
  layersTitleMap: '지도에',
  layersTitleShort: '같이 보기',
  layers: { complex: '단지', reg: '규제', area: '단지 경계', subway: '지하철역', school: '학교', bus: '버스 정류장', mart: '대형마트', hospital: '병원', park: '공원', redev: '개발 계획', farRed: '멀리서도 안 맞는 단지 보기', farGray: '멀리서도 판단 못 한 단지 보기', zoning: '땅 쓰임새', district: '지구단위계획', cadastral: '지적도', schoolZone: '통학구역', brokers: '중개사무소', gosiParcel: '알림 구역 땅' },
  /** DS10 S5 레이어 패널 묶음 제목(D532) */
  layerGroups: { complex: '단지', reg: '규제', move: '교통·학교', life: '생활', plan: '개발 계획', official: '공식 지도' },
  /** 묶음 아래 11px 한 줄(접힘 없이 짧게) */
  layerGroupNote: { reg: '빨간 테두리는 살 때 허가가 필요한 곳이에요', official: '브이월드 지도를 그대로 겹쳐요. 확대해야 보여요' } as Partial<Record<'complex' | 'reg' | 'move' | 'life' | 'plan' | 'official', string>>,
  wmsChecking: '확인하고 있어요',
  wmsPending: '지금은 이 지도를 받지 못해요',
  wmsRetry: '다시 시도',
  basemapTitle: '배경 지도',
  basemaps: { base: '기본', gray: '회색', satellite: '위성', hybrid: '하이브리드' },
  colorModeTitle: '색 기준',
  colorModes: { fit: '조건 비교', age: '건물 나이' },
  ageBadgeSwitch: '지은 햇수 보기',
  loanSwitch: '대출 더해 보기',
  loanSwitchNote: '끄면 대출 없이 쓸 수 있는 돈으로만 봐요',
  ageLabels: { young: '리모델링 연한 전', remodel: '리모델링 연한 지남', rebuild: '재건축 연한 지남', unknown: '지은 날짜 없음' },
  ageRuleNote: '연한은 확인 전 규칙 값이에요',
  /** DS10 S7(D535) 2D·3D 단추(색 기준 상자 위) · 북쪽 위로 · 느린 기기 안내 · 3D 건물 범례(접힌 안쪽, 3D일 때만) */
  /** DS10 S12 레이어 패널 더 보기(LayerExtras) */
  layerExtras: {
    zoomHint: '더 확대하면 보여요',
    zoomTo: '여기까지 확대',
    auto: '단지를 고르면 관련 레이어 켜기',
    watchOnly: '찜한 단지만 보기',
    marks: '지도 위 표시',
    markNames: { redev: '개발 계획 구역(점선)', gosiParcel: '알림 구역 땅', schoolZone: '통학구역 경계(점선)' } as Record<string, string>,
    parcelKinds: '실선 포함 · 점선 포함될 수 있음 · 가는 점선 참고',
    bus: '정류장을 누르면 노선이 보여요',
    zoningIndex: '땅 쓰임새 색 보기',
    seoulRefTitle: '서울시 참고 지도',
    seoulRef: '이용 조건 때문에 보여 드리지 않아요',
  },
  /** DS10 S12(D553~D559) 늦게 받는 지도 묶음(mapExtras) — 시설 카드·반경·버스 노선·레이어 패널 더 보기 */
  extras: {
    noName: '이름 없음',
    kinds: { subway: '지하철역', school: '학교', bus: '버스 정류장', mart: '대형마트', hospital: '병원', park: '공원', brokers: '중개사무소' } as Record<string, string>,
    radius: (m: number) => (m >= 1000 ? `반경 ${m / 1000}km` : `반경 ${m}m`),
    radiusCount: (m: number, n: number) => `${m >= 1000 ? `${m / 1000}km` : `${m}m`} 안 목록 단지 ${n.toLocaleString('ko-KR')}곳(직선거리)`,
    routeNote: '정류장을 순서대로 이은 선이에요. 실제 도로와 다를 수 있어요',
    close: '닫기',
  },
  map3d: {
    group: '지도 보기',
    views: { '2d': '2D', '3d': '3D' },
    north: '↑ 북쪽 위로',
    slow: '이 기기에서는 3D가 느려서 2D로 바꿨어요',
    legendTitle: '3D 건물',
    rows: { cx: '단지 건물은 단지 색이에요', ctx: '단지 밖 건물은 연한 회색이에요', flat: '높이 자료가 없으면 바닥만 그려요' },
    source: '높이: GIS건물통합정보(국토교통부)',
    /** DS10 S8(D536) 보기 시점 [지금 | 미래 모습] + 켜면 지도 아래 11px 한 줄 */
    futureGroup: '보기 시점',
    futureViews: { now: '지금', future: '미래 모습' },
    futureNote: '계획은 바뀔 수 있어요',
  },
  /** D23 아무것도 고르지 않았을 때 지도 아래 11px */
  mapHint: '지도에서 단지를 누르면 자세히 볼 수 있어요',
  /** DS9 R1 지도 색 범례(접힘) — 스위치 글은 layers.farRed·farGray */
  legendTitle: '색 기준',
  legendLabel: '지도 색 기준',
  legendFarNote: '멀리 보면 초록·파랑만 보여요',
  /** DS5-3 생활 점은 가까이 볼 때만 */
  layersZoomNote: '버스·마트·병원·공원은 확대하면 보여요',
  legendReg: '빨간 테두리는 살 때 허가가 필요한 곳이에요',
  /** DS10 S11(D540) 지도 범례에 보이는 짧은 이름(문장은 읽기 프로그램·마우스 올림) */
  legendRegShort: '허가 필요',
  regBadge: PERMIT_SENTENCE,
  /** DS10 S9(D537) 상단 `내 목적 ✎`(v5.2 이름 4가지 — domain/purpose PURPOSE_LABEL) · 살펴볼 유형 칩 · 경매 안내 카드(링크만) */
  // DS10 S11(D540) 짧게
  /** 연필은 그림(CSS .v2l-pencil — DS10 S12-4 D575, 처음 보이는 글 절반 이하) */
  purposeButton: '목적',
  /** DS10 S12-4(D574) 목적 옆 `조건 n/m` 칩(누르면 조건 목록, 읽기 이름 condChipName) */
  condChip: '조건',
  condChipName: '내 조건',
  purposeGroup: '내 목적 고르기',
  typesTitle: '살펴볼 유형',
  types: { outside_permit: '허가 없는 곳', in_redev: '정비구역 안', officetel: '오피스텔', new_built: '신축', large: '대단지', station: '역 가까움' },
  typesCount: (n: number) => `${n}곳`,
  typesEmpty: '고른 유형에 맞는 단지가 없어요',
  auctionTitle: '경매로 나온 집',
  auctionLine: '법원경매정보에서 직접 볼 수 있어요',
  auctionLink: '법원경매정보',
  lensTitle: '누구 기준으로 볼까요?',
  lens: { first_home: '첫 집', move_up: '갈아타기', remote_investor: '투자' } as Record<LensPurpose, string>,
  lensNote: LENS_NOTE,
  moreButton: '더 보기',
  collapse: '목록 접기',
  /** DS10 S12(D565) 패널 너비 손잡이 */
  panelResize: '목록 너비 바꾸기',
  close: '닫기',
  topPill: (n: number, m: number) => `내 조건 ${n}개 · 맞는 단지 ${m}곳`,
  topPillList: '목록',
  cartPill: (n: number) => `담은 단지 ${n}/5 · 확인 요청하기`,
  mapLabel: '단지 지도',
  /** 조건별 좋은 말·아쉬운 말·모름(카드 장단점 한 줄·"왜 n개만 맞나요?") — 숫자 없음 */
  cond: {
    price_margin: { ok: '예산 안에 들어와요', no: '예산보다 비싸요', name: '가격' },
    commute: { ok: '자주 가는 곳이 가까워요', no: '자주 가는 곳에서 멀어요', name: '자주 가는 곳' },
    station_near: { ok: '역이 가까워요', no: '역이 멀어요', name: '역 거리' },
    large_complex: { ok: '세대가 많은 단지예요', no: '세대가 적은 단지예요', name: '세대 수' },
    newish: { ok: '지은 지 오래되지 않았어요', no: '지은 지 오래됐어요', name: '지은 해' },
    school_near: { ok: '초등학교가 가까워요', no: '초등학교가 멀어요', name: '초등학교 거리' },
    academy: { ok: '학원이 많은 편이에요', no: '학원이 적은 편이에요', name: '학원 수' },
    outside_land_permit: { ok: '허가 없이 살 수 있어요', no: PERMIT_SENTENCE, name: '허가 여부' },
    redevelopment: { ok: '다시 짓는 계획이 있어요', no: '다시 짓는 계획은 없어요', name: '다시 짓는 계획' },
    fee_level: { ok: '관리비가 낮은 편이에요', no: '관리비가 높은 편이에요', name: '관리비' },
  } as Record<ListupCondId, { ok: string; no: string; name: string }>,
  unknownOf: (name: string) => `${name} 확인 불가`,
  /** DS6 상세: 주소의 단지를 못 찾음 · 찜이 다 참(store/favorites 30곳) */
  detailMissing: '이 단지를 찾지 못했어요',
  /** DS11 T0(D578) 확인된 조건 없이 없는 단지 주소로 들어옴 → `/list` 빈 화면 위 한 줄 */
  missingNoCond: '찾는 단지가 없어요',
  heartFull: '찜은 30곳까지 할 수 있어요',
  /** DS6 P1: "모두 맞아요"가 0곳일 때 구분선 대신 안내 한 줄 + 가장 많이 막는 조건 칩(숫자 없음) */
  noAll: '꼭 다 맞는 곳은 아직 없어요 · 가장 가까운 곳부터 보여드려요',
  blocker: {
    TYPE: '집 종류가 가장 많이 막아요',
    NO_AREA: '평수가 가장 많이 막아요',
    PRICE: '예산이 가장 많이 막아요',
    REG: '구청 허가가 가장 많이 막아요',
    COMMUTE: '자주 가는 곳이 가장 많이 막아요',
    MUST: '꼭 원한 조건이 가장 많이 막아요',
  } as Record<ExcludeCode, string>,
  permitCaution: PERMIT_SENTENCE,
  // ── DS5-1 ──
  /** B 몇 개 중 몇 개(H-79 — 백분율·점수 표기는 결정 전) */
  matchOf: (total: number, met: number) => `${total}개 중 ${met}개 맞아요`,
  matchNone: '견줄 조건이 아직 없어요',
  tagsLabel: '특징',
  matchMet: '맞은 조건',
  matchUnmet: '안 맞거나 확인하지 못한 조건',
  sortTitle: '정렬',
  sort: { match: '맞은 개수순', price_asc: '가격 낮은 순', price_desc: '가격 높은 순', name: '이름순' } as Record<'match' | 'price_asc' | 'price_desc' | 'name', string>,
  /** C 두 구역 */
  goodTitle: (n: number) => `내 조건에 맞는 단지 ${n.toLocaleString('ko-KR')}곳`,
  lessTitle: (n: number) => `조건에 덜 맞는 단지 ${n.toLocaleString('ko-KR')}곳`,
  lessOpen: '펼치기',
  lessClose: '접기',
  /** DS10 S2 예산 묶음(예산이 있을 때만 — 없으면 한 목록) */
  // DS10 S11(D540) 처음 보이는 글 줄이기 — 짧은 묶음 이름
  fitTitle: (n: number) => `예산 안 ${n.toLocaleString('ko-KR')}곳`,
  overTitle: (n: number) => `예산을 넘는 단지 ${n.toLocaleString('ko-KR')}곳`,
  unknownTitle: (n: number) => `가격을 모르는 단지 ${n.toLocaleString('ko-KR')}곳`,
  allTitle: (n: number) => `단지 ${n.toLocaleString('ko-KR')}곳`,
  /** 예산이 없을 때만 목록 위 한 줄(DS10 2절 — /pro 예산 넣기 안내 띠) */
  budgetHint: '예산을 넣으면 색이 정확해져요',
  budgetHintGo: '넣기',
  /** 동별 머리 경로(동 이름은 자료 이름) */
  dongPathRoot: '강남구 전체',
  dongCountsLabel: (g: number, b: number, y: number) => `초록 ${g}곳, 파랑 ${b}곳, 노랑 ${y}곳`,
  /** D 동별 */
  groupLabel: '보는 방식',
  group: { cx: '단지별', dong: '동별', plan: '개발 계획' } as Record<'cx' | 'dong' | 'plan', string>,
  /** DS10 S12(D567) 목록 "개발 계획" 보기(옛 `/pro` 사업·고시 탭 — 쉬운 말 규칙으로 '고시'는 '공식 알림') */
  plan: {
    loading: '개발 계획을 불러오고 있어요',
    none: '개발 계획 자료가 없어요',
    noStage: '단계 확인 불가 ?',
    project: '사업 구역',
    notice: '알림 구역',
    map: '지도에서 보기',
  },
  dongHead: (good: number, all: number) => `맞는 단지 ${good}곳 / 전체 ${all}곳`,
  dongMap: (dong: string) => `${dong} 지도에서 보기`,
  /** D 검색 */
  searchLabel: '단지 이름으로 찾기',
  searchNone: '이 이름의 단지를 찾지 못했어요',
  searchOutside: '내 조건 밖이에요',
};
