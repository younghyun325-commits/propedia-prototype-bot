/**
 * DS10 S3 MCP 규격 처리(D530) — SDK(1.32.2, 아는 규격 2025-11-25까지) 앞에서 하는 일만 모은다.
 * - 받는 규격: 2026-07-28(상태 없음) + SDK가 아는 규격 전부. 요청 머리 `MCP-Protocol-Version`이 목록 밖이면 400 UnsupportedProtocolVersion.
 *   머리가 없으면 받는다(규격: 머리 없으면 기본 규격으로 본다).
 * - `server/discover`: 받는 규격·서버 정보·기능을 바로 답한다(SDK에 없는 메서드).
 * - 2026-07-28 initialize: SDK에는 2025-11-25로 넘기고, 답의 protocolVersion만 2026-07-28로 바꿔 돌려준다(이 서버는 원래 상태 없음 — 세션 없음).
 * - Origin 확인: 머리가 있으면 허용 목록(운영 사이트·ALLOWED_ORIGINS·localhost·AI 앱 웹)만, 없으면(서버에서 부르는 AI 앱·명령줄) 받는다.
 * - 도구 시간 제한 8초.
 * 이 파일은 브라우저 코드를 쓰지 않는다(MCP 묶음에 들어감).
 */
import { LATEST_PROTOCOL_VERSION, SUPPORTED_PROTOCOL_VERSIONS } from '@modelcontextprotocol/sdk/types.js';

/** 상태 없는 새 규격(DS10 S3) */
export const STATELESS_PROTOCOL_VERSION = '2026-07-28';
/** 이 서버가 받는 규격(새 규격 먼저) */
export const MCP_PROTOCOL_VERSIONS: readonly string[] = [STATELESS_PROTOCOL_VERSION, ...SUPPORTED_PROTOCOL_VERSIONS.filter((v) => v !== STATELESS_PROTOCOL_VERSION)];
/** SDK에 넘길 때 쓰는 규격(SDK가 아는 가장 새 것) */
export const SDK_PROTOCOL_VERSION: string = LATEST_PROTOCOL_VERSION;
/** 도구 하나의 시간 제한 */
export const MCP_TOOL_TIMEOUT_MS = 8000;
export const TOOL_TIMEOUT_TEXT = '시간이 오래 걸려 멈췄어요. 잠시 뒤 다시 해 주세요.';
/** 머리 없는 서버 쪽 호출 밖에 브라우저에서 부르는 MCP 클라이언트의 출처(AI 앱 웹·로컬 검사 도구) */
export const AI_CLIENT_ORIGINS: readonly string[] = ['https://claude.ai', 'https://chatgpt.com', 'https://chat.openai.com'];

export type VersionCheck = { ok: true; version: string | null } | { ok: false; requested: string };

/** 요청 머리의 규격 확인(없으면 통과) */
export function checkProtocolHeader(header: string | null): VersionCheck {
  if (header === null || header.trim() === '') return { ok: true, version: null };
  const v = header.trim();
  return MCP_PROTOCOL_VERSIONS.includes(v) ? { ok: true, version: v } : { ok: false, requested: v };
}

/** 400 본문 — UnsupportedProtocolVersion(받는 규격 목록을 함께) */
export function unsupportedVersionBody(requested: string, id: unknown = null) {
  return { jsonrpc: '2.0' as const, id: id ?? null, error: { code: -32600, message: 'UnsupportedProtocolVersion', data: { requested, supported: [...MCP_PROTOCOL_VERSIONS] } } };
}

const isLocalOrigin = (o: string): boolean => {
  try {
    const u = new URL(o);
    return u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '[::1]';
  } catch {
    return false;
  }
};

/** Origin 머리 확인: 없으면 받음, 있으면 운영 사이트·허용 목록·localhost·AI 앱 웹만 */
export function originAllowed(originHeader: string | null, siteOrigins: readonly string[], allowed: readonly string[] | null | undefined): boolean {
  if (originHeader === null || originHeader === '') return true;
  const o = originHeader.trim().replace(/\/+$/, '');
  if (o === 'null') return false;
  const list = [...siteOrigins, ...(allowed ?? []), ...AI_CLIENT_ORIGINS].map((x) => x.trim().replace(/\/+$/, '')).filter(Boolean);
  return list.includes(o) || isLocalOrigin(o);
}

/** server/discover 답 */
export function discoverResult(name: string, version: string) {
  return {
    supportedVersions: [...MCP_PROTOCOL_VERSIONS],
    serverInfo: { name, version },
    capabilities: { tools: { listChanged: false } },
    stateless: true,
  };
}

type Rpc = { jsonrpc?: string; id?: unknown; method?: string; params?: Record<string, unknown> };
const asRpc = (body: unknown): Rpc | null => (body && typeof body === 'object' && !Array.isArray(body) ? (body as Rpc) : null);

/** 본문이 server/discover 요청이면 그 id(아니면 undefined) */
export function discoverRequestId(body: unknown): { id: unknown } | undefined {
  const r = asRpc(body);
  return r?.method === 'server/discover' ? { id: r.id ?? null } : undefined;
}

/** 2026-07-28 initialize면 SDK가 아는 규격으로 바꾼 본문과 표시(답을 되돌릴 때 씀) */
export function downgradeInitialize(body: unknown): { body: unknown; wanted: string | null } {
  const r = asRpc(body);
  if (r?.method !== 'initialize' || r.params?.protocolVersion !== STATELESS_PROTOCOL_VERSION) return { body, wanted: null };
  return { body: { ...r, params: { ...r.params, protocolVersion: SDK_PROTOCOL_VERSION } }, wanted: STATELESS_PROTOCOL_VERSION };
}

/** SDK 답(JSON 글)의 initialize 결과 protocolVersion을 되돌림 — 고칠 것이 없으면 그대로 */
export function upgradeInitializeText(text: string, wanted: string | null): string {
  if (!wanted) return text;
  try {
    const j = JSON.parse(text) as { result?: { protocolVersion?: string } };
    if (j?.result && typeof j.result.protocolVersion === 'string') {
      j.result.protocolVersion = wanted;
      return JSON.stringify(j);
    }
  } catch {
    // SSE 등 JSON이 아닌 답은 그대로
  }
  return text;
}

/** 도구 하나를 8초 안에 — 넘으면 오류 결과(던지지 않음) */
export async function withToolTimeout<T>(run: () => Promise<T>, onTimeout: () => T, ms = MCP_TOOL_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([run(), new Promise<T>((resolve) => (timer = setTimeout(() => resolve(onTimeout()), ms)))]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
