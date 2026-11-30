/**
 * 투자 분석 플로우 화면 정의(표 순서).
 * 실제 이전·다음 순서는 사용자 선택에 따라 engine/flow.ts가 정한다.
 */

export type ScreenId =
  | 'S01'
  | 'S02'
  | 'S03'
  | 'S04'
  | 'S05'
  | 'S06'
  | 'S07'
  | 'S08'
  | 'S09'
  | 'S10'
  | 'S11'
  | 'S12'
  | 'S13'
  | 'S14'
  | 'S15'
  | 'S16'
  | 'S17';

export type FundingSubstep = 'assets' | 'common' | 'detail' | 'products' | 'result';

export interface ScreenDef {
  id: ScreenId;
  path: string;
  /** 1~7 */
  step: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  /** STEP 배지 뒤 문구 */
  badge: string;
  /** StepHeader 제목 */
  title: string;
  description: string;
  /** 짧은 이름: breadcrumb 마지막 항목, 앞 화면의 "다음 · {navLabel}" 버튼, 진행 상황 목록 */
  navLabel: string;
  summaryTitle: string;
  /** 2단계 하위 항목 */
  substep?: FundingSubstep;
}

// P28 short = 사이드바를 좁혔을 때(컨테이너 248px 미만) 번호 옆에 보이는 짧은 이름
export const STEPS = [
  { step: 1, label: '매물 조건', short: '조건', crumb: '새 분석' },
  { step: 2, label: '자금 조달', short: '자금', crumb: '새 분석 · 자금 조달' },
  { step: 3, label: '기회비용 비교', short: '기회비용', crumb: '새 분석 · 기회비용 비교' },
  { step: 4, label: '조건에 맞는 지역', short: '지역', crumb: '새 분석 · 지역 목록' },
  { step: 5, label: '동네 지도', short: '지도', crumb: '새 분석 · 동네 지도' },
  // P14: S14 즐겨찾기 정리(기본형). P18: S15 중개사무소 찾기·S16 통화 준비·S17 통화 기록(연락 준비)
  { step: 6, label: '즐겨찾기 정리', short: '즐겨찾기', crumb: '새 분석 · 즐겨찾기 정리' },
  { step: 7, label: '연락 준비', short: '연락', crumb: '새 분석 · 연락 준비' },
] as const;

export const FUNDING_SUBSTEPS: { key: FundingSubstep; label: string }[] = [
  { key: 'assets', label: '재산·대출 여부' },
  { key: 'common', label: '대출 공통 정보' },
  { key: 'detail', label: '대출 상세 정보' },
  { key: 'products', label: '상품 옵션 비교' },
  { key: 'result', label: '조달 가능 금액' },
];

export const SCREENS: ScreenDef[] = [
  {
    id: 'S01',
    path: '/analyze/conditions',
    step: 1,
    badge: '매물 조건',
    title: '어떤 매물을 찾고 계세요?',
    description: '고른 조건은 오른쪽에 바로 정리돼요. 다음 단계에서도 언제든 바꿀 수 있어요.',
    navLabel: '매물 조건 입력',
    summaryTitle: '조건 요약',
  },
  {
    id: 'S02',
    path: '/analyze/funding',
    step: 2,
    badge: '자금 조달',
    title: '지금 투자에 쓸 수 있는 돈은 얼마인가요?',
    description:
      '바로 쓸 수 있는 현금과 처분할 자산을 더해 자기자본을 정하고, 대출을 함께 쓸지 골라요.',
    navLabel: '투자 가능 재산 입력',
    summaryTitle: '자금 요약',
    substep: 'assets',
  },
  {
    id: 'S03',
    path: '/analyze/funding/common',
    step: 2,
    badge: '자금 조달 · 대출 공통 정보',
    title: '소득과 지금 있는 대출을 알려 주세요',
    description: '대출 종류와 상관없이 한도 계산에 공통으로 쓰는 정보예요. 잔액만 알아도 괜찮아요.',
    navLabel: '대출 공통 정보',
    summaryTitle: '자금 요약',
    substep: 'common',
  },
  {
    id: 'S04',
    path: '/analyze/funding/no-loan',
    step: 2,
    badge: '자금 조달 · 대출 없음',
    title: '대출 없이 자기자본으로 계산할게요',
    description:
      '대출 정보 입력은 건너뛰어요. 나중에 대출을 함께 보고 싶으면 언제든 돌아올 수 있어요.',
    navLabel: '대출 없이 진행',
    summaryTitle: '자금 요약',
    substep: 'result',
  },
  {
    id: 'S05',
    path: '/analyze/funding/credit',
    step: 2,
    badge: '자금 조달 · 신용대출',
    title: '직업과 재직 기간을 알려 주세요',
    description: '신용대출은 소득과 직업, 재직 기간을 보고 금융회사가 한도와 금리를 정해요.',
    navLabel: '신용대출 정보',
    summaryTitle: '자금 요약',
    substep: 'detail',
  },
  {
    id: 'S06',
    path: '/analyze/funding/mortgage',
    step: 2,
    badge: '자금 조달 · 주택담보대출',
    title: '살 집과 지금 가진 집을 알려 주세요',
    description:
      '주택 가격 대비 대출 비율(LTV)과 가격 구간 한도는 집이 있는 곳과 내 주택 수에 따라 달라져요.',
    navLabel: '주택담보대출 정보',
    summaryTitle: '자금 요약',
    substep: 'detail',
  },
  {
    id: 'S07',
    path: '/analyze/funding/credit-products',
    step: 2,
    badge: '자금 조달 · 상품 비교',
    title: '신용대출 상품을 비교해 보세요',
    description:
      '금리 범위와 최대 한도를 나란히 보여 줘요. 실제 금리·한도는 금융회사 조회 결과로 정해져요.',
    navLabel: '신용대출 상품 비교',
    summaryTitle: '자금 요약',
    substep: 'products',
  },
  {
    id: 'S08',
    path: '/analyze/funding/mortgage-products',
    step: 2,
    badge: '자금 조달 · 상품 비교',
    title: '주택담보대출 상품을 비교해 보세요',
    description:
      '한도는 LTV·가격 구간·DSR 중 가장 작은 금액으로 정해져서, 같은 금융권 상품은 한도가 같을 수 있어요',
    navLabel: '주택담보대출 상품 비교',
    summaryTitle: '자금 요약',
    substep: 'products',
  },
  {
    id: 'S09',
    path: '/analyze/funding/result',
    step: 2,
    badge: '자금 조달 · 조달 가능 금액',
    title: '최종 조달 가능 금액',
    description:
      '지금 조건으로 마련할 수 있는 돈과, 이 돈으로 살 수 있는 최대 시세를 함께 보여 줘요.',
    navLabel: '최종 조달 가능 금액',
    summaryTitle: '자금 요약',
    substep: 'result',
  },
  {
    id: 'S10',
    path: '/analyze/opportunity',
    step: 3,
    badge: '기회비용 비교',
    title: '이 돈을 예금에 두면 어떻게 될까요?',
    description:
      '집에 묶이는 자기자본과 대출 상환액을 세후 예금에 넣었을 때와 비교할 기준을 정해요.',
    navLabel: '기회비용 기준',
    summaryTitle: '자금 요약',
  },
  {
    id: 'S11',
    path: '/analyze/required-return',
    step: 3,
    badge: '기회비용 비교 · 필요 상승률',
    title: '집값이 얼마나 오르면 예금과 같아질까요?',
    description:
      '같은 돈을 세후 예금에 넣은 경우의 보유기간 말 금액과 같아지는 연 상승률을 계산해요.',
    navLabel: '필요 상승률',
    summaryTitle: '자금 요약',
  },
  {
    id: 'S12',
    path: '/analyze/regions',
    step: 4,
    badge: '지역 목록',
    title: '조건에 맞는 강남구 법정동이에요',
    description:
      '고른 조건에 맞는 단지 수와 사실 지표, 동에 붙은 계획·사업 고시를 보여 줘요. 순위나 점수는 매기지 않아요.',
    navLabel: '조건에 맞는 지역',
    summaryTitle: '선택한 지역',
  },
  {
    id: 'S13',
    path: '/analyze/map',
    step: 5,
    badge: '동네 지도',
    title: '고른 동네를 지도에서 봐요',
    description:
      '고른 법정동만 또렷하게 보여 줘요. 단지 색, 계획·사업 고시, 학교·역을 함께 볼 수 있어요.',
    navLabel: '동네 지도',
    summaryTitle: '선택한 지역',
  },
  {
    id: 'S14',
    // A01 D268: S14~S17은 `/pro` 아래(옛 주소 `/analyze/…`는 src/app/routes/legacyRedirects.ts가 한 번에 보냄)
    path: '/pro/analyze/favorites',
    step: 6,
    badge: '즐겨찾기 정리',
    title: '별표한 곳을 정리해요',
    description: '지도에서 별표한 단지와 필지를 모아 보여 줘요. 메모를 남기고 순서를 바꿀 수 있어요. 순위나 점수는 매기지 않아요.',
    navLabel: '즐겨찾기 정리',
    summaryTitle: '즐겨찾기',
  },
  {
    id: 'S15',
    path: '/pro/analyze/agents',
    step: 7,
    badge: '연락 준비 · 중개사무소 찾기',
    title: '즐겨찾기 단지 근처 중개사무소예요',
    description:
      '공개된 등록 정보(사무소명·등록번호·주소·전화)만 보여 줘요. 순위나 평점은 매기지 않아요. 연락할 곳을 담아 두세요.',
    navLabel: '중개사무소 찾기',
    summaryTitle: '연락 준비',
  },
  {
    id: 'S16',
    path: '/pro/analyze/call-prep',
    step: 7,
    badge: '연락 준비 · 통화 준비',
    title: '통화 전에 말할 것과 물어볼 것을 정리해요',
    description:
      '켠 조건만 통화 대본에 들어가요. 참고 정보는 나만 보는 정보예요. 이 내용은 이 기기에만 저장돼요.',
    navLabel: '통화 준비',
    summaryTitle: '연락 준비',
  },
  {
    id: 'S17',
    path: '/pro/analyze/call-log',
    step: 7,
    badge: '연락 준비 · 통화 기록',
    title: '통화한 내용을 남겨요',
    description: '통화 하나에 기록 하나. 호가는 추정 범위와 나란히 위치만 보여 줘요.',
    navLabel: '통화 기록',
    summaryTitle: '연락 준비',
  },
];

export function getScreen(id: ScreenId): ScreenDef {
  const s = SCREENS.find((x) => x.id === id);
  if (!s) throw new Error(`알 수 없는 화면: ${id}`);
  return s;
}

/** 다음 버튼 문구: "다음 · {다음 화면 navLabel}" */
export function nextButtonLabel(next: ScreenDef): string {
  return `다음 · ${next.navLabel}`;
}
