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

/** 원리금균등 월 상환액(만 원, 반올림 전). 월 금리 = 연 금리 ÷ 12. */
export function monthlyPayment(principalMan: number, annualRate: number, months: number): number {
  return annualPayment(principalMan, annualRate, months) / 12;
}

/** 원리금균등 k개월 상환 뒤 남은 원금(만 원, 반올림 전). k ≥ 만기면 0. 닫힌 식 */
export function remainingBalance(
  principalMan: number,
  annualRate: number,
  months: number,
  k: number,
): number {
  checkMonths(months);
  if (principalMan <= 0 || k >= months) return 0;
  if (k <= 0) return principalMan;
  const r = annualRate / 12;
  if (r === 0) return principalMan * (1 - k / months);
  const pay = monthlyPayment(principalMan, annualRate, months);
  const g = Math.pow(1 + r, k);
  return principalMan * g - (pay * (g - 1)) / r;
}

/**
 * 원리금균등 월별 상환 스케줄(P7 기회비용). 1번째 달부터 horizon개월까지.
 * 만기 뒤 달은 상환액 0·잔액 0. 잔액은 매달 이자를 붙이고 상환액을 빼서 이어 간다(반올림 없음).
 */
export function amortizationSchedule(
  principalMan: number,
  annualRate: number,
  months: number,
  horizon: number,
): { payment: number; interest: number; balance: number }[] {
  checkMonths(months);
  const r = annualRate / 12;
  const pay = principalMan > 0 ? monthlyPayment(principalMan, annualRate, months) : 0;
  const out: { payment: number; interest: number; balance: number }[] = [];
  let bal = Math.max(0, principalMan);
  for (let m = 1; m <= horizon; m++) {
    if (m > months || bal <= 0) {
      out.push({ payment: 0, interest: 0, balance: 0 });
      continue;
    }
    const interest = bal * r;
    const p = m === months ? bal + interest : pay;
    bal = m === months ? 0 : bal + interest - p;
    out.push({ payment: p, interest, balance: bal });
  }
  return out;
}

/** P15 보유 자산을 모두 쓰는 지점의 대출액: 100만 원 단위 올림(그 대출이면 보유 자산으로 모자라지 않는다). 음수는 0. */
export function ceilTo100(x: number): number {
  if (!(x > 0)) return 0;
  return Math.ceil((x - EPS) / 100) * 100;
}

/**
 * P15 상환 방식. 원리금균등은 위 amortizationSchedule 그대로.
 *   equal_principal(원금균등): 매달 원금 P ÷ 만기 개월 + 남은 원금 × 월 금리
 *   bullet(만기일시): 매달 이자(남은 원금 × 월 금리)만, 만기 달에 원금 전액
 * 규제 값이 아니라 상환 방식의 정의다. DSR 산정은 이 함수가 아니라 loan 엔진(원리금균등·스트레스 금리)이 한다.
 */
export type RepayKind = 'annuity' | 'equal_principal' | 'bullet';

export function repaymentSchedule(
  kind: RepayKind,
  principalMan: number,
  annualRate: number,
  months: number,
  horizon: number,
): { payment: number; interest: number; balance: number }[] {
  if (kind === 'annuity') return amortizationSchedule(principalMan, annualRate, months, horizon);
  checkMonths(months);
  const r = annualRate / 12;
  const out: { payment: number; interest: number; balance: number }[] = [];
  const P = Math.max(0, principalMan);
  let bal = P;
  for (let m = 1; m <= horizon; m++) {
    if (m > months || bal <= 0) {
      out.push({ payment: 0, interest: 0, balance: 0 });
      continue;
    }
    const interest = bal * r;
    const principalPart = m === months ? bal : kind === 'equal_principal' ? P / months : 0;
    bal = m === months ? 0 : bal - principalPart;
    out.push({ payment: principalPart + interest, interest, balance: bal });
  }
  return out;
}
