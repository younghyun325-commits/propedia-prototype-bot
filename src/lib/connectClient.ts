/**
 * P42 D-1 앱이 연결 코드 서버(/api/connect*)를 부르는 곳 한 군데(같은 출처 — 사용자 입력·조건 값은 보내지 않는다).
 * - status: 켜져 있는지(실패·JSON 아님·404면 꺼진 것으로 — 단추를 보이지 않음, D42)
 * - issue: 코드 + 읽기 비밀값(화면 상태에만 둔다 — localStorage·주소에 남기지 않음)
 * - take: 코드 + 비밀값 → waiting | ready | gone. ready면 받은 값을 링크와 같은 검사로 다시 읽어 ParsedLink로(미리보기 입력이 링크 경로와 같게)
 */
import { encodeLink, readConditionLink, type DropReason, type LinkEntry, type ParsedLink } from '../domain/conditionLink';

export const CONNECT_PATHS = { status: '/api/connect/status', issue: '/api/connect', take: '/api/connect/take' } as const;
/** 받기 기다리는 간격(ms)·코드 유효 시간(ms)·조용히 다시 시도하는 네트워크 오류 횟수 */
export const CONNECT_POLL_MS = 3_000;
export const CONNECT_TTL_MS = 600_000;
export const CONNECT_QUIET_RETRIES = 3;

export interface IssuedCode {
  code: string;
  secret: string;
  expiresAt: string;
}
export interface TakeResponse {
  status: 'waiting' | 'ready' | 'gone';
  fields?: Record<string, LinkEntry>;
  dropped?: { key: string; reason: string }[];
  /** P48 D129 역 가까움 기준(m) — 보낸 조건에 있을 때만 */
  stationM?: number;
}

const DROP_REASONS: readonly DropReason[] = ['unknown_key', 'not_allowed', 'bad_value', 'bad_source', 'outside_gangnam', 'station_off_list'];

/** 켜져 있는가(어떤 실패든 false) */
export async function fetchConnectStatus(fetchFn: typeof fetch = fetch): Promise<boolean> {
  try {
    const r = await fetchFn(CONNECT_PATHS.status, { headers: { accept: 'application/json' }, cache: 'no-store' });
    if (!r.ok) return false;
    const j = (await r.json()) as { enabled?: unknown };
    return j.enabled === true;
  } catch {
    return false;
  }
}

export async function issueConnectCode(fetchFn: typeof fetch = fetch): Promise<IssuedCode> {
  const r = await fetchFn(CONNECT_PATHS.issue, { method: 'POST', headers: { accept: 'application/json' }, cache: 'no-store' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const j = (await r.json()) as Partial<IssuedCode>;
  if (typeof j.code !== 'string' || !/^\d{6}$/.test(j.code) || typeof j.secret !== 'string' || typeof j.expiresAt !== 'string') throw new Error('bad');
  return { code: j.code, secret: j.secret, expiresAt: j.expiresAt };
}

export async function takeConnect(code: string, secret: string, fetchFn: typeof fetch = fetch): Promise<TakeResponse> {
  const r = await fetchFn(CONNECT_PATHS.take, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ code, secret }),
    cache: 'no-store',
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const j = (await r.json()) as TakeResponse;
  if (j.status !== 'waiting' && j.status !== 'ready' && j.status !== 'gone') throw new Error('bad');
  return j;
}

/** 받은 값 → 미리보기 입력(링크와 같은 검사로 다시 읽는다 — 서버가 보낸 값을 그대로 믿지 않음) */
export function takeToLink(t: TakeResponse): ParsedLink | null {
  if (t.status !== 'ready' || !t.fields) return null;
  const r = readConditionLink(encodeLink(t.fields, undefined, { stationM: t.stationM }));
  if (!r.ok) return null;
  const extra = (t.dropped ?? [])
    .filter((d) => (DROP_REASONS as readonly string[]).includes(d.reason))
    .map((d) => ({ key: d.key, reason: d.reason as DropReason }));
  return { ...r.link, dropped: [...extra, ...r.link.dropped] };
}

/** "123456" → "123 456"(읽기 쉽게) */
export const spacedCode = (code: string): string => `${code.slice(0, 3)} ${code.slice(3)}`;
/** 남은 시간 "m:ss" */
export function remainText(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
