/**
 * A02 D ```propedia-profile 블록 읽기(순수, 기기 안 — LLM·네트워크 없음). 붙여넣기 경로(domain/aiAnswer parseAiAnswer)가 먼저 이 블록을 찾는다.
 *  - 블록 **밖** 글은 무시한다(블록 밖 지시문은 아무 영향 없음).
 *  - 블록이 2개 이상이면 첫 번째만 읽고 multiple = true(화면이 "블록이 여러 개라 첫 번째만 읽었어요").
 *  - 모르는 칸은 버리고 이름을 돌려준다. 한 줄이라도 `칸: 값` 모양이 아니면 형식 오류(읽지 않음 — LLM으로 고치지 않음).
 *  - 금액은 구간으로만(`4-5`·`4~5`·`4억~5억`·`1-1.2`, 정확한 금액 `4억 3천`은 그 구간 + 확인 필요). 원값은 돌려주지 않는다(D276).
 *  - 받는 쪽은 모든 값을 출처 AI가 추론(계획서 'LLM 메모리')·확인 안 됨으로 넣는다.
 * 블록 형식은 data-src/import-prompt.md(사용자가 자기 AI에 붙여 넣는 글)와 같다.
 */
import {
  bandGroupOf,
  hubFromText,
  parseMoneyText,
  COMMUTE_MINUTES,
  type AssetType,
  type Household,
  type IntakeHomes,
  type IntakeKey,
  type IntakeUse,
  type IntakeValues,
  type KidsAge,
} from './intakeProfile';

export const PROFILE_FENCE = 'propedia-profile';
/** 이보다 긴 글은 읽지 않는다(멈추지 않게 — 찾기는 한 번 훑기) */
export const PROFILE_TEXT_MAX = 200_000;

/** 블록 칸 이름(가져오기 프롬프트) → 프로필 칸 */
export const BLOCK_KEYS = ['use', 'cash_eok', 'loan', 'income_eok', 'homes', 'sell_eok', 'workplace', 'max_commute_min', 'household', 'kids', 'kids_age', 'move_in_by', 'property_types'] as const;
type BlockKey = (typeof BLOCK_KEYS)[number];

export interface ImportedValue<K extends IntakeKey = IntakeKey> {
  key: K;
  value: IntakeValues[K];
  /** 구간 밖·정확한 금액·허용 시간 밖이라 가장 가까운 값으로 넣음 */
  needsCheck: boolean;
}

export type ProfileBlockFail = 'empty' | 'too_long' | 'not_found' | 'bad_format';
export type ProfileBlockResult =
  | { ok: true; values: ImportedValue[]; unknownKeys: string[]; unreadable: string[]; multiple: boolean }
  | { ok: false; reason: ProfileBlockFail };

export const PROFILE_BLOCK_TEXT = {
  bad_format: '형식이 맞지 않아요. 프롬프트를 다시 복사해 주세요.',
  not_found: '```propedia-profile 블록을 찾지 못했어요. AI 답을 통째로 붙여 넣어 주세요.',
  empty: 'AI 답을 붙여 넣어 주세요.',
  too_long: '글이 너무 길어요. 블록이 든 부분만 붙여 넣어 주세요.',
  multiple: '블록이 여러 개라 첫 번째만 읽었어요.',
  unknown: (n: number) => `모르는 칸 ${n}개는 버렸어요.`,
  unreadable: (n: number) => `값을 읽지 못한 칸 ${n}개는 비워 뒀어요.`,
} as const;

/** 블록 본문들(여는 줄 ```propedia-profile … 닫는 줄 ```). 한 번 훑기 */
export function profileBlocks(text: string): string[] {
  const out: string[] = [];
  const open = '```' + PROFILE_FENCE;
  let i = text.indexOf(open);
  while (i >= 0) {
    const lineEnd = text.indexOf('\n', i);
    if (lineEnd < 0) break;
    const close = text.indexOf('```', lineEnd + 1);
    if (close < 0) {
      out.push(text.slice(lineEnd + 1));
      break;
    }
    out.push(text.slice(lineEnd + 1, close));
    i = text.indexOf(open, close + 3);
  }
  return out;
}

export const hasProfileBlock = (text: string): boolean => text.includes('```' + PROFILE_FENCE);

const norm = (s: string) => s.replace(/\s+/g, '').toLowerCase();
const USE_WORDS: Record<string, IntakeUse> = { live: 'live', 바로실거주: 'live', 실거주: 'live', 바로살아요: 'live', later: 'later', 나중입주: 'later', 나중에입주: 'later', 나중에들어가요: 'later', rent: 'rent', 임대: 'rent', 세를줄것: 'rent', 세를줄거예요: 'rent' };
const HOMES_WORDS: Record<string, IntakeHomes> = { none: 'none', 무주택: 'none', 집없음: 'none', 없어요: 'none', 없음: 'none', one_sell: 'one_sell', '1채팔예정': 'one_sell', '1주택팔예정': 'one_sell', one_keep: 'one_keep', '1채계속가짐': 'one_keep', '1주택유지': 'one_keep', two_plus: 'two_plus', '2채이상': 'two_plus', '2주택이상': 'two_plus', 다주택: 'two_plus' };
const YES = ['yes', '예', '네', 'y', 'true', '써요', '쓸거예요'];
const NO = ['no', '아니오', '아니요', 'n', 'false', '안써요'];

function kidsAgeOf(s: string): KidsAge | undefined {
  const t = norm(s);
  if (/infant|미취학|유아|영아/.test(t)) return 'infant';
  if (/elementary|초등/.test(t)) return 'elementary';
  if (/middle_high|중학|고등|중·고|중고/.test(t)) return 'middle_high';
  if (/adult|성인/.test(t)) return 'adult';
  return undefined;
}

function householdOf(s: string): Household | null {
  const t = norm(s);
  if (/^(single|1인|혼자|1인가구)$/.test(t)) return { kind: 'single' };
  if (/couple_kids|자녀|아이|아들|딸/.test(t)) {
    const n = /(\d+)/.exec(t);
    const kidsAge = kidsAgeOf(t);
    return { kind: 'couple_kids', kids: n ? Number(n[1]) : 1, ...(kidsAge ? { kidsAge } : {}) };
  }
  if (/^(couple|부부|신혼부부)$/.test(t)) return { kind: 'couple' };
  if (/^(other|기타)$/.test(t)) return { kind: 'other' };
  return null;
}

function moveInOf(s: string): string | null {
  const t = s.trim();
  if (/^(any|상관없어요|상관없음)$/.test(norm(t))) return 'any';
  const m = /^(\d{4})\s*[-./년]\s*(\d{1,2})/.exec(t);
  if (!m) return null;
  const mo = Number(m[2]);
  return mo >= 1 && mo <= 12 ? `${m[1]}-${String(mo).padStart(2, '0')}` : null;
}

function typesOf(s: string): AssetType[] | null {
  const parts = s.split(/[,·/]/).map(norm).filter(Boolean);
  const out: AssetType[] = [];
  for (const p of parts) {
    if (/^(apartment|아파트)$/.test(p)) out.push('apartment');
    else if (/^(officetel|오피스텔)$/.test(p)) out.push('officetel');
    else return null;
  }
  return out.length ? [...new Set(out)] : null;
}

/** `칸: 값 # 설명` 줄들 → 칸 → 값(빈 값은 없음). 모양이 틀린 줄이 있으면 null */
function readLines(body: string): Map<string, string> | null {
  const m = new Map<string, string>();
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.replace(/\s+#.*$/, '').replace(/^#.*$/, '').trim();
    if (!line) continue;
    const kv = /^([A-Za-z_][A-Za-z0-9_]*)\s*:\s*(.*)$/.exec(line);
    if (!kv) return null;
    let v = kv[2]!.trim();
    if (/^(['"]).*\1$/.test(v)) v = v.slice(1, -1).trim();
    if (v.startsWith('[') && v.endsWith(']')) v = v.slice(1, -1);
    if (v && v !== '~' && v.toLowerCase() !== 'null') m.set(kv[1]!, v);
  }
  return m;
}

/** 붙여 넣은 글에서 첫 블록을 읽는다 */
export function parseProfileBlock(text: string): ProfileBlockResult {
  if (!text || !text.trim()) return { ok: false, reason: 'empty' };
  if (text.length > PROFILE_TEXT_MAX) return { ok: false, reason: 'too_long' };
  const blocks = profileBlocks(text);
  if (!blocks.length) return { ok: false, reason: 'not_found' };
  const lines = readLines(blocks[0]!);
  if (!lines) return { ok: false, reason: 'bad_format' };
  const values: ImportedValue[] = [];
  const unknownKeys: string[] = [];
  const unreadable: string[] = [];
  const put = <K extends IntakeKey>(key: K, value: IntakeValues[K] | null, needsCheck = false, src: string = key) => {
    if (value === null) unreadable.push(src);
    else values.push({ key, value, needsCheck } as ImportedValue);
  };
  for (const [k, v] of lines) {
    if (!(BLOCK_KEYS as readonly string[]).includes(k)) {
      unknownKeys.push(k);
      continue;
    }
    const key = k as BlockKey;
    if (key === 'use') put('use', USE_WORDS[norm(v)] ?? null, false, k);
    else if (key === 'homes') put('homes', HOMES_WORDS[norm(v)] ?? null, false, k);
    else if (key === 'loan') put('loan', YES.includes(norm(v)) ? true : NO.includes(norm(v)) ? false : null, false, k);
    else if (key === 'cash_eok' || key === 'income_eok' || key === 'sell_eok') {
      const target = (key === 'cash_eok' ? 'cash_band' : key === 'income_eok' ? 'income_band' : 'sell_band') as 'cash_band';
      const g = bandGroupOf(target)!;
      const r = parseMoneyText(g, v);
      put(target, r ? r.band.id : null, r?.needsCheck ?? false, k);
    } else if (key === 'move_in_by') put('move_in_by', moveInOf(v), false, k);
    else if (key === 'property_types') put('property_types', typesOf(v), false, k);
  }
  // 가구: household + kids + kids_age
  const hh = lines.get('household');
  if (hh !== undefined) {
    const base = householdOf(hh);
    if (base) {
      const kids = lines.get('kids');
      const age = lines.get('kids_age');
      if (kids && /^\d+$/.test(kids.trim())) {
        base.kind = Number(kids) > 0 ? 'couple_kids' : base.kind;
        if (Number(kids) > 0) base.kids = Number(kids);
      }
      const a = age ? kidsAgeOf(age) : undefined;
      if (a && base.kind === 'couple_kids') base.kidsAge = a;
      put('household', base);
    } else unreadable.push('household');
  }
  // 통근: workplace + max_commute_min(목록 밖 목적지는 받지 않음, 시간은 가장 가까운 칩)
  const wp = lines.get('workplace');
  if (wp !== undefined) {
    const hub = hubFromText(wp);
    const mm = lines.get('max_commute_min');
    const n = mm ? Number(/(\d+)/.exec(mm)?.[1]) : NaN;
    if (!hub || !Number.isFinite(n)) unreadable.push('workplace');
    else {
      const nearest = [...COMMUTE_MINUTES].sort((a, b) => Math.abs(a - n) - Math.abs(b - n))[0]!;
      put('commute', { hubId: hub.id, minutes: nearest }, nearest !== n);
    }
  }
  return { ok: true, values, unknownKeys, unreadable, multiple: blocks.length > 1 };
}
