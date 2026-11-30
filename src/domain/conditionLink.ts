/**
 * P41 C 조건 링크(`#c=`) 읽기·쓰기 한 곳(D65). 브라우저 전용 코드(window·DOM·zustand)를 쓰지 않는다 — 앱과 서버 함수(api/mcp)가 같은 함수를 쓴다.
 *
 * - v2: `#c=2.<payload>`. payload = base64url(UTF-8 JSON) — 짧은 키 → [값, 출처 글자]. 출처는 said(s)·llm(l)·user(u)만 담는다
 *   (derived·default는 담지 않음 — 받는 쪽 규칙표가 다시 정한다). 선호 조건 값은 m(꼭)·n(있으면 좋음)·x(고르지 않음).
 * - v1: `#c=<base64url(JSON {v:1, fields:{키: 값}})>`(P31 serializeForShare 모양, 출처 없음). 읽을 때 출처는 llm('AI가 추론' — 사용자가
 *   고른 것처럼 보이지 않게, P40 D55의 '알 수 없으면 llm'과 같은 원칙, D66). 화면 머리 문구는 v1이면 늘 "공유받은 조건 링크예요".
 * - 받는 항목: conditionForm에서 aiFill이고 링크로 받을 수 있는 항목(engine/conditions/fields allowLink, 돈·대출 아님)만.
 *   모르는 키·형식이 틀린 값·돈·대출 칸은 버리고 버린 목록(dropped)을 돌려준다. 이름·연락처 같은 개인정보 칸은 없다(조건 값만).
 * - 짧은 키 표(SHORT_KEYS)는 한 번 정하면 바꾸지 않는다(옛 링크가 열려야 하므로). 선호 조건은 'p' + 선호 id.
 */
import { CONDITION_DEFS, conditionDef } from './conditionForm';
import { fieldDef } from '../engine/conditions/fields';
import type { ConditionProfile, Source } from '../engine/conditions/types';
import { PREFERENCES } from '../config/preferences';
import { dongCodeOf, dongNameOf, resolveDong } from './dongNames';
import { cleanWhy } from './conditionWhy';
import { LEGACY_PREF_IDS, currentPrefKey, strongerPrefEntry } from './legacyPrefs';
import { STATION_LINK_KEY, STATION_LINK_SHORT, STATION_OFF_LIST_TEXT, readStationValue } from './stationLink';
import { STATION_CHIPS } from '../config/station';
import { purposeHashSuffix, readPurposeParam, type Purpose } from './purpose';

export const LINK_HASH_KEY = 'c';
export const LINK_VERSION = 2;
export const LINK_MAX_INPUT = 20_000;

export type LinkSource = 'said' | 'llm' | 'user';
export const LINK_SOURCES: readonly LinkSource[] = ['said', 'llm', 'user'];
const SRC_CODE: Record<LinkSource, string> = { said: 's', llm: 'l', user: 'u' };
const CODE_SRC: Record<string, LinkSource> = { s: 'said', l: 'llm', u: 'user' };

/** 프로필 값으로 바꾼 링크 항목 */
export interface LinkEntry {
  value: unknown;
  s: LinkSource;
  /** P42d AI가 추론한 까닭 한 줄(60자 이하, domain/conditionWhy cleanWhy를 거친 값) */
  why?: string;
}

/** P42d 링크 전체 길이 상한(넘으면 긴 why부터 뺀다 — 값은 빼지 않음) */
export const LINK_MAX_LEN = 1500;
export type DropReason = 'unknown_key' | 'not_allowed' | 'bad_value' | 'bad_source' | 'outside_gangnam' | 'station_off_list';
export const DROP_REASON_TEXT: Record<DropReason, string> = {
  unknown_key: '모르는 항목이에요',
  not_allowed: '돈·대출 정보는 링크로 받지 않아요',
  bad_value: '값의 형식이 맞지 않아요',
  bad_source: '누가 정한 값인지 알 수 없어요',
  outside_gangnam: '강남구 동이 아니에요',
  // P48 D129 역 기준 값이 칩 목록 밖 → 기본 500m로 받았다(버린 것이 아니라 바꿔 받은 보고 줄)
  station_off_list: STATION_OFF_LIST_TEXT,
};
export interface DroppedEntry {
  key: string;
  reason: DropReason;
}
/** P48 D129 링크 항목 밖의 선택 칸(조건 프로필 항목이 아닌 섹션 값) */
export interface LinkExtra {
  /** '역 가까움' 기준(m, 칩 목록 값). 없으면 받는 쪽 그대로(개수 세기는 기본 500m) */
  stationM?: number;
  /**
   * P53 목적(domain/purpose — unset 빼고 3종). payload 밖 해시 매개변수 `&purpose=…`로 싣는다(base64 안이 아님 — 사람·AI가 읽을 수 있게).
   * 없거나 틀린 값이면 받는 쪽 그대로. 판정에 쓰지 않는다(D171).
   */
  purpose?: Exclude<Purpose, 'unset'>;
}
export interface ParsedLink extends LinkExtra {
  version: 1 | 2;
  entries: Record<string, LinkEntry>;
  dropped: DroppedEntry[];
}
export type LinkReadResult = { ok: true; link: ParsedLink } | { ok: false; reason: 'empty' | 'bad_format' | 'too_long' };

/** 짧은 키(바꾸지 않음) */
export const SHORT_KEYS: Readonly<Record<string, string>> = {
  'listing.use': 'u',
  'conditions.moveIn': 'm',
  'listing.assetTypes': 't',
  'regions.band': 'b',
  'regions.officetelBand': 'o',
  'conditions.dongs': 'd',
  ...Object.fromEntries(PREFERENCES.map((p) => [`pref.${p.id}`, `p${p.id}`])),
};
const LONG_KEYS: Readonly<Record<string, string>> = {
  ...Object.fromEntries(Object.entries(SHORT_KEYS).map(([k, v]) => [v, k])),
  // P47 D121: 옛 링크의 짧은 키(지금 양식에는 없음) — 읽을 때 domain/legacyPrefs로 'pref.station_near'에 옮긴다
  ...Object.fromEntries(Object.keys(LEGACY_PREF_IDS).map((id) => [`p${id}`, `pref.${id}`])),
};

/** 링크·AI로 받을 수 있는 항목(돈·대출 아님) */
export function isLinkableKey(key: string): boolean {
  const d = conditionDef(key);
  const f = fieldDef(key);
  return !!d && !!f && d.aiFill && f.allowLink && f.allowAi && !f.sensitive;
}
export const LINKABLE_KEYS: readonly string[] = CONDITION_DEFS.map((d) => d.key).filter(isLinkableKey);

const isPrefKey = (k: string) => k.startsWith('pref.');

// ── 양식 값(conditionForm 선택지 값) ↔ 프로필 값 ────────────────────

export type DongResolver = (nameOrCode: string) => string | null;

/** 양식 값 → 프로필 값, 못 받으면 까닭. 관심 동은 강남구 밖 이름만 따로 버리고 나머지는 받는다(outside: 버린 동 이름) */
export function formToProfileValueDetailed(
  key: string,
  form: unknown,
  opts: { dongCode?: DongResolver } = {},
): { ok: true; value: unknown; outside: string[] } | { ok: false; reason: DropReason; outside: string[] } {
  if (key === 'conditions.dongs') {
    const arr = Array.isArray(form) ? form : typeof form === 'string' ? [form] : null;
    if (!arr) return { ok: false, reason: 'bad_value', outside: [] };
    const codes: string[] = [];
    const outside: string[] = [];
    for (const x of arr) {
      if (typeof x !== 'string') return { ok: false, reason: 'bad_value', outside: [] };
      // P42 A-4: 동 이름 표(domain/dongNames)로 바꾼다 — 지도 자료를 기다리지 않는다
      const r = resolveDong(x);
      const c = r.ok ? r.code : (opts.dongCode?.(x.trim()) ?? null);
      if (c && dongNameOf(c)) {
        if (!codes.includes(c)) codes.push(c);
      } else if (!r.ok && r.reason === 'outside') outside.push(x.trim());
      else return { ok: false, reason: 'bad_value', outside };
    }
    if (!codes.length) return outside.length ? { ok: false, reason: 'outside_gangnam', outside } : { ok: false, reason: 'bad_value', outside };
    const v = formToProfileValue(key, codes);
    return v ? { ok: true, value: v.value, outside } : { ok: false, reason: 'bad_value', outside };
  }
  const v = formToProfileValue(key, form, opts);
  return v ? { ok: true, value: v.value, outside: [] } : { ok: false, reason: 'bad_value', outside: [] };
}

/** 양식 값(AI·붙여넣기·MCP가 보내는 값) → 프로필 값. 틀리면 null */
export function formToProfileValue(key: string, form: unknown, opts: { dongCode?: DongResolver } = {}): { value: unknown } | null {
  const f = fieldDef(key);
  if (!f) return null;
  let v: unknown = form;
  if (isPrefKey(key)) {
    if (form === 'must' || form === 'nice') v = { selected: true, level: form };
    else if (form === 'off') v = { selected: false, level: 'must' };
    else if (form && typeof form === 'object') v = form; // 이미 프로필 모양이면 그대로 검사
    else return null;
  } else if (key === 'conditions.dongs') {
    const arr = Array.isArray(form) ? form : typeof form === 'string' ? [form] : null;
    if (!arr) return null;
    const codes: string[] = [];
    for (const x of arr) {
      if (typeof x !== 'string') return null;
      const c = dongCodeOf(x) ?? opts.dongCode?.(x.trim()) ?? null;
      if (!c || !dongNameOf(c)) return null;
      if (!codes.includes(c)) codes.push(c);
    }
    v = codes;
  } else {
    const d = conditionDef(key);
    if (d?.kind === 'multi' && typeof form === 'string') v = [form];
    if (d?.kind === 'multi' && Array.isArray(v)) v = [...new Set(v as unknown[])];
  }
  return f.schema.safeParse(v).success && v !== null && !(Array.isArray(v) && v.length === 0) ? { value: v } : null;
}

/** 프로필 값 → 양식 값(안내·표시용) */
export function profileToFormValue(key: string, value: unknown): unknown {
  if (isPrefKey(key) && value && typeof value === 'object') {
    const p = value as { selected?: boolean; level?: string };
    return p.selected ? p.level : 'off';
  }
  return value;
}

// ── 프로필 → 링크 항목 ──────────────────────────────

/** 프로필에서 링크에 담을 항목: 받을 수 있는 칸 중 출처가 user·said·llm이고 값이 있는 것('해당 없음' 제외) */
export function profileToLinkEntries(profile: ConditionProfile): Record<string, LinkEntry> {
  const out: Record<string, LinkEntry> = {};
  for (const key of LINKABLE_KEYS) {
    const f = profile.fields[key];
    if (!f || f.na || f.value === null || f.value === undefined) continue;
    if (!(LINK_SOURCES as readonly string[]).includes(f.source)) continue;
    if (Array.isArray(f.value) && f.value.length === 0) continue;
    out[key] = f.why && f.source !== 'user' ? { value: f.value, s: f.source as LinkSource, why: f.why } : { value: f.value, s: f.source as LinkSource };
  }
  return out;
}

// ── 인코딩(UTF-8 → base64url, node·브라우저 공통 btoa/atob) ────────────────

function b64urlEncode(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlDecode(s: string): string | null {
  try {
    const norm = s.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(norm + '='.repeat((4 - (norm.length % 4)) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

const PREF_CODE: Record<string, string> = { must: 'm', nice: 'n', off: 'x' };
const CODE_PREF: Record<string, string> = { m: 'must', n: 'nice', x: 'off' };

/**
 * 링크 항목 → `2.<payload>`(키 순서는 SHORT_KEYS 순서로 고정 — 같은 조건이면 같은 링크).
 * 항목 = [값, 출처 글자] 또는 P42d [값, 출처 글자, why]. maxLen(기본 LINK_MAX_LEN)을 넘으면 긴 why부터 하나씩 뺀다(값은 빼지 않음).
 */
export function encodeLink(entries: Readonly<Record<string, LinkEntry>>, maxLen: number = LINK_MAX_LEN, extra: LinkExtra = {}): string {
  const obj: Record<string, [unknown, string] | [unknown, string, string] | number> = {};
  const whys: { short: string; len: number }[] = [];
  for (const key of Object.keys(SHORT_KEYS)) {
    const e = entries[key];
    if (!e || !isLinkableKey(key)) continue;
    const v = isPrefKey(key) ? PREF_CODE[String(profileToFormValue(key, e.value))] : e.value;
    if (v === undefined) continue;
    const short = SHORT_KEYS[key]!;
    const why = e.s !== 'user' ? cleanWhy(e.why) : undefined;
    obj[short] = why ? [v, SRC_CODE[e.s], why] : [v, SRC_CODE[e.s]];
    if (why) whys.push({ short, len: why.length });
  }
  // P48 D129 선택 칸: 역 가까움 기준(m). 칩 목록 값만 싣는다
  if (typeof extra.stationM === 'number' && STATION_CHIPS.includes(extra.stationM)) obj[STATION_LINK_SHORT] = extra.stationM;
  const enc = () => `${LINK_VERSION}.${b64urlEncode(JSON.stringify(obj))}`;
  let out = enc();
  // 긴 why부터(같으면 키 순서 뒤쪽부터) 뺀다
  whys.sort((a, b) => b.len - a.len);
  for (const w of whys) {
    if (out.length <= maxLen) break;
    const pair = obj[w.short] as [unknown, string, string];
    obj[w.short] = [pair[0], pair[1]];
    out = enc();
  }
  return out;
}

/**
 * A01 D268: 조건 링크가 여는 경로 = 기존 투자 지도 대시보드 `/pro`(src/config/home.ts PRO_PREFIX와 같은 값 — 이 파일은 MCP 서버 묶음에도 들어가 home.ts를 가져오지 않는다, 테스트가 같은지 본다).
 * 옛 링크(`/#c=…`)는 앱이 `/pro#c=…`로 한 번에 보낸다(src/app/routes/legacyRedirects.ts).
 */
export const LINK_PATH = '/pro';

/** 절대 주소 조건 링크(대시보드 `/pro`에 해시). 링크 전체가 LINK_MAX_LEN자를 넘지 않게 why를 줄인다 */
export function conditionLinkUrl(origin: string, entries: Readonly<Record<string, LinkEntry>>, extra: LinkExtra = {}): string {
  const head = `${origin.replace(/\/+$/, '')}${LINK_PATH}#${LINK_HASH_KEY}=`;
  // P53 목적은 payload 뒤 `&purpose=…`(unset·틀린 값이면 붙이지 않음)
  const tail = purposeHashSuffix(extra.purpose);
  return `${head}${encodeLink(entries, LINK_MAX_LEN - head.length - tail.length, extra)}${tail}`;
}

/** P48 D129 역 기준 값 하나를 받는다(링크·붙여넣기·MCP 공통). 목록 밖이면 500m + 보고 줄 */
export function acceptStation(out: { stationM?: number; dropped: DroppedEntry[] }, raw: unknown): void {
  const r = readStationValue(raw);
  if (!r) return;
  out.stationM = r.stationM;
  if (r.offList) out.dropped.push({ key: STATION_LINK_KEY, reason: 'station_off_list' });
}

/** 붙여 넣은 글·주소·해시에서 `c=` 값만(없으면 null) */
export function extractLinkPayload(input: string): string | null {
  const m = /(?:^|[#&?\s])c=([A-Za-z0-9._~%-]+)/.exec(input.trim());
  if (m) {
    try {
      return decodeURIComponent(m[1]!);
    } catch {
      return null;
    }
  }
  return null;
}

/** 링크 하나 받기: 프로필 값 검사, 틀린 것은 버린 목록. P42d why는 cleanWhy(금지어·개인정보 꼴이면 why만 버림) */
function acceptEntry(rawKey: string, value: unknown, s: unknown, out: ParsedLink, rawWhy?: unknown): void {
  // P47 D121 옛 선호 id(역세권 5분·10분)는 '역 가까움'으로 받는다
  const key = currentPrefKey(rawKey);
  if (!fieldDef(key) || !conditionDef(key)) {
    out.dropped.push({ key, reason: 'unknown_key' });
    return;
  }
  if (!isLinkableKey(key)) {
    out.dropped.push({ key, reason: 'not_allowed' });
    return;
  }
  if (typeof s !== 'string' || !(LINK_SOURCES as readonly string[]).includes(s)) {
    out.dropped.push({ key, reason: 'bad_source' });
    return;
  }
  const v = formToProfileValueDetailed(key, value);
  if (v.outside.length) out.dropped.push({ key, reason: 'outside_gangnam' });
  if (!v.ok) {
    if (v.reason !== 'outside_gangnam') out.dropped.push({ key, reason: v.reason });
    return;
  }
  const why = s !== 'user' ? cleanWhy(rawWhy) : undefined;
  const entry: LinkEntry = why ? { value: v.value, s: s as LinkSource, why } : { value: v.value, s: s as LinkSource };
  out.entries[key] = isPrefKey(key) ? strongerPrefEntry(out.entries[key], entry) : entry;
}

/**
 * 조건 링크 읽기(v1·v2). input은 절대 주소·`#c=…`·`c=…`·payload 그대로 모두 받는다.
 * 읽지 못하면 { ok: false } — 부르는 쪽은 지금 조건을 그대로 둔다.
 */
export function readConditionLink(input: string): LinkReadResult {
  if (!input || !input.trim()) return { ok: false, reason: 'empty' };
  if (input.length > LINK_MAX_INPUT) return { ok: false, reason: 'too_long' };
  const r = readConditionLinkBody(input);
  // P53 목적(해시 매개변수 — payload와 따로). 유효한 3종만
  const purpose = readPurposeParam(input);
  if (r.ok && purpose) r.link.purpose = purpose;
  return r;
}

function readConditionLinkBody(input: string): LinkReadResult {
  const payload = extractLinkPayload(input) ?? input.trim().replace(/&purpose=[A-Za-z_]*$/, '');
  if (payload.startsWith(`${LINK_VERSION}.`)) {
    const json = b64urlDecode(payload.slice(2));
    if (json === null) return { ok: false, reason: 'bad_format' };
    let obj: unknown;
    try {
      obj = JSON.parse(json);
    } catch {
      return { ok: false, reason: 'bad_format' };
    }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, reason: 'bad_format' };
    const out: ParsedLink = { version: 2, entries: {}, dropped: [] };
    for (const [short, pair] of Object.entries(obj as Record<string, unknown>)) {
      // P48 D129 선택 칸: 역 가까움 기준(m)
      if (short === STATION_LINK_SHORT) {
        acceptStation(out, pair);
        continue;
      }
      const key = LONG_KEYS[short];
      if (!key) {
        out.dropped.push({ key: short, reason: 'unknown_key' });
        continue;
      }
      // P42d: [값, 출처] 또는 [값, 출처, why]
      if (!Array.isArray(pair) || pair.length < 2 || pair.length > 3) {
        out.dropped.push({ key, reason: 'bad_value' });
        continue;
      }
      const [raw, code, why] = pair as [unknown, unknown, unknown];
      const value = isPrefKey(key) ? (typeof raw === 'string' ? CODE_PREF[raw] : undefined) : raw;
      acceptEntry(key, value, typeof code === 'string' ? CODE_SRC[code] : undefined, out, why);
    }
    return { ok: true, link: out };
  }
  // v1: base64url(JSON {v:1, fields})
  const json = b64urlDecode(payload);
  if (json === null) return { ok: false, reason: 'bad_format' };
  let obj: unknown;
  try {
    obj = JSON.parse(json);
  } catch {
    return { ok: false, reason: 'bad_format' };
  }
  const o = obj as { v?: unknown; fields?: unknown };
  if (!o || typeof o !== 'object' || o.v !== 1) return { ok: false, reason: 'bad_format' };
  const out: ParsedLink = { version: 1, entries: {}, dropped: [] };
  if (o.fields && typeof o.fields === 'object' && !Array.isArray(o.fields))
    for (const [key, value] of Object.entries(o.fields as Record<string, unknown>))
      if (key === STATION_LINK_KEY) acceptStation(out, value);
      else acceptEntry(key, value, 'llm', out);
  return { ok: true, link: out };
}

/** "AI가 만든 조건 링크"인가(v2이고 AI가 추론·내가 말함 항목이 하나라도 있음) */
export const isAiLink = (l: ParsedLink): boolean => l.version === 2 && Object.values(l.entries).some((e) => e.s === 'llm' || e.s === 'said');

/** 링크 출처 → 프로필 출처(같은 이름) */
export const linkSourceToProfile = (s: LinkSource): Source => s;
