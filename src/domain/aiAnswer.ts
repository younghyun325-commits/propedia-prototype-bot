/**
 * P41 E-2 AI 답 읽기(순수, 브라우저 전용 코드 없음). '내 AI로 채우기' 시트에 붙여 넣은 글에서 조건 묶음을 찾는다.
 *
 * 읽는 순서(D69):
 *  1) 조건 링크(`#c=` / `c=`)가 있으면 링크로 읽는다(domain/conditionLink readConditionLink — v1·v2).
 *  2) ```propedia 코드 묶음 안의 JSON {"v":2,"fields":{키:{value,basis,why}}}(P42d) 또는 옛 {"v":1,"fields":{키:{value,said}}}.
 *  3) 묶음이 없으면 글에서 맨 처음 나오는 `{` … 짝이 맞는 `}` JSON을 한 번 더 시도한다.
 *  앞뒤 글(AI의 설명)은 무시한다. 받는 항목·값 검사는 domain/conditionEntry acceptAiField 한 곳(MCP와 같음 — 돈·대출·모르는 키·틀린 값은 버린 목록).
 *  basis "said"(또는 옛 said: true)면 내가 말함, 그 밖은 AI가 추론(llm) + 까닭 why.
 * 붙여 넣은 글은 저장하지 않는다 — 이 함수는 읽기만 하고, 읽은 조건 값만 돌려준다.
 */
import { DROP_REASON_TEXT, acceptStation, extractLinkPayload, readConditionLink, type DongResolver, type ParsedLink } from './conditionLink';
import { STATION_LINK_KEY } from './stationLink';
import { acceptAiField, putEntry } from './conditionEntry';
import { PROFILE_BLOCK_TEXT, hasProfileBlock, parseProfileBlock, type ImportedValue, type ProfileBlockResult } from './intakeImport';
import { LISTING_USE_OF, type IntakeUse } from './intakeProfile';

export const AI_ANSWER_MAX = 20_000;
export const AI_FENCE = 'propedia';

export type AiAnswerFail = 'empty' | 'too_long' | 'not_found' | 'bad_json' | 'bad_link' | 'bad_profile';
/**
 * A02 D: ```propedia-profile 블록(새 흐름 가져오기 프롬프트의 답)을 **먼저** 찾는다 — 옛 ```propedia 묶음 정규식이 이 블록도 잡아 JSON 오류로 끝나던 것을 막는다.
 * 블록에서 읽은 값 전부는 `profile`(돈 구간 포함, 기기 안에서만 쓰임 — /import 화면), 그중 링크로 받을 수 있는 칸(활용 방식·집 종류)만 `link`에도 넣는다
 * (/pro 시트는 link만 쓴다 — 돈은 지금처럼 받지 않음, D67·D276).
 */
export type AiAnswerResult =
  | { ok: true; link: ParsedLink; from: 'link' | 'fence' | 'json' }
  | { ok: true; link: ParsedLink; from: 'profile'; profile: Extract<ProfileBlockResult, { ok: true }> }
  | { ok: false; reason: AiAnswerFail };

/** 실패 까닭(쉬운 말 한 줄) */
export const AI_ANSWER_FAIL_TEXT: Record<AiAnswerFail, string> = {
  empty: 'AI 답을 붙여 넣어 주세요.',
  too_long: '글이 너무 길어요. 조건 묶음이 든 부분만 붙여 넣어 주세요.',
  not_found: '조건 묶음을 찾지 못했어요. AI에게 안내문을 다시 주고 답을 통째로 붙여 넣어 주세요.',
  bad_json: '조건 묶음을 찾지 못했어요. AI에게 안내문을 다시 주고 답을 통째로 붙여 넣어 주세요.',
  bad_link: '링크를 읽지 못했어요. 링크를 통째로 다시 붙여 넣어 주세요.',
  bad_profile: PROFILE_BLOCK_TEXT.bad_format,
};

/** 블록 값 중 링크로 받을 수 있는 칸(지금 조건 항목 — 돈 아님)만 링크 항목으로(같은 검사 acceptAiField) */
function profileToLink(values: readonly ImportedValue[], opts: { dongCode?: DongResolver }): ParsedLink {
  const out: ParsedLink = { version: 2, entries: {}, dropped: [] };
  const add = (key: string, value: unknown) => {
    const r = acceptAiField(key, { value, basis: 'inferred' }, opts);
    for (const reason of r.dropped) out.dropped.push({ key: r.key, reason });
    if (r.entry) putEntry(out.entries, r.key, r.entry);
  };
  for (const v of values) {
    if (v.key === 'use') add('listing.use', LISTING_USE_OF[v.value as IntakeUse]);
    if (v.key === 'property_types') add('listing.assetTypes', v.value);
  }
  return out;
}

/** ```propedia … ``` 안의 글(없으면 null) */
export function fenceBody(text: string): string | null {
  const m = new RegExp('```\\s*' + AI_FENCE + '[^\\n]*\\n([\\s\\S]*?)```', 'i').exec(text);
  return m ? m[1]!.trim() : null;
}

/** 글에서 맨 처음 `{`부터 짝이 맞는 `}`까지(문자열 안의 괄호는 센다에서 뺌). 없으면 null */
export function firstJsonObject(text: string): string | null {
  const start = text.indexOf('{');
  if (start < 0) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i]!;
    if (inStr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}') {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

/** {"v":2|1,"fields":{키:{value,basis?,said?,why?}}} → 링크 항목(MCP와 같은 검사) */
export function answerJsonToLink(obj: unknown, opts: { dongCode?: DongResolver } = {}): ParsedLink | null {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
  const o = obj as { fields?: unknown };
  // "fields" 없이 항목만 바로 온 답도 받는다
  const fields = o.fields && typeof o.fields === 'object' && !Array.isArray(o.fields) ? (o.fields as Record<string, unknown>) : (obj as Record<string, unknown>);
  const out: ParsedLink = { version: 2, entries: {}, dropped: [] };
  for (const [key, raw] of Object.entries(fields)) {
    if (key === 'v') continue;
    // P48 D129 역 가까움 기준(m) — 조건 항목이 아니라 선택 칸
    if (key === STATION_LINK_KEY) {
      acceptStation(out, raw);
      continue;
    }
    // P42d 공통 검사(domain/conditionEntry acceptAiField — MCP와 같은 함수): basis·옛 said·why
    const r = acceptAiField(key, raw, opts);
    for (const reason of r.dropped) out.dropped.push({ key: r.key, reason });
    // P47 D121 옛 선호 id는 r.key(지금 키)로, 둘이 한 키로 모이면 더 강한 쪽
    if (r.entry) putEntry(out.entries, r.key, r.entry);
  }
  return out;
}

/** 붙여 넣은 AI 답 읽기 */
export function parseAiAnswer(text: string, opts: { dongCode?: DongResolver } = {}): AiAnswerResult {
  if (!text || !text.trim()) return { ok: false, reason: 'empty' };
  // A02 D: 새 흐름 블록이 있으면 그것만 읽는다(블록 밖 글·다른 묶음은 무시)
  if (hasProfileBlock(text)) {
    const p = parseProfileBlock(text);
    if (p.ok) return { ok: true, link: profileToLink(p.values, opts), from: 'profile', profile: p };
    return { ok: false, reason: p.reason === 'too_long' ? 'too_long' : p.reason === 'empty' ? 'empty' : 'bad_profile' };
  }
  if (text.length > AI_ANSWER_MAX) return { ok: false, reason: 'too_long' };
  if (extractLinkPayload(text)) {
    const r = readConditionLink(text);
    return r.ok ? { ok: true, link: r.link, from: 'link' } : { ok: false, reason: 'bad_link' };
  }
  const fence = fenceBody(text);
  const candidates: { body: string; from: 'fence' | 'json' }[] = [];
  if (fence !== null) candidates.push({ body: fence, from: 'fence' });
  const first = firstJsonObject(text);
  if (first !== null && first !== fence) candidates.push({ body: first, from: 'json' });
  if (!candidates.length) return { ok: false, reason: 'not_found' };
  for (const c of candidates) {
    let obj: unknown;
    try {
      obj = JSON.parse(c.body);
    } catch {
      continue;
    }
    const link = answerJsonToLink(obj, opts);
    if (link) return { ok: true, link, from: c.from };
  }
  return { ok: false, reason: 'bad_json' };
}

export { DROP_REASON_TEXT };
