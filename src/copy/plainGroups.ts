/**
 * DS12-B 목록 세 묶음·페이지 단추·상세 "내 조건과 비교" 줄 문구(새 파일 — plainList는 MCP 묶음에 들어 있어 바꾸면 묶음 버전이 바뀜).
 */
const n = (x: number) => x.toLocaleString('ko-KR');

export const plainGroups = {
  fitTitle: (x: number) => `예산에 맞아요 ${n(x)}곳`,
  overTitle: (x: number) => `예산을 넘어요 ${n(x)}곳`,
  unknownTitle: (x: number) => `가격을 확인하고 있어요 ${n(x)}곳`,
  allTitle: (x: number) => `단지 ${n(x)}곳`,
  pagerLabel: '페이지',
  prev: '이전 페이지',
  next: '다음 페이지',
  page: (p: number) => `${p}페이지`,
  /** B3 상세 비교 줄 */
  more: '자세히',
  otherTitle: '그 밖의 정보',
  planTitle: '개발 계획',
  planNone: '근처 계획이 없어요',
  planNoSelf: '이 단지의 계획은 없어요',
  regTitle: '규제',
  /** B4 토지거래허가구역 줄 */
  permitTitle: '토지거래허가구역',
  permitIn: '허가가 필요해요',
  /** 예산 줄 결과(목록 묶음 이름과 같은 말) */
  budgetOver: '예산을 넘어요',
  regOut: '허가 구역이 아니에요',
  /** DS12-C C0-1(D596) 카드 평수 기준 한 줄 */
  pyeongNote: '평수는 전용면적 기준이에요',
  pyeongHelpTitle: '평수',
  /** B2 상세 머리 */
  priceTradeTitle: '가격·거래',
};
