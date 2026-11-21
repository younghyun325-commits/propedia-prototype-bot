/**
 * P36 C-2 고시 글자에서 숫자 후보 찾기(순수, 패턴 표). 표본 PDF를 보고 늘린다(패턴마다 id — 후보에 남는다).
 * 못 찾은 필드를 숨기지 않는다(found 0). 표 안 숫자는 줄이 섞여 놓칠 수 있다.
 *
 * 우선순위(priority): 1 = 이름표가 붙은 표현("최고 35층", "구역면적 50,000㎡"), 2 = 단위만 있는 넓은 표현("35층 이하", "50,000㎡").
 * 자동 채우기(fill.ts)는 가장 높은 우선순위 후보들의 서로 다른 값이 하나일 때만 채운다(D34).
 * P41 A-2(D63): 세대수는 "세대"가 붙은 숫자만 후보, 이름표 후보가 없으면 정하지 않는다(tests/p41-gosi-households, 고정 글자 3개).
 */
import type { EnvelopeField } from './schema';

export interface ExtractPattern {
  id: string;
  field: EnvelopeField;
  priority: 1 | 2;
  /** 값은 이름 붙은 그룹 v, 종류는 k(있으면) */
  re: RegExp;
}

const NUM = String.raw`(?<v>\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)`;
const SEP = String.raw`\s*[:：]?\s*`;
/** 세대수 뒤 문턱 말(설치 기준 "100세대 이상" 등)이면 세대수 후보가 아니다 */
const HH_TAIL = String.raw`(?!\s*(?:이상|미만|이하|초과))`;

/** 패턴 표(docs/plan/P36-future.md 3절과 같음) */
export const EXTRACT_PATTERNS: readonly ExtractPattern[] = [
  { id: 'mf-choego', field: 'max_floors', priority: 1, re: new RegExp(String.raw`최고${SEP}(?:층\s*수${SEP})?(?:지상\s*)?${NUM}\s*층`, 'g') },
  { id: 'mf-label', field: 'max_floors', priority: 1, re: new RegExp(String.raw`층\s*수${SEP}(?:지상\s*)?${NUM}\s*층`, 'g') },
  { id: 'mf-jisang', field: 'max_floors', priority: 2, re: new RegExp(String.raw`(?<!지하\s*)지상\s*${NUM}\s*층`, 'g') },
  { id: 'mf-iha', field: 'max_floors', priority: 2, re: new RegExp(String.raw`(?<!지하\s*|지상\s*|\d)${NUM}\s*층\s*이하`, 'g') },
  { id: 'hm-choego', field: 'height_m', priority: 1, re: new RegExp(String.raw`최고\s*높이${SEP}${NUM}\s*(?:m|ｍ|미터)(?![²2a-z])`, 'g') },
  { id: 'hm-label', field: 'height_m', priority: 1, re: new RegExp(String.raw`(?<!최고\s*)높이${SEP}${NUM}\s*(?:m|ｍ|미터)(?![²2a-z])`, 'g') },
  {
    id: 'far-kind',
    field: 'far_percent',
    priority: 1,
    re: new RegExp(String.raw`(?<k>기준|허용|상한|법정상한)\s*용적률${SEP}${NUM}\s*%`, 'g'),
  },
  {
    id: 'far-label',
    field: 'far_percent',
    priority: 1,
    re: new RegExp(String.raw`(?<!기준\s*|허용\s*|상한\s*)용적률${SEP}(?:(?<k>기준|허용|상한|법정상한)${SEP})?${NUM}\s*%`, 'g'),
  },
  { id: 'bcr-label', field: 'bcr_percent', priority: 1, re: new RegExp(String.raw`건폐율${SEP}${NUM}\s*%`, 'g') },
  // P41 A-2: 세대수는 숫자 바로 뒤에 "세대"가 붙은 것만 받는다. 표 머리("구분 세대수 4개 …", "세대수 239 268")·쪽 번호·표 번호처럼
  // "세대"가 붙지 않은 숫자는 뺀다. "100세대 이상"·"1,000세대미만" 같은 설치 기준 문턱도 뺀다(HH_TAIL).
  {
    id: 'hh-label',
    field: 'households',
    priority: 1,
    re: new RegExp(String.raw`(?:주택\s*공급\s*계획|계획\s*세대\s*수?|건립\s*세대\s*수?|총\s*세대\s*수?|세대\s*수)${SEP}(?<![\d.,])${NUM}\s*세대${HH_TAIL}`, 'g'),
  },
  // 이름표와 값이 쌍점으로 이어진 "세대수 : 1,234"(같은 칸)만 "세대"가 뒤에 없어도 받는다. 쌍점이 없는 표 머리 옆 숫자는 뺀다
  {
    id: 'hh-colon',
    field: 'households',
    priority: 1,
    re: new RegExp(String.raw`세대\s*수\s*[:：]\s*(?<![\d.,])${NUM}(?![\d.,]|\s*(?:개|%|세대|\d))`, 'g'),
  },
  { id: 'hh-unit', field: 'households', priority: 2, re: new RegExp(String.raw`(?<k>임대|분양|공공)?\s*(?<![\d.,])${NUM}\s*세대(?!\s*수)${HH_TAIL}`, 'g') },
  {
    id: 'am-label',
    field: 'area_m2',
    priority: 1,
    re: new RegExp(String.raw`(?:구역|정비구역|대상지|계획)?\s*면적${SEP}${NUM}\s*(?:㎡|m²|m2|제곱미터)`, 'g'),
  },
  { id: 'am-unit', field: 'area_m2', priority: 2, re: new RegExp(String.raw`(?<!면적${SEP})(?<![\d.,])(?<v>\d{1,3}(?:,\d{3})+(?:\.\d+)?)\s*(?:㎡|m²|m2)`, 'g') },
];

/** 값이 말이 되는 범위(밖이면 후보로 넣지 않음 — 쪽 번호·연도 같은 숫자 걸러내기) */
export const VALUE_RANGE: Readonly<Record<EnvelopeField, [number, number]>> = {
  max_floors: [1, 150],
  height_m: [3, 500],
  far_percent: [10, 2000],
  bcr_percent: [1, 100],
  households: [1, 20000],
  area_m2: [100, 10_000_000],
};

export interface Candidate {
  field: EnvelopeField;
  value: number;
  page: number;
  /** 찾은 말 앞뒤 30자씩(합쳐 60자 이내) + 찾은 말 */
  context: string;
  pattern: string;
  priority: 1 | 2;
  /** 용적률 기준·허용·상한, 세대수 임대·분양 등(사람이 고름) */
  kind?: string;
}

/** 전각 숫자·기호 → 반각, 줄바꿈 → 공백 */
export function normalizeText(s: string): string {
  return s
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[，]/g, ',')
    .replace(/[．]/g, '.')
    .replace(/[％]/g, '%')
    .replace(/\s+/g, ' ');
}

export const CONTEXT_SIDE = 30;

/** 한 쪽의 줄 → 후보(같은 필드·값·패턴은 쪽마다 한 번) */
export function findCandidates(page: number, lines: readonly string[]): Candidate[] {
  const text = normalizeText(lines.join('\n'));
  const out: Candidate[] = [];
  const seen = new Set<string>();
  for (const p of EXTRACT_PATTERNS) {
    p.re.lastIndex = 0;
    for (const m of text.matchAll(p.re)) {
      const raw = m.groups?.v;
      if (!raw) continue;
      const value = Number(raw.replace(/,/g, ''));
      const [lo, hi] = VALUE_RANGE[p.field];
      if (!Number.isFinite(value) || value < lo || value > hi) continue;
      const key = `${p.field}|${value}|${p.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const start = m.index ?? 0;
      const end = start + m[0].length;
      const context = text.slice(Math.max(0, start - CONTEXT_SIDE), Math.min(text.length, end + CONTEXT_SIDE)).trim();
      const c: Candidate = { field: p.field, value, page, context, pattern: p.id, priority: p.priority };
      const k = m.groups?.k;
      if (k) c.kind = k;
      out.push(c);
    }
  }
  // 같은 쪽에서 같은 필드·값을 우선순위 높은 패턴이 이미 찾았으면 낮은 쪽은 뺀다(예: "구역면적 50,000㎡"를 am-unit이 또 찾음)
  return out.filter((c) => !out.some((d) => d.field === c.field && d.value === c.value && d.priority < c.priority));
}

/**
 * 필드별 결정: 가장 높은 우선순위 후보들의 서로 다른 값이 하나면 그 값(처음 나온 쪽), 아니면 null(사람이 고름).
 * 용적률은 종류(기준·허용·상한)가 붙은 후보가 둘 이상 종류로 나오면 값이 하나여도 고르지 않는다.
 */
export function decide(cands: readonly Candidate[]): { value: number; page: number; kind?: string } | null {
  if (!cands.length) return null;
  const best = Math.min(...cands.map((c) => c.priority));
  // P41 A-2: 세대수는 이름표가 붙은 후보(priority 1, "주택공급계획 : 268세대")가 있을 때만 정한다.
  // "628세대 포함"처럼 단위만 있는 숫자는 공공주택·임대 같은 부분 세대수가 많아 자동으로 채우지 않는다(후보 목록만).
  if (best !== 1 && cands.every((c) => c.field === 'households')) return null;
  const top = cands.filter((c) => c.priority === best);
  const values = new Set(top.map((c) => c.value));
  if (values.size !== 1) return null;
  const kinds = new Set(top.map((c) => c.kind).filter(Boolean));
  if (kinds.size > 1) return null;
  const first = [...top].sort((a, b) => a.page - b.page)[0]!;
  return first.kind ? { value: first.value, page: first.page, kind: first.kind } : { value: first.value, page: first.page };
}
