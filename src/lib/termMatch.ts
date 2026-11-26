/**
 * P29 E 글 속에서 사전 용어(이름·다른 이름)를 찾는다. 긴 이름을 먼저 맞춰 겹치지 않게 한다(예: '전세가율'이 '전세'보다 먼저,
 * '스트레스 DSR'이 'DSR'보다 먼저). 화면(TermText)과 첫 등장 검사(tests/p29-term-coverage)가 같은 함수를 쓴다. 순수 함수.
 */
import { GLOSSARY_INDEX } from '../config/glossaryTerms';
import type { GlossaryIndexEntry } from '../config/glossary';

export interface TermHit {
  id: string;
  start: number;
  end: number;
  text: string;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const NAMES: { name: string; id: string }[] = GLOSSARY_INDEX.flatMap((e) => [e.term, ...(e.aka ?? [])].map((name) => ({ name, id: e.id }))).sort(
  (a, b) => b.name.length - a.name.length,
);
const ID_OF = new Map(NAMES.map((n) => [n.name, n.id]));
const TERM_RE = new RegExp(NAMES.map((n) => escapeRe(n.name)).join('|'), 'g');

/** '줌'은 "보여 줌"처럼 동사 끝(…해 줌)과 겹쳐서, 앞이 '[여해어워와] '이면 용어로 보지 않는다 */
function skip(name: string, text: string, start: number): boolean {
  if (name === '줌') return /[여해어워와]\s$/.test(text.slice(Math.max(0, start - 2), start));
  // P56 '세대'(함께 사는 가족)는 "세대수"·"5,893세대"(집 수를 세는 단위)와 겹쳐서, 뒤가 '수'이거나 앞이 숫자면 용어로 보지 않는다
  if (name === '세대') return text.charAt(start + name.length) === '수' || /[\d,]\s?$/.test(text.slice(Math.max(0, start - 2), start));
  return false;
}

export function findTerms(text: string): TermHit[] {
  const out: TermHit[] = [];
  for (const m of text.matchAll(TERM_RE)) {
    const name = m[0];
    const start = m.index!;
    if (skip(name, text, start)) continue;
    out.push({ id: ID_OF.get(name)!, start, end: start + name.length, text: name });
  }
  return out;
}

const BY_ID = new Map(GLOSSARY_INDEX.map((e) => [e.id, e]));
export function glossaryIndexEntry(id: string): GlossaryIndexEntry | undefined {
  return BY_ID.get(id);
}
