/**
 * P20 C-1 화면 간 숫자 일치 검사용 표식(화면에 보이지 않음, `hidden`). 같은 값이 보이는 모든 곳에 같은 kind·key로 둔다.
 * tests/cross-screen-numbers.test.tsx가 시나리오 1~3에서 같은 (kind, key)의 lo·hi가 화면 사이에서 같은지 본다.
 * 값은 원 단위 정수(만 원 × 10,000).
 *  - est-range: 단지×평형대 추정 시세 범위(하한·상한). data-complex·data-area도 둔다
 *  - funds: 필요한 내 돈(중심값, lo = hi)
 *  - jeonse-median: 단지×평형대 신규 전세 중앙값(lo = hi)
 *  - wolse-range: 동네 월세 보통 범위(25~75%)
 *  - loan-limit: 주택담보대출 한도(고른 상품 기준, lo = hi)
 */
export type NumKind = 'est-range' | 'funds' | 'jeonse-median' | 'wolse-range' | 'loan-limit';

const won = (man: number) => String(Math.round(man * 10000));

export default function NumMark({
  kind,
  k,
  lo,
  hi,
  complex,
  area,
}: {
  kind: NumKind;
  /** 같은 값을 묶는 열쇠(단지|평형대, 동|유형|평형대 등) */
  k: string;
  lo: number | null | undefined;
  hi?: number | null;
  complex?: string;
  area?: string;
}) {
  if (lo === null || lo === undefined) return null;
  return (
    <span
      hidden
      data-testid={kind}
      data-key={k}
      data-lo={won(lo)}
      data-hi={won(hi ?? lo)}
      {...(complex ? { 'data-complex': complex } : {})}
      {...(area ? { 'data-area': area } : {})}
    />
  );
}
