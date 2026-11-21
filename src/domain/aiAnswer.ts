/**
 * P41 E-2 AI 답 읽기(순수, 브라우저 전용 코드 없음). '내 AI로 채우기' 시트에 붙여 넣은 글에서 조건 묶음을 찾는다.
 *
 * 읽는 순서(D69):
 *  1) 조건 링크(`#c=` / `c=`)가 있으면 링크로 읽는다(domain/conditionLink readConditionLink — v1·v2).
 *  2) ```propedia 코드 묶음 안의 JSON {"v":1,"fields":{키:{value,said}}}.
 *  3) 묶음이 없으면 글에서 맨 처음 나오는 `{` … 짝이 맞는 `}` JSON을 한 번 더 시도한다.
 *  앞뒤 글(AI의 설명)은 무시한다. 받는 항목·값 검사는 링크와 같다(돈·대출·모르는 키·틀린 값은 버린 목록). said가 없으면 AI가 채움(llm).
 * 붙여 넣은 글은 저장하지 않는다 — 이 함수는 읽기만 하고, 읽은 조건 값만 돌려준다.
 */
import { DROP_REASON_TEXT, extractLinkPayload, formToProfileValueDetailed, isLinkableKey, readConditionLink, type DongResolver, type ParsedLink } from './conditionLink';
import { conditionDef } from './conditionForm';

export const AI_ANSWER_MAX = 20_000;
export const AI_FENCE = 'propedia';

export type AiAnswerFail = 'empty' | 'too_long' | 'not_found' | 'bad_json' | 'bad_link';
export type AiAnswerResult = { ok: true; link: ParsedLink; from: 'link' | 'fence' | 'json' } | { ok: false; reason: AiAnswerFail };

/** 실패 까닭(쉬운 말 한 줄) */
export const AI_ANSWER_FAIL_TEXT: Record<AiAnswerFail, string> = {
  empty: 'AI 답을 붙여 넣어 주세요.',
  too_long: '글이 너무 길어요. 조건 묶음이 든 부분만 붙여 넣어 주세요.',
  not_found: '조건 묶음을 찾지 못했어요. AI에게 안내문을 다시 주고 답을 통째로 붙여 넣어 주세요.',
  bad_json: '조건 묶음을 찾지 못했어요. AI에게 안내문을 다시 주고 답을 통째로 붙여 넣어 주세요.',
  bad_link: '링크를 읽지 못했어요. 링크를 통째로 다시 붙여 넣어 주세요.',
};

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

/** {"v":1,"fields":{키:{value,said}}} → 링크 항목(링크와 같은 검사) */
export function answerJsonToLink(obj: unknown, opts: { dongCode?: DongResolver } = {}): ParsedLink | null {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
  const o = obj as { fields?: unknown };
  // "fields" 없이 항목만 바로 온 답도 받는다
  const fields = o.fields && typeof o.fields === 'object' && !Array.isArray(o.fields) ? (o.fields as Record<string, unknown>) : (obj as Record<string, unknown>);
  const out: ParsedLink = { version: 2, entries: {}, dropped: [] };
  for (const [key, raw] of Object.entries(fields)) {
    if (key === 'v') continue;
    if (!conditionDef(key)) {
      out.dropped.push({ key, reason: 'unknown_key' });
      continue;
    }
    if (!isLinkableKey(key)) {
      out.dropped.push({ key, reason: 'not_allowed' });
      continue;
    }
    const f = raw && typeof raw === 'object' && !Array.isArray(raw) && 'value' in (raw as object) ? (raw as { value: unknown; said?: unknown }) : { value: raw };
    if (f.value === null || f.value === undefined || f.value === '') continue;
    const v = formToProfileValueDetailed(key, f.value, opts);
    if (v.outside.length) out.dropped.push({ key, reason: 'outside_gangnam' });
    if (!v.ok) {
      if (v.reason !== 'outside_gangnam') out.dropped.push({ key, reason: v.reason });
      continue;
    }
    out.entries[key] = { value: v.value, s: f.said === true ? 'said' : 'llm' };
  }
  return out;
}

/** 붙여 넣은 AI 답 읽기 */
export function parseAiAnswer(text: string, opts: { dongCode?: DongResolver } = {}): AiAnswerResult {
  if (!text || !text.trim()) return { ok: false, reason: 'empty' };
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
