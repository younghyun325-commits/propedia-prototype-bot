/**
 * 원리금균등 상환 계산과 반올림 규칙. 순수 함수.
 * 금액 단위는 만 원. 금리는 연 비율(0.045 = 4.5%).
 *
 * 반올림 규칙(여기에만 둔다):
 * - 연 원리금·여유액: 만 원 단위 반올림 (roundMan)
 * - 대출 한도: 100만 원 단위 내림 (floorTo100)
 * - 월 상환액: 만 원 단위 반올림 (roundMonthly)
 * - 계산 중간에는 반올림하지 않는다. 마지막 표시값에만 적용한다.
 */

function checkMonths(months: number): void {
  if (!Number.isFinite(months) || months <= 0) {
    throw new RangeError(`상환 개월 수는 0보다 커야 합니다: ${months}`);
  }
}

/** 원리금균등 연 상환액(만 원, 반올림 전). 월 금리 = 연 금리 ÷ 12. */
export function annualPayment(principalMan: number, annualRate: number, months: number): number {
  checkMonths(months);
  if (principalMan <= 0) return 0;
  const r = annualRate / 12;
  if (r === 0) return (principalMan / months) * 12;
  const monthly = (principalMan * r) / (1 - Math.pow(1 + r, -months));
  return monthly * 12;
}

/** annualPayment의 역함수: 연 상환액으로 갚을 수 있는 원금(만 원, 반올림 전). */
export function principalFromAnnualPayment(
  annualMan: number,
  annualRate: number,
  months: number,
): number {
  checkMonths(months);
  if (annualMan <= 0) return 0;
  const monthly = annualMan / 12;
  const r = annualRate / 12;
  if (r === 0) return monthly * months;
  return (monthly * (1 - Math.pow(1 + r, -months))) / r;
}

/** 부동소수 오차(예: 15599.999999)로 한 단위 아래로 내려가지 않게 하는 여유 */
const EPS = 1e-6;

/** 연 원리금·여유액 표시값: 만 원 단위 반올림 */
export function roundMan(x: number): number {
  return Math.round(x);
}

/** 대출 한도 표시값: 100만 원 단위 내림. 음수는 0. */
export function floorTo100(x: number): number {
  if (!(x > 0)) return 0;
  return Math.floor((x + EPS) / 100) * 100;
}

/** 월 상환액 표시값: 만 원 단위 반올림 */
export function roundMonthly(x: number): number {
  return Math.round(x);
}

/** 화면 표시용 비율(%): part ÷ whole × 100을 정수로 내림. whole이 0 이하면 null. 예: 27,600 ÷ 40,000 → 69 */
export function percentOf(part: number, whole: number): number | null {
  if (!(whole > 0)) return null;
  return Math.floor((Math.max(0, part) / whole) * 100 + EPS);
}

/** 금리 표시값: 연 % 소수 둘째 자리 반올림(0.0488 → 4.88). 입력 금리를 화면에 다시 보여 줄 때 쓴다. */
export function roundRatePct(rate: number): number {
  return Math.round(rate * 10000) / 100;
}

/** 추정 시세 표시값(P6): 100만 원 단위 반올림. 계산 중간에는 쓰지 않는다. */
export function roundTo100(x: number): number {
  return Math.round(x / 100) * 100;
}
