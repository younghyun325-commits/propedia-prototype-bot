/**
 * DS6 새 단지 상세(`/list?c=<url_id>&d=1`)·담기 시트·찜(`/watch`) 문구 한 곳(D412 — 화면 묶음별 파일).
 * 점수·순위·추천 없이(D400), 거리는 "직선거리"만. 전문 용어는 열린 더보기(MoreRow) 안에서만. 숫자가 들어가는 문구는 함수.
 * 안 맞는 이유 문장은 여기 두지 않는다 — 리스트 이유 표(plainList.reasons) 한 곳에서 가져온다.
 */
import type { StatusKind } from '../ui/tokens';

export type CmpKey = 'type' | 'area' | 'budget' | 'permit' | 'commute' | 'must';

export const plainDetail = {
  backToList: '← 목록',
  /** 펼친 줄 닫기 · 값 모름 표기(plainZoning.close·unknown이 이 값을 가리킴 — DS5-5 C) */
  fold: '접기',
  unknownMark: '확인 불가 ?',
  close: '닫기',
  sheetDown: '상세 닫기',
  /** 한 줄 요약(설명 한 줄) */
  // DS10 S11(D540) 짧게 — "7개 중 4개" 꼴은 그대로(H-79)
  summary: (n: number, m: number) => `${n}개 중 ${m}개 맞아요`,
  summaryNone: '조건을 넣으면 내 조건과 견줘 볼 수 있어요',
  /** DS11 T0(D578) 확인된 조건 없이 단지 주소로 들어온 사람 — 색·n/m·예산 자리 대신 한 줄 + 단추 */
  noCond: '조건을 넣으면 내 기준에 맞는지 색으로 보여 드려요',
  noCondStart: '조건 넣기',
  /** DS10 S12(D543) 판정 기준 보기 목록 이름(읽기 프로그램) */
  criteriaLabel: '판정 기준',
  cmpTitle: '내 조건과 비교',
  cmp: { type: '집 종류', area: '평수', budget: '예산', permit: '구청 허가', commute: '자주 가는 곳', must: '꼭 원한 조건' } as Record<CmpKey, string>,
  /** 배지 글(배지 앞에 기호 ✓ ? – 가 붙으므로 '확인 불가'에 ?를 또 붙이지 않음) */
  state: { ok: '맞아요', no: '아니에요', unknown: '확인 불가' } as Record<StatusKind, string>,
  priceTitle: '가격',
  /** DS5-2 가격 구역 안 펼치는 줄 · 단지 정보 안 평수 줄(펼친 내용 문구는 지연 묶음 detailMore·priceFlow) */
  rentOpen: '전세·월세',
  areaOpen: '평수별 정보',
  moreLoading: '불러오고 있어요',
  permitBadge: '확인 전',
  // DS5-1 F: 역·단지 정보 줄은 정보 박스(copy/plainZoning — 교통·단지 정보)로 옮김, 건물 나이는 plainList builtText 한 곳(D456)
  checkTitle: '확인을 요청하면 이런 걸 알려 드려요',
  /** 확인 질문 기본 항목(data-src/check-questions.yaml 매물 유무·호가·입주 가능 시기)을 쉬운 말로 — 더보기 안 */
  checkBullets: ['지금 살 수 있는 집이 있는지', '부르는 가격이 얼마인지', '언제 들어갈 수 있는지'],
  asOf: (d: string) => `자료 기준일 ${d}`,
  /** DS5-5 A(D503) 근처 중개사무소 — 이름·직선거리·전화만(대표자명 없음 D7), 가까운 순만 */
  /** DS10 S12(D546) 교육 박스 "학원 구성" — 1km 안 분야별 수, 독서실·직업기술 빼고 세기(이 화면 보기만) */
  academy: {
    open: '학원 구성 보기',
    loading: '학원 자료를 불러오고 있어요',
    failed: '학원 자료를 불러오지 못했어요',
    none: '분야별 학원 자료가 없어요',
    total: '1km 안 학원',
    count: (n: number) => `${n.toLocaleString('ko-KR')}곳`,
    exclude: '독서실·직업기술 빼고 세기',
  },
  /** DS10 S12(D550) 같은 자리 이전 단지 기록(옛 P49 A-2) */
  previous: {
    head: (name: string, year: number) => `같은 자리 이전 단지 기록(${name}, ${year}년)`,
    note: '재건축 전 단지 기록이라 이 단지 숫자가 아니에요',
  },
  /** DS10 S12(D548) 평면도 출처 카드 — 링크만 */
  floorplan: {
    label: (m2: number) => `전용 ${m2.toLocaleString('ko-KR', { maximumFractionDigits: 2 })}㎡ 평면도`,
    noDate: '날짜 미상',
    open: '원문',
    unverified: '확인 전',
  },
  /** DS10 S12(D547) 위치 — 미니 지도·로드뷰 새 창 */
  where: {
    title: '위치',
    open: '지도 보기',
    loading: '지도를 불러오고 있어요',
    mapLabel: (name: string) => `${name} 위치 지도`,
    roadview: '로드뷰',
  },
  brokers: {
    title: '근처 중개사무소',
    open: '근처 중개사무소 보기',
    loading: '중개사무소를 찾고 있어요',
    none: '가까운 중개사무소 자료가 없어요',
    sort: '가까운 순이에요',
    call: '전화하기',
    callLabel: (name: string) => `${name}에 전화하기`,
    fail: '중개사무소 자료를 받지 못했어요',
  },
  /** DS5-5 A(D504) 맨 아래 작은 링크 — 단지 이름·id만 복사(조건·돈 값 없음) */
  ai: {
    link: '이 단지를 내 AI에게 물어보기',
    copied: '복사했어요. 내 AI 대화창에 붙여 넣어 주세요.',
    failed: '복사하지 못했어요. 아래 글을 직접 복사해 주세요.',
  },
  sources: '출처: 국토교통부 공개 자료',
  reference: '참고용이에요',
  /** DS10 S11(D540) 화면 아래 접힌 한 줄(펼치면 기준일·출처·참고용) */
  footNote: '참고용 정보예요 · 자세히',
  /** 추정 시세·평형별 최근 거래·한 해 전 비교·가격 흐름·전세·월세를 접은 줄 */
  priceMore: '가격 더 보기',
  cartAdd: '확인 담기',
  cartRemove: '담았어요 · 빼기',
  cartFullWhy: '5곳까지 담을 수 있어요',
  heartOn: '찜 빼기',
  heartOff: '찜하기',
  // 담기 시트
  cart: {
    title: (n: number) => `담은 단지 ${n}/5`,
    empty: '아직 담은 곳이 없어요',
    pick: '지도에서 고르기',
    remove: '빼기',
    detail: '자세히',
    removed: '뺐어요',
    undo: '되돌리기',
    full: '5곳까지 담을 수 있어요',
    gone: '지금 조건에서는 빠진 단지예요',
    match: (n: number, m: number) => `맞는 조건 ${n}/${m}`,
    request: '확인 요청하기',
    close: '닫기',
    label: '담은 단지',
    // DS10 S10(D539) 담은 단지(2곳 이상)를 내 AI에게 비교로 묻는 글 복사(돈 값 없음)
    aiCompare: '담은 단지 AI에게 비교 물어보기',
  },
  // 찜 화면
  watch: {
    title: '찜한 단지',
    empty: '마음에 드는 곳은 ♡를 눌러 찜해 두세요',
    toMap: '지도 보러 가기',
    removed: '찜에서 뺐어요',
    undo: '되돌리기',
    gone: '자료가 바뀌었어요',
    goneRemove: '지우기',
    noCond: '조건을 넣기 전이에요',
    loading: '찜한 단지를 불러오고 있어요',
  },
};
