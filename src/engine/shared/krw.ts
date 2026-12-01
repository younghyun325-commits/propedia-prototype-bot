/**
 * A06-1 B 한국어 금액·수치 읽기·쓰기 공용 함수(순수 — 파일·fetch·Date 없음, 브라우저·Node 공용). A06 숫자 가드·A11(사람 통화 결과 입력)·A15(AI 통화 결과 추출)가 같이 쓴다.
 *
 * 쓰기(표시)는 새로 만들지 않는다 — 기존 lib/money 함수를 그대로 다시 내보낸다(화면마다 금액 모양이 달라지지 않게):
 *  - formatMan(만 원):       12000 → "1억 2,000만 원"(정확한 값, /pro와 같음)
 *  - formatManShort(만 원):  9000 → "9천만 원", 5500 → "5,500만 원"
 *  - formatEokApprox(만 원): 1억 이상 "약 9.4억"(억 소수 1자리 반올림, .0은 뗌), 1억 미만 "약 9천만 원"(formatManShort)
 *  - formatKrw(원):          formatEokApprox(원 ÷ 10,000) — 원 단위 입력 얇은 층(새 표기 규칙 없음)
 *
 * 읽기 규칙(parseKrw):
 *  - 공백·쉼표는 무시. 앞 '약'·뒤 '정도·쯤·안팎·가량·내외'면 approx. 앞 '월'(월세 등)은 값에 영향 없음. 끝 '원'은 뗀다.
 *  - 숫자(소수 가능)·한국어 수사(일~구, 십·백·천, 만·억)를 큰 단위(만·억) 묶음으로 계산한다.
 *  - 억 다음에 큰 단위 없이 남은 숫자는 **만 원 단위**로 본다("15억 5천" = 15억 5천만, "3억5000" = 3억 5천만).
 *    그중 **한 자리 숫자 하나뿐이면 천만 단위**("15억 5" = 15억 5천만 — 통화 관행).
 *  - 만 다음에 남은 숫자는 원 단위("23만 4천 원" = 234,000원). 큰 단위가 없으면 원 단위("1,550,000,000원").
 *  - 단위(억·만·원)가 하나도 없는 맨 숫자, 음수, 1조 이상, 범위("~", "에서")는 null(범위는 parseKrwRange).
 */
import { formatEokApprox, formatMan, formatManShort } from '../../lib/money';

export { formatEokApprox, formatMan, formatManShort };

/** 원 단위 입력 → "약 15.5억"(formatEokApprox와 같은 규칙) */
export const formatKrw = (won: number): string => formatEokApprox(won / 10_000);

export interface KrwValue {
  /** 원(정수) */
  won: number;
  approx: boolean;
  raw: string;
}

const KDIGIT: Record<string, number> = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9 };
const SMALL: Record<string, number> = { 십: 10, 백: 100, 천: 1000 };
const BIG: Record<string, number> = { 만: 1e4, 억: 1e8 };
const MAX_WON = 1e12;
const APPROX_PREFIX = /^약\s*/;
const APPROX_SUFFIX = /\s*(?:정도|쯤|안팎|가량|내외)$/;

type Tok = { k: 'n'; v: number; raw: string } | { k: 's'; v: number } | { k: 'b'; v: number };

/** 숫자 식(공백·쉼표 없는 글) → 토큰. 모르는 글자가 있으면 null */
function tokenize(s: string): Tok[] | null {
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i]!;
    const m = /^\d+(?:\.\d+)?/.exec(s.slice(i));
    if (m) {
      out.push({ k: 'n', v: Number(m[0]), raw: m[0] });
      i += m[0].length;
    } else if (KDIGIT[ch] !== undefined) {
      out.push({ k: 'n', v: KDIGIT[ch]!, raw: ch });
      i += 1;
    } else if (SMALL[ch] !== undefined) {
      out.push({ k: 's', v: SMALL[ch]! });
      i += 1;
    } else if (BIG[ch] !== undefined) {
      out.push({ k: 'b', v: BIG[ch]! });
      i += 1;
    } else return null;
  }
  return out;
}

/** 토큰 → 원(규칙은 파일 머리). 숫자가 하나도 없거나 단위만 있으면 null */
function evaluate(toks: Tok[]): { won: number; hasBig: boolean } | null {
  let total = 0;
  let section = 0;
  let cur: { v: number; raw: string } | null = null;
  let lastBig: number | null = null;
  let anyNumber = false;
  for (const t of toks) {
    if (t.k === 'n') {
      if (cur) return null; // 숫자 둘이 붙음("15 5")
      cur = { v: t.v, raw: t.raw };
      anyNumber = true;
    } else if (t.k === 's') {
      section += (cur ? cur.v : 1) * t.v;
      cur = null;
      anyNumber = true;
    } else {
      const v = section + (cur ? cur.v : 0);
      if (v === 0) return null; // "억" 단독·"억억"
      if (lastBig !== null && t.v >= lastBig) return null; // "5만 3억"
      total += v * t.v;
      section = 0;
      cur = null;
      lastBig = t.v;
    }
  }
  if (!anyNumber) return null;
  const trailingOnlyDigit = section === 0 && cur !== null;
  const trailing = section + (cur ? cur.v : 0);
  if (trailing > 0) {
    if (lastBig === 1e8) total += trailingOnlyDigit && /^\d$/.test(cur!.raw) ? trailing * 1e7 : trailing * 1e4;
    else total += trailing;
  }
  return { won: Math.round(total), hasBig: lastBig !== null };
}

/** 금액 한 개 읽기. 범위·맨 숫자·음수·1조 이상은 null */
export function parseKrw(text: string): KrwValue | null {
  const raw = text;
  let s = text.trim();
  if (!s || /^-/.test(s) || /[~∼]|에서|부터/.test(s)) return null;
  let approx = false;
  if (APPROX_PREFIX.test(s)) {
    approx = true;
    s = s.replace(APPROX_PREFIX, '');
  }
  if (APPROX_SUFFIX.test(s)) {
    approx = true;
    s = s.replace(APPROX_SUFFIX, '');
  }
  s = s.replace(/^월\s*/, '').replace(/[\s,]/g, '');
  const hasWon = /원$/.test(s);
  s = s.replace(/원$/, '');
  if (!s) return null;
  const toks = tokenize(s);
  if (!toks) return null;
  const r = evaluate(toks);
  if (!r) return null;
  if (!r.hasBig && !hasWon) return null; // 단위 없는 맨 숫자
  if (r.won < 0 || r.won >= MAX_WON) return null;
  return { won: r.won, approx, raw };
}

/** 범위 "15억~16억" · "15~16억" · "15억에서 16억(사이)" → { low, high }(원). 왼쪽에 큰 단위가 없으면 오른쪽 마지막 큰 단위를 빌린다 */
export function parseKrwRange(text: string): { low: number; high: number; approx: boolean } | null {
  const t = text.trim().replace(/\s*사이$/, '');
  const parts = t.split(/\s*(?:~|∼|에서|부터)\s*/);
  if (parts.length !== 2) return null;
  let [a, b] = parts as [string, string];
  b = b.replace(/\s*까지$/, '');
  const unit = /([만억])\s*(?:원)?\s*$/.exec(b.replace(APPROX_SUFFIX, ''));
  if (!/[만억원]/.test(a) && unit) a = `${a}${unit[1]}`;
  const lo = parseKrw(a);
  const hi = parseKrw(b);
  if (!lo || !hi || lo.won > hi.won) return null;
  return { low: lo.won, high: hi.won, approx: lo.approx || hi.approx };
}

// ── B-3 문장 속 수치 찾기 ──

export type QuantityUnit =
  | 'won'
  | 'percent'
  | 'm2'
  | 'pyeong'
  | 'm'
  | 'min'
  | 'households'
  | 'year'
  | 'years'
  | 'count'
  | 'floor'
  | 'date'
  | 'bare';

export interface Quantity {
  /** 값(원·%·㎡·평·m·분·세대·연도·년 수·개수·층). 날짜는 y*10000 + m*100 + d(모르는 칸은 0) */
  value: number;
  unit: QuantityUnit;
  approx: boolean;
  /** 문장에서 찾은 글 그대로 */
  raw: string;
  /** 문장 안 시작 위치 */
  index: number;
  /** 개수 단위 말(곳·건·개·동) */
  countWord?: string;
}

const DIGITS = String.raw`\d(?:\d|,(?=\d{3}))*(?:\.\d+)?`;
// 한국어 수사 조각: 일~구는 바로 뒤에 십·백·천·만·억이 올 때만("15억이에요"의 '이'·"이 단지"를 숫자로 읽지 않게)
const KOR = '(?:[일이삼사오육칠팔구]?[십백천만억])';
// 숫자 식: 숫자 또는 한국어 수사로 시작, 큰·작은 단위와 공백으로 이어짐
const EXPR = new RegExp(String.raw`(?:${DIGITS}|${KOR})(?:\s*(?:${DIGITS}|${KOR}))*`, 'gu');
const DATE_RES: { re: RegExp; parts: (m: RegExpExecArray) => [number, number, number] }[] = [
  { re: /(\d{4})년\s*(\d{1,2})월(?:\s*(\d{1,2})일)?/gu, parts: (m) => [Number(m[1]), Number(m[2]), m[3] ? Number(m[3]) : 0] },
  { re: /(\d{4})-(\d{2})(?:-(\d{2}))?(?!\d)/gu, parts: (m) => [Number(m[1]), Number(m[2]), m[3] ? Number(m[3]) : 0] },
  { re: /(?<!\d)(\d{1,2})월\s*(\d{1,2})일/gu, parts: (m) => [0, Number(m[1]), Number(m[2])] },
];
const UNIT_RE =
  /^\s*(원|%|퍼센트|㎡|m²|제곱미터|평|km|킬로미터|미터|m(?![a-zA-Z²])|분|세대|년\s*차|년|곳|건|개|동|층)/u;
const HANGUL = /[가-힣]/u;

/** 문장 속 모든 수치. 한국어 수사는 원 계열(억·만이 있거나 뒤에 '원')에서만 읽는다 */
export function parseQuantity(text: string): Quantity[] {
  const out: Quantity[] = [];
  const taken: [number, number][] = [];
  const free = (a: number, b: number) => taken.every(([x, y]) => b <= x || a >= y);
  for (const { re, parts } of DATE_RES) {
    re.lastIndex = 0;
    for (let m = re.exec(text); m; m = re.exec(text)) {
      if (!free(m.index, m.index + m[0].length)) continue;
      const [y, mo, d] = parts(m);
      out.push({ value: y * 10000 + mo * 100 + d, unit: 'date', approx: false, raw: m[0], index: m.index });
      taken.push([m.index, m.index + m[0].length]);
    }
  }
  EXPR.lastIndex = 0;
  for (let m = EXPR.exec(text); m; m = EXPR.exec(text)) {
    let expr = m[0];
    const start = m.index;
    if (!free(start, start + expr.length)) continue;
    const startsKorean = !/^\d/.test(expr);
    // 한국어 수사로 시작하면 낱말 안(앞이 한글)은 건너뜀("추천"의 천)
    if (startsKorean && start > 0 && HANGUL.test(text[start - 1]!)) continue;
    const after = text.slice(start + expr.length);
    const unitM = UNIT_RE.exec(after);
    let unitWord = unitM?.[1] ?? null;
    // 식 끝의 '동'·'만' 같은 글자가 낱말 일부면(뒤가 한글) 단위로 보지 않는다
    if (unitWord && !['원', '%', '㎡', 'm²', 'm', 'km'].includes(unitWord)) {
      const next = after.slice(unitM![0].length)[0];
      if (next && HANGUL.test(next) && !/^[이가은는을를의에도요예으로만까]/u.test(next)) unitWord = null;
    }
    const isKoreanOnly = !/\d/.test(expr);
    const hasBigUnit = /[만억]/.test(expr);
    if (isKoreanOnly && unitWord !== '원') continue; // 수사는 원 계열에서만
    const prefix = text.slice(Math.max(0, start - 3), start);
    let approx = /약\s*$/.test(prefix);
    const tail = unitM ? after.slice(unitM[0].length) : after;
    if (/^\s*(?:정도|쯤|안팎|가량|내외)/.test(tail)) approx = true;
    if (unitWord === '원' || (hasBigUnit && !unitWord)) {
      const v = parseKrw(`${expr.replace(/\s+$/, '')}원`);
      if (v) {
        out.push({ value: v.won, unit: 'won', approx, raw: expr + (unitWord ? unitM![0] : ''), index: start });
        taken.push([start, start + expr.length + (unitM && unitWord ? unitM[0].length : 0)]);
        continue;
      }
    }
    // 금액이 아닌 수치: 천·백 같은 작은 단위만 허용("2천 세대")
    const toks = tokenize(expr.replace(/[\s,]/g, ''));
    const ev = toks && !toks.some((t) => t.k === 'b') ? evaluate(toks) : null;
    if (!ev) continue;
    expr = expr.replace(/\s+$/, '');
    const n = ev.won;
    const push = (value: number, unit: QuantityUnit, extra: Partial<Quantity> = {}) =>
      out.push({ value, unit, approx, raw: expr + (unitM && unitWord ? unitM[0] : ''), index: start, ...extra });
    switch (unitWord) {
      case '%':
      case '퍼센트':
        push(Number(expr.replace(/,/g, '')), 'percent');
        break;
      case '㎡':
      case 'm²':
      case '제곱미터':
        push(Number(expr.replace(/,/g, '')), 'm2');
        break;
      case '평':
        push(n, 'pyeong');
        break;
      case 'km':
      case '킬로미터':
        push(Math.round(Number(expr.replace(/,/g, '')) * 1000), 'm');
        break;
      case 'm':
      case '미터':
        push(Number(expr.replace(/,/g, '')), 'm');
        break;
      case '분':
        push(n, 'min');
        break;
      case '세대':
        push(n, 'households');
        break;
      case '년':
        push(n, n >= 1900 && n <= 2200 ? 'year' : 'years');
        break;
      case '곳':
      case '건':
      case '개':
      case '동':
        push(n, 'count', { countWord: unitWord });
        break;
      case '층':
        push(n, 'floor');
        break;
      default:
        if (unitWord && /^년\s*차$/.test(unitWord)) push(n, 'years');
        else push(Number(expr.replace(/,/g, '')) || n, 'bare');
    }
    taken.push([start, start + expr.length]);
  }
  out.sort((a, b) => a.index - b.index);
  // "15~16억": 물결 앞 맨 숫자는 뒤 금액의 큰 단위를 빌린다
  for (let i = 0; i + 1 < out.length; i += 1) {
    const a = out[i]!;
    const b = out[i + 1]!;
    if (a.unit !== 'bare' || b.unit !== 'won') continue;
    const between = text.slice(a.index + a.raw.length, b.index);
    // 뒤 금액의 첫 큰 단위("16억 5천만" → 억)
    const big = /([만억])/.exec(b.raw)?.[1];
    if (!/^\s*[~∼]\s*$/.test(between) || !big) continue;
    const v = parseKrw(`${a.raw}${big}`);
    if (v) out[i] = { ...a, value: v.won, unit: 'won', approx: a.approx || b.approx };
  }
  return out;
}
