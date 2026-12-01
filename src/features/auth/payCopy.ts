/**
 * A10-2 결제 영역 문구 한 곳. 가격 숫자는 src/data/pay/pricing.json(data-src/pricing.yaml)에서만 — 화면 코드에 금액을 쓰지 않는다.
 * 점수·순위·추천 표현 없음.
 */
import pricing from '../../data/pay/pricing.json';

export const UNIT_PRICE = (pricing as { unit_price_per_item: number }).unit_price_per_item;

const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;

export const PAY_COPY = {
  title: '결제',
  priceLine: (n: number) => `확인 ${n}건 × ${won(UNIT_PRICE)} = ${won(n * UNIT_PRICE)} (프로토타입 임시 가격)`,
  payButton: '테스트 결제하기',
  confirmNotice: '테스트 결제예요. 실제 돈은 나가지 않아요.',
  confirmYes: '테스트 결제 진행',
  confirmNo: '그만두기',
  busy: '결제를 확인하고 있어요…',
  paidBadge: '결제 완료 · 테스트 결제',
  failed: '결제가 되지 않았어요. 잠시 뒤 다시 해 주세요.',
  tossNotReady: '결제 화면 준비 중이에요.',
  serverOff: '서버 연결 준비 중이라 결제할 수 없어요.',
  noItems: '결제할 항목이 없어요.',
  refundedItem: '답을 받지 못해 환불됐어요',
  refundedRequest: '환불됐어요',
  reportLink: '리포트 보기',
} as const;
