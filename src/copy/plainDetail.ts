/**
 * DS6 새 단지 상세(`/list?c=<url_id>&d=1`)·담기 시트·찜(`/watch`) 문구 한 곳(D412 — 화면 묶음별 파일).
 * 점수·순위·추천 없이(D400), 거리는 "직선거리"만. 전문 용어는 열린 더보기(MoreRow) 안에서만. 숫자가 들어가는 문구는 함수.
 * 안 맞는 이유 문장은 여기 두지 않는다 — 리스트 이유 표(plainList.reasons) 한 곳에서 가져온다.
 */
import type { StatusKind } from '../ui/tokens';

export type CmpKey = 'type' | 'area' | 'budget' | 'permit' | 'commute' | 'must';

export const plainDetail = {
  backToList: '← 목록',
  close: '닫기',
  sheetDown: '상세 닫기',
  /** 한 줄 요약(설명 한 줄) */
  summary: (n: number, m: number) => `내 조건 ${n}개 중 ${m}개가 맞아요`,
  summaryNone: '조건을 넣으면 내 조건과 견줘 봐요',
  cmpTitle: '내 조건과 비교',
  cmp: { type: '집 종류', area: '평수', budget: '예산', permit: '구청 허가', commute: '자주 가는 곳', must: '꼭 원한 조건' } as Record<CmpKey, string>,
  /** 배지 글(배지 앞에 기호 ✓ ? – 가 붙으므로 '확인 불가'에 ?를 또 붙이지 않음) */
  state: { ok: '맞아요', no: '아니에요', unknown: '확인 불가' } as Record<StatusKind, string>,
  priceTitle: '가격',
  priceNone: '가격 자료가 아직 없어요',
  moreTitle: '더 알아보기',
  permitOk: '허가 없이 살 수 있는 곳이에요',
  permitBadge: '확인 전',
  station: (name: string, m: number) => `${name}역 직선 ${m.toLocaleString('ko-KR')}m`,
  stationNone: '가까운 역 확인 불가 ?',
  near: {
    straight: '역까지는 직선거리예요',
    commute: (min: number) => `자주 가는 곳까지 ${min}분쯤`,
    commuteNone: '자주 가는 곳까지는 확인 불가 ?',
  },
  info: {
    built: (n: number) => `지은 지 ${n}년`,
    builtNone: '지은 해 확인 불가 ?',
    households: (n: number) => `${n.toLocaleString('ko-KR')}세대`,
    householdsNone: '세대 수 확인 불가 ?',
    dongs: (n: number) => `${n}개 동`,
    dongsNone: '동 수 확인 불가 ?',
  },
  checkTitle: '확인을 요청하면',
  /** 확인 질문 기본 항목(data-src/check-questions.yaml 매물 유무·호가·입주 가능 시기)을 쉬운 말로 — 더보기 안 */
  checkBullets: ['지금 살 수 있는 집이 있는지', '부르는 가격이 얼마인지', '언제 들어갈 수 있는지'],
  asOf: (d: string) => `자료 기준일 ${d}`,
  sources: '출처: 국토교통부 공개 자료',
  reference: '참고용이에요',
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
  },
  // 찜 화면
  watch: {
    title: '찜한 단지',
    empty: '마음에 드는 곳을 하트로 모아 보세요',
    toMap: '지도 보러 가기',
    removed: '찜에서 뺐어요',
    undo: '되돌리기',
    gone: '자료가 바뀌었어요',
    goneRemove: '지우기',
    noCond: '조건 넣기 전',
    loading: '찜한 단지를 불러오는 중',
  },
};
