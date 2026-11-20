/**
 * P29 B 용어 사전 원고 검사(순수 함수). tests/p29-glossary-shape.test.ts와 검토표(npm run review:glossary)가 같은 함수를 쓴다.
 * 쉬운 말 규칙(CLAUDE.md): short 60자 이하(45자 안팎), long 3문장 이하, example은 '예를 들어'로 시작, 날짜 금지, 금지어 금지,
 * 예시 숫자는 rules.yaml 규칙 값과 같으면 안 됨(비율은 ×100, 개월은 ÷12, 만 원은 ÷10,000으로 바꾼 값까지 본다).
 */
import type { GlossaryDetail, GlossaryIndexEntry } from '../config/glossary';
import { forbiddenIn } from './wording';

export const SHORT_MAX = 60;
export const SHORT_TARGET = 45;
export const LONG_MAX_SENTENCES = 3;
export const EXAMPLE_PREFIX = '예를 들어';
export const DATE_RES: readonly RegExp[] = [/20\d\d년/, /\d+월\s*\d+일/, /\b\d{4}-\d{2}-\d{2}\b/];

/**
 * 지시로 정해진 문장이라 규칙 값과 같은 숫자를 그대로 둔 곳(영현 확인 필요). 여기 없는 겹침은 실패.
 * - ltv: P29 B-5 말투 기준 문장("비율이 60%라면 10억 원 집에 6억 원까지") — 6억은 cap.price_band 한도 값, 60은 assumption 개월 수와 같은 숫자
 */
export const KNOWN_RULE_NUMBER_OVERLAP: Readonly<Record<string, { numbers: readonly number[]; reason: string }>> = {
  ltv: { numbers: [60, 6], reason: 'B-5 지시 문장 그대로(6억 = 가격 구간 한도 cap.price_band 값과 같음). 영현 확인 필요' },
};

/** 문장 수: 마침표·물음표·느낌표 뒤가 공백이거나 끝일 때 한 문장(3.3㎡ 같은 소수점은 세지 않음) */
export function sentenceCount(s: string): number {
  const m = s.trim().match(/[.?!](?=\s|$)/g);
  return Math.max(1, m?.length ?? 0);
}

/** 글 속 숫자(쉼표 묶음·소수 포함) */
export function numbersIn(s: string): number[] {
  return [...s.matchAll(/\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?/g)].map((m) => Number(m[0].replace(/,/g, '')));
}

const r4 = (n: number) => Math.round(n * 10000) / 10000;

/** rules.json 규칙 값에서 화면에 나올 수 있는 숫자 모양을 모은다(원래 값, 비율 ×100, 개월 ÷12, 만 원 ÷10,000) */
export function ruleNumberSet(rules: readonly { value: unknown }[]): Set<number> {
  const out = new Set<number>();
  const walk = (v: unknown, key: string) => {
    if (typeof v === 'number') {
      out.add(r4(v));
      if (v > 0 && v < 1) out.add(r4(v * 100));
      if (/month/.test(key)) out.add(r4(v / 12));
      if (v >= 10000) out.add(r4(v / 10000));
    } else if (Array.isArray(v)) v.forEach((x) => walk(x, key));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, k);
  };
  for (const r of rules) walk(r.value, '');
  return out;
}

/** '예를 들어'가 들어간 문장(예시 자리)만 모은다 */
export function exampleSentences(entry: GlossaryDetail): string[] {
  const out: string[] = [];
  if (entry.example) out.push(entry.example);
  for (const s of [entry.whyItMatters, entry.long]) {
    if (!s) continue;
    const i = s.indexOf(EXAMPLE_PREFIX);
    if (i >= 0) out.push(s.slice(i));
  }
  return out;
}

export interface GlossaryProblem {
  id: string;
  field: string;
  message: string;
}

const FIELDS = ['term', 'short', 'long', 'example', 'whyItMatters'] as const;

export function glossaryProblems(entry: GlossaryIndexEntry, detail: GlossaryDetail, ruleNumbers: ReadonlySet<number>, knownIds: ReadonlySet<string>): GlossaryProblem[] {
  const p: GlossaryProblem[] = [];
  const add = (field: string, message: string) => p.push({ id: entry.id, field, message });
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.id)) add('id', 'id는 영문 소문자·숫자·하이픈');
  if (entry.short.length > SHORT_MAX) add('short', `한 줄 설명 ${entry.short.length}자(최대 ${SHORT_MAX}자)`);
  if (detail.long && sentenceCount(detail.long) > LONG_MAX_SENTENCES) add('long', `자세히 ${sentenceCount(detail.long)}문장(최대 ${LONG_MAX_SENTENCES}문장)`);
  if (detail.example && !detail.example.startsWith(EXAMPLE_PREFIX)) add('example', `예시는 '${EXAMPLE_PREFIX}'로 시작`);
  const all: Record<string, string | undefined> = { term: entry.term, short: entry.short, long: detail.long, example: detail.example, whyItMatters: detail.whyItMatters, aka: entry.aka?.join(' ') };
  for (const f of [...FIELDS, 'aka'] as const) {
    const s = all[f];
    if (!s) continue;
    for (const re of DATE_RES) if (re.test(s)) add(f, `날짜·기간 표기(${re.source})`);
    const bad = forbiddenIn(s);
    if (bad.length) add(f, `금지어: ${bad.join(', ')}`);
  }
  const allow = new Set(KNOWN_RULE_NUMBER_OVERLAP[entry.id]?.numbers ?? []);
  for (const s of exampleSentences(detail)) {
    const hit = numbersIn(s).filter((n) => ruleNumbers.has(r4(n)) && !allow.has(n));
    if (hit.length) add('example', `규칙 값과 같은 숫자: ${[...new Set(hit)].join(', ')}`);
  }
  for (const r of detail.related ?? []) if (!knownIds.has(r)) add('related', `없는 항목 id: ${r}`);
  if (detail.sourceUrl && !/^https:\/\//.test(detail.sourceUrl)) add('sourceUrl', 'https 주소만');
  return p;
}

/** 검토표 길이 칸: short 길이(목표 45자 안팎, 최대 60자) */
export function lengthNote(entry: GlossaryIndexEntry, detail: GlossaryDetail): string {
  const parts = [`short ${entry.short.length}자${entry.short.length > SHORT_MAX ? ' ✗' : entry.short.length > SHORT_TARGET + 10 ? ' (긴 편)' : ''}`];
  if (detail.long) parts.push(`long ${sentenceCount(detail.long)}문장`);
  return parts.join(' · ');
}
