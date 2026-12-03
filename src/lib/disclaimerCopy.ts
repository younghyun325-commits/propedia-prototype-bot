/**
 * P63-2 결정 A — 면책 문구(영현 승인 2026-11-29, docs/review/PUBLIC_TEXT_P63.md 3절 초안 그대로).
 * 문장을 다듬지 않는다. 바꾸려면 PUBLIC_TEXT_P63.md 초안을 먼저 고치고 영현이 다시 승인한다(tests/p63-2-disclaimer가 초안과 대조).
 * 초안 첫 문장("공공데이터와 입력하신 값으로 계산한 참고용 정보예요.")은 지금 면책 줄 첫 문장(DISCLAIMER_TEXT)과 같은 뜻이라 넣지 않았다(중복).
 */

/** 면책 줄 첫 문장(`/sources` 아래). DS8: 이 문장을 들고 있던 옛 면책 줄 부품(components/Disclaimer)은 쓰는 화면이 없어 지우고 문장만 옮겼다 */
export const DISCLAIMER_TEXT =
  '공공데이터와 입력하신 값으로 계산한 참고용 정보입니다. 실제 대출 한도·금리는 금융회사 심사로, 거래 가격은 시장에서 정해집니다. 투자·법률 판단의 근거가 아니며, 특정 상품·지역의 가입이나 매수를 권하지 않습니다.';

/** 세무 — 목적별 규칙 설명 끝("세금·대출은 개인 상황에 따라 달라요" 자리를 대신함) */
export const DISCLAIMER_TAX = '투자·법률·세무 조언이 아니에요.';
/** 자료 기준일 — 대시보드 면책 줄 "더 알아보기" */
export const DISCLAIMER_DATES = "자료마다 기준일과 출처는 '자료 출처'에서 볼 수 있어요.";
/** 어림값의 한계 — 대시보드 면책 줄 "더 알아보기" */
export const DISCLAIMER_ESTIMATES =
  '계획 모형·걷는 시간·공시지가 같은 값은 어림값이라 실제와 다를 수 있어요.';
/** 이 기기에만 저장 — 목적 고르기 카드·"더 알려 주기" 카드 아래 */
export const DISCLAIMER_STORAGE =
  '입력한 조건과 돈 정보는 이 기기(브라우저)에만 저장되고 서버로 보내지 않아요.';

/** 면책 줄 펼침 이름 */
export const DISCLAIMER_MORE_LABEL = '더 알아보기';
/** 면책 줄 "더 알아보기" 안 문장(순서 그대로) */
export const DISCLAIMER_MORE_LINES = [
  DISCLAIMER_TAX,
  DISCLAIMER_DATES,
  DISCLAIMER_ESTIMATES,
] as const;
