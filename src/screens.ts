/** 투자 분석 플로우 화면 정의. 순서 = 이전·다음 버튼 순서. */

export type ScreenId =
  'S01' | 'S02' | 'S03' | 'S04' | 'S05' | 'S06' | 'S07' | 'S08' | 'S09' | 'S10' | 'S11' | 'S12';

export type FundingSubstep = 'assets' | 'common' | 'detail' | 'products' | 'result';

export interface ScreenDef {
  id: ScreenId;
  path: string;
  /** 1~5 */
  step: 1 | 2 | 3 | 4;
  /** STEP 배지 뒤 문구 */
  badge: string;
  title: string;
  description: string;
  /** breadcrumb 마지막 항목 (번호 제외) */
  crumb: string;
  summaryTitle: string;
  /** 2단계 하위 항목 */
  substep?: FundingSubstep;
  /** 표 순서가 아닌 다음 화면이 필요할 때 */
  nextOverride?: ScreenId;
}

export const MAP_DASHBOARD_URL = 'https://propedia-prototype.vercel.app';

export const STEPS = [
  { step: 1, label: '매물 조건', crumb: '새 분석' },
  { step: 2, label: '자금 조달', crumb: '새 분석 · 자금 조달' },
  { step: 3, label: '기회비용 비교', crumb: '새 분석 · 기회비용 비교' },
  { step: 4, label: '조건에 맞는 지역', crumb: '새 분석 · 지역 목록' },
  { step: 5, label: '지도 대시보드', crumb: '' },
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
    crumb: '매물 조건 입력',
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
    crumb: '투자 가능 재산 입력',
    summaryTitle: '자금 요약',
    substep: 'assets',
  },
  {
    id: 'S03',
    path: '/analyze/funding/common',
    step: 2,
    badge: '자금 조달 · 대출 공통 정보',
    title: '소득과 지금 있는 대출을 알려 주세요',
    description: '대출 한도는 연 소득과 기존 대출의 원리금으로 계산해요.',
    crumb: '대출 공통 정보',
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
    crumb: '대출 없이 진행',
    summaryTitle: '자금 요약',
    substep: 'result',
    nextOverride: 'S09',
  },
  {
    id: 'S05',
    path: '/analyze/funding/credit',
    step: 2,
    badge: '자금 조달 · 신용대출',
    title: '직업과 재직 기간을 알려 주세요',
    description: '신용대출 한도 계산에 쓰는 정보예요.',
    crumb: '신용대출 정보',
    summaryTitle: '자금 요약',
    substep: 'detail',
  },
  {
    id: 'S06',
    path: '/analyze/funding/mortgage',
    step: 2,
    badge: '자금 조달 · 주택담보대출',
    title: '살 집과 지금 가진 집을 알려 주세요',
    description: '주택담보대출 한도는 시세, 소재지, 주택 수에 따라 달라져요.',
    crumb: '주택담보대출 정보',
    summaryTitle: '자금 요약',
    substep: 'detail',
  },
  {
    id: 'S07',
    path: '/analyze/funding/credit-products',
    step: 2,
    badge: '자금 조달 · 상품 비교',
    title: '신용대출 상품을 비교해 보세요',
    description: '금리 범위와 최대 한도를 나란히 보여 줘요. 가입·신청은 각 금융회사에서 해요.',
    crumb: '신용대출 상품 비교',
    summaryTitle: '자금 요약',
    substep: 'products',
  },
  {
    id: 'S08',
    path: '/analyze/funding/mortgage-products',
    step: 2,
    badge: '자금 조달 · 상품 비교',
    title: '주택담보대출 상품을 비교해 보세요',
    description: '금리 범위와 최대 한도를 나란히 보여 줘요. 가입·신청은 각 금융회사에서 해요.',
    crumb: '주담대 상품 비교',
    summaryTitle: '자금 요약',
    substep: 'products',
  },
  {
    id: 'S09',
    path: '/analyze/funding/result',
    step: 2,
    badge: '자금 조달 · 조달 가능 금액',
    title: '최종 조달 가능 금액',
    description: '자기자본과 대출 한도를 더한 금액이에요. 계산식과 가정을 함께 보여 줘요.',
    crumb: '최종 조달 가능 금액',
    summaryTitle: '자금 요약',
    substep: 'result',
  },
  {
    id: 'S10',
    path: '/analyze/opportunity',
    step: 3,
    badge: '기회비용 비교',
    title: '이 돈을 다른 곳에 두면 1년에 얼마가 생기나요?',
    description: '예금·적금·우량주 같은 다른 선택지와 비교할 기준을 정해요.',
    crumb: '기회비용 기준',
    summaryTitle: '자금 요약',
  },
  {
    id: 'S11',
    path: '/analyze/required-return',
    step: 3,
    badge: '기회비용 비교 · 필요 수익률',
    title: '최소 얼마나 올라야 예금보다 나을까요?',
    description: '연 비용을 메우려면 집값이 1년에 얼마나 올라야 하는지 계산해요.',
    crumb: '필요 수익률',
    summaryTitle: '자금 요약',
  },
  {
    id: 'S12',
    path: '/analyze/regions',
    step: 4,
    badge: '지역 목록',
    title: '조건에 맞는 강남구 법정동이에요',
    description:
      '고른 조건과 몇 개가 맞는지, 지금 걸린 사업·고시가 무엇인지 사실만 보여 줘요. 순위나 점수는 매기지 않아요.',
    crumb: '조건에 맞는 지역',
    summaryTitle: '선택한 지역',
  },
];

export function screenIndex(id: ScreenId): number {
  return SCREENS.findIndex((s) => s.id === id);
}

export function getScreen(id: ScreenId): ScreenDef {
  const s = SCREENS.find((x) => x.id === id);
  if (!s) throw new Error(`알 수 없는 화면: ${id}`);
  return s;
}

export function prevScreen(id: ScreenId): ScreenDef | undefined {
  const i = screenIndex(id);
  return i > 0 ? SCREENS[i - 1] : undefined;
}

export function nextScreen(id: ScreenId): ScreenDef | undefined {
  const cur = getScreen(id);
  if (cur.nextOverride) return getScreen(cur.nextOverride);
  return SCREENS[screenIndex(id) + 1];
}
