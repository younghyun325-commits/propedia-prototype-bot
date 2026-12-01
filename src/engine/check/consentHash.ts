/**
 * A08-3 동의 문구 해시(앱·서버 공용, 순수 + Web Crypto). 지금 동의 문구(data-src/consent-texts.yaml → checkTexts.json consent)의
 * 버전·항목(id·제목·본문·필수·켜짐·철회)을 키 순서를 고정한 JSON으로 만든 뒤 SHA-256(hex).
 * 서버(create API)는 받은 text_version·text_hash가 이 값과 같을 때만 저장한다(다르면 409 CONSENT_OUTDATED — 사용자가 본 문구가 지금 문구와 다름).
 */
import checkTexts from '../../data/check/checkTexts.json';

interface ConsentItem {
  id: string;
  title: string;
  required: boolean;
  phase: string;
  enabled: boolean;
  body: string[];
  withdraw: string;
}
export interface ConsentTexts {
  text_version: string;
  status: string;
  items: ConsentItem[];
}

export const CONSENT_TEXTS = (checkTexts as unknown as { consent: ConsentTexts }).consent;

/** 순수: 해시 대상 글(키 순서 고정) */
export function consentCanonical(c: ConsentTexts = CONSENT_TEXTS): string {
  return JSON.stringify({
    text_version: c.text_version,
    items: c.items.map((i) => ({ id: i.id, title: i.title, required: i.required, phase: i.phase, enabled: i.enabled, body: i.body, withdraw: i.withdraw })),
  });
}

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function sha256Hex(text: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error('Web Crypto가 없어요');
  return hex(await subtle.digest('SHA-256', new TextEncoder().encode(text)));
}

export const consentTextHash = (c: ConsentTexts = CONSENT_TEXTS): Promise<string> => sha256Hex(consentCanonical(c));

/** 동의할 수 있는 항목(지금 켜진 것) · 반드시 동의해야 하는 항목(필수 + 켜짐) */
export const CONSENT_ENABLED_IDS = CONSENT_TEXTS.items.filter((i) => i.enabled).map((i) => i.id);
export const CONSENT_REQUIRED_IDS = CONSENT_TEXTS.items.filter((i) => i.enabled && i.required).map((i) => i.id);

/** 순수: 키를 정렬한 JSON(같은 값이면 같은 글 — payload_hash용) */
export function canonicalJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(',')}]`;
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .sort()
      .filter((k) => o[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(v);
}
