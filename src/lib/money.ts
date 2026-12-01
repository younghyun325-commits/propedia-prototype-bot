/**
 * 화면용 금액 표기(만 원 단위 입력). 순수 함수.
 * 소수 값은 engine/finance.ts의 roundMan으로 만 원 단위로 맞춘 뒤 표기한다(반올림은 finance 한 곳).
 * 음수는 받지 않는다(부족액 등은 호출하는 쪽이 0 이상으로 만든다).
 */
import { roundMan } from '../engine/finance';

function check(man: number): number {
  if (!Number.isFinite(man)) throw new RangeError(`금액이 숫자가 아닙니다: ${man}`);
  const v = roundMan(man);
  if (v < 0) throw new RangeError(`음수 금액은 표기하지 않습니다: ${man}`);
  return v;
}

/** 12000 → "1억 2,000만 원", 9000 → "9,000만 원", 40000 → "4억 원", 0 → "0원" */
export function formatMan(man: number): string {
  const v = check(man);
  if (v === 0) return '0원';
  const eok = Math.floor(v / 10000);
  const rest = v % 10000;
  const parts: string[] = [];
  if (eok > 0) parts.push(`${eok.toLocaleString('ko-KR')}억`);
  if (rest > 0) parts.push(`${rest.toLocaleString('ko-KR')}만`);
  return `${parts.join(' ')} 원`;
}

/** 입력 아래 사람이 읽는 값: 9000 → "9천만 원", 12000 → "1억 2천만 원", 5500 → "5,500만 원" */
export function formatManShort(man: number): string {
  const v = check(man);
  if (v === 0) return '0원';
  const eok = Math.floor(v / 10000);
  const rest = v % 10000;
  const parts: string[] = [];
  if (eok > 0) parts.push(`${eok.toLocaleString('ko-KR')}억`);
  if (rest > 0) {
    parts.push(rest % 1000 === 0 ? `${rest / 1000}천만` : `${rest.toLocaleString('ko-KR')}만`);
  }
  return `${parts.join(' ')} 원`;
}

/**
 * A05 새 흐름 어림 표기(docs/pivot/DISPLAY_RULES.md 금액 표기): 1억 이상은 "약 9.4억"(소수 1자리, .0은 뗌), 1억 미만은 "약 9천만 원"(formatManShort).
 * 범위·정확한 값은 formatRange·formatMan(/pro와 같은 함수)을 쓴다.
 */
export function formatEokApprox(man: number): string {
  const v = check(man);
  if (v < 10000) return `약 ${formatManShort(v)}`;
  const tenth = Math.round(v / 1000) / 10;
  return `약 ${Number.isInteger(tenth) ? tenth.toLocaleString('ko-KR') : tenth.toFixed(1)}억`;
}

/** 입력칸 표시: 12000 → "12,000" */
export function formatInputNumber(man: number): string {
  return check(man).toLocaleString('ko-KR');
}

/** 입력 문자열 → 숫자(쉼표·공백·단위 등 숫자 아닌 글자는 버린다). 비면 null. */
export function parseMoneyInput(text: string): number | null {
  const digits = text.replace(/[^\d]/g, '');
  if (digits === '') return null;
  return Number(digits);
}

/** 입력 범위(만 원): 0 ~ 10,000,000(= 1,000억 원). 입력 범위일 뿐 규제 값이 아니다. */
export const MONEY_INPUT_MAX_MAN = 10_000_000;
