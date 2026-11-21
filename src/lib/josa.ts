/**
 * P42 A-5 조사 자동 붙이기(순수, 브라우저 전용 코드 없음 — 앱·서버 함수 공용).
 * 앞말 마지막 소리의 받침으로 을/를 · 이/가 · 은/는 · 와/과 · 으로/로를 고른다.
 *
 * - 따옴표로 끝나면 따옴표 안 마지막 글자 기준('초품아'를).
 * - 괄호로 끝나면 괄호 앞 말 기준(보충 설명 괄호 — 신축(5년 이내)을, 보유 자산(합계)을).
 * - 숫자로 끝나면 읽는 소리 기준(1 일 → 을, 2 이 → 를, 10 십 → 을, 100 백 → 을, 1000 천 → 을, 0 영 → 을).
 * - 영문으로 끝나면 받침 없음으로 고정(를·가·는·와·로). %·㎡는 '퍼센트'·'제곱미터'로 읽어 받침 없음. 그 밖의 기호(+ 등)는 앞 글자 기준.
 * - 으로/로: 받침이 없거나 ㄹ 받침이면 '로'.
 */
export type JosaPair = '을/를' | '이/가' | '은/는' | '와/과' | '으로/로';

type Tail = { batchim: boolean; rieul: boolean };
const NONE: Tail = { batchim: false, rieul: false };

const DIGIT_TAIL: Record<string, Tail> = {
  '0': { batchim: true, rieul: false }, // 영
  '1': { batchim: true, rieul: true }, // 일
  '2': NONE, // 이
  '3': { batchim: true, rieul: false }, // 삼
  '4': NONE, // 사
  '5': NONE, // 오
  '6': { batchim: true, rieul: false }, // 육
  '7': { batchim: true, rieul: true }, // 칠
  '8': { batchim: true, rieul: true }, // 팔
  '9': NONE, // 구
};
/** 끝 0의 개수 → 십(ㅂ)·백(ㄱ)·천(ㄴ)·만(ㄴ) */
const ZERO_TAIL: Tail[] = [{ batchim: true, rieul: false }, { batchim: true, rieul: false }, { batchim: true, rieul: false }, { batchim: true, rieul: false }];

const QUOTE_CLOSE = /['"’”」』]$/;
const QUOTE_OPEN = /['"‘“「『]/;
const HANGUL = /[가-힣]/;

function tailOf(word: string): Tail {
  let w = word.trim();
  // 따옴표로 끝나면 따옴표 안(닫는 따옴표만 떼면 안쪽 마지막 글자가 끝이 된다)
  while (QUOTE_CLOSE.test(w)) w = w.slice(0, -1).trimEnd();
  if (QUOTE_OPEN.test(w.at(-1) ?? '')) w = w.slice(0, -1);
  // 괄호로 끝나면 괄호 앞 말
  while (/\)$/.test(w) && w.includes('(')) w = w.slice(0, w.lastIndexOf('(')).trimEnd();
  for (let i = w.length - 1; i >= 0; i--) {
    const c = w[i]!;
    if (HANGUL.test(c)) {
      const jong = (c.charCodeAt(0) - 0xac00) % 28;
      return { batchim: jong !== 0, rieul: jong === 8 };
    }
    if (/[0-9]/.test(c)) {
      const digits = /[0-9,]*$/.exec(w.slice(0, i + 1))![0].replace(/,/g, '');
      const zeros = /0*$/.exec(digits)![0].length;
      if (zeros > 0 && digits.length > zeros) return ZERO_TAIL[Math.min(zeros, ZERO_TAIL.length) - 1]!;
      return DIGIT_TAIL[c]!;
    }
    if (/[A-Za-z]/.test(c)) return NONE;
    if (c === '%' || c === '㎡') return NONE;
    // 그 밖의 기호(+ 공백 등)는 건너뛰고 앞 글자
  }
  return NONE;
}

/** 조사만 */
export function josa(word: string, pair: JosaPair): string {
  const t = tailOf(word);
  switch (pair) {
    case '을/를':
      return t.batchim ? '을' : '를';
    case '이/가':
      return t.batchim ? '이' : '가';
    case '은/는':
      return t.batchim ? '은' : '는';
    case '와/과':
      return t.batchim ? '과' : '와';
    case '으로/로':
      return t.batchim && !t.rieul ? '으로' : '로';
  }
}

/** 말 + 조사 */
export const withJosa = (word: string, pair: JosaPair): string => `${word}${josa(word, pair)}`;
