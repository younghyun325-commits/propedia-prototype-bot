/**
 * P22 금융회사명 → 은행 로고(bank_key) 한 곳.
 * - 상품 목록의 은행 이름은 finlife 공시의 금융회사명(kor_co_nm) 원문이다("농협은행주식회사", "주식회사 하나은행", "토스뱅크 주식회사" 등).
 * - 정규화: 공백 제거, "주식회사"·"(주)"·"㈜" 제거 뒤 **완전히 같을 때만** 맞춘다. 부분 문자열 매칭은 쓰지 않는다
 *   ("신한저축은행"·"KB저축은행"·"하나저축은행"·"교보SBI저축은행"은 은행과 다른 회사라 로고를 붙이지 않는다).
 * - 로고 파일은 `npm run import:logos`(scripts/logos/import.ts)가 data-src/logos/selection.yaml대로 public/logos/banks/에 만든다.
 *   BANK_LOGO_FILE은 그 결과(manifest.json)와 같아야 한다(tests/p22-bank-logos.test.tsx).
 * - 원칙 5 예외(P22): 상품 식별 목적의 로고 이미지만. 상표 사용 범위 확인은 HUMAN_TODO H-14, 끄는 스위치는 config/features.ts bankLogos.
 */

export const BANK_KEYS = [
  'kb', 'shinhan', 'jeju', 'hana', 'woori', 'nh', 'ibk', 'kdb', 'sc', 'citi', 'im', 'busan', 'kyongnam',
  'kwangju', 'jeonbuk', 'suhyup', 'kakao', 'kbank', 'toss', 'sbi', 'post', 'shinhyup', 'mg',
] as const;
export type BankKey = (typeof BANK_KEYS)[number];

/** bank_key → 맞출 이름(정규화 후 값) */
export const BANK_NAMES: Record<BankKey, readonly string[]> = {
  kb: ['국민은행', 'KB국민은행'],
  shinhan: ['신한은행'],
  jeju: ['제주은행'],
  hana: ['하나은행', 'KEB하나은행'],
  woori: ['우리은행'],
  nh: ['농협은행', 'NH농협은행'],
  ibk: ['중소기업은행', 'IBK기업은행'],
  kdb: ['한국산업은행', 'KDB산업은행'],
  sc: ['한국스탠다드차타드은행', 'SC제일은행'],
  citi: ['한국씨티은행', '씨티은행'],
  im: ['아이엠뱅크', 'iM뱅크', '대구은행'],
  busan: ['부산은행'],
  kyongnam: ['경남은행'],
  kwangju: ['광주은행'],
  jeonbuk: ['전북은행'],
  suhyup: ['수협은행'],
  kakao: ['한국카카오은행', '카카오뱅크'],
  kbank: ['케이뱅크'],
  toss: ['토스뱅크'],
  sbi: ['SBI저축은행', '에스비아이저축은행'],
  post: ['우체국', '우정사업본부'],
  shinhyup: ['신협', '신용협동조합'],
  mg: ['새마을금고'],
};

/** bank_key → public/logos/banks/ 안 파일 이름(import:logos 결과와 같음). 없는 키는 글자 원. */
export const BANK_LOGO_FILE: Partial<Record<BankKey, string>> = Object.fromEntries(
  BANK_KEYS.map((k) => [k, `${k}.webp`]),
);

/**
 * P23 bank_key → 원 안 맞춤(import:logos 판정 = manifest.json `fit`과 같아야 한다, 테스트).
 * cover: 로고 배경색이 원을 꽉 채운다(테두리·여백 없음). contain: 흰 원 안에 여백 15%로 마크만.
 * 새마을금고(mg)만 contain: 원본이 흰 바탕 + 회색 테두리라 가장자리 색이 배경색과 달라 '같은 배경색' 판정에 들지 않는다.
 */
export const BANK_LOGO_FIT: Partial<Record<BankKey, 'cover' | 'contain'>> = Object.fromEntries(
  BANK_KEYS.map((k) => [k, k === 'mg' ? ('contain' as const) : ('cover' as const)]),
);

export const BANK_LOGO_DIR = '/logos/banks/';

/** 공백·"주식회사"·"(주)"·"㈜" 제거 */
export function normalizeBankName(name: string): string {
  return name.replace(/주식회사|\(주\)|㈜/g, '').replace(/\s+/g, '');
}

const BY_NAME = new Map<string, BankKey>();
for (const k of BANK_KEYS) for (const n of BANK_NAMES[k]) BY_NAME.set(normalizeBankName(n), k);

/** 금융회사명 원문 → bank_key(정규화 후 완전 일치만), 없으면 null */
export function bankKeyOf(name: string): BankKey | null {
  return BY_NAME.get(normalizeBankName(name)) ?? null;
}

/** 금융회사명 원문 → 원 안 맞춤(로고가 없으면 null) */
export function bankLogoFit(name: string): 'cover' | 'contain' | null {
  const k = bankKeyOf(name);
  return (k && BANK_LOGO_FILE[k] ? BANK_LOGO_FIT[k] : null) ?? null;
}

/** 금융회사명 원문 → 로고 주소(같은 출처 정적 파일), 없으면 null */
export function bankLogoUrl(name: string): string | null {
  const k = bankKeyOf(name);
  const f = k ? BANK_LOGO_FILE[k] : undefined;
  return f ? `${BANK_LOGO_DIR}${f}` : null;
}
