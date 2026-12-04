/**
 * P42 C-2·C-3 연결 코드(6자리) — 앱이 코드를 받고(POST /api/connect), AI가 MCP send_conditions로 조건을 보내고, 앱이 받아 간다(POST /api/connect/take).
 * 받은 조건은 앱에서 미리보기를 거쳐야 들어간다(바로 적용하지 않음). 서버 함수 묶음(api/_lib/mcpBundle.js)에 들어간다.
 *
 * 지키는 것:
 * - 코드 6자리 숫자·10분·한 번만(첫 send가 성공하면 잠김). 앱은 코드와 함께 읽기 비밀값(32바이트, 화면에 보이지 않음)을 받는다 — 코드 + 비밀값이 둘 다 맞아야 읽는다.
 * - 앱이 받아 가면 서버에서 바로 지운다. 받지 않아도 10분 뒤 사라진다.
 * - 저장하는 것: 비밀값 해시, 조건 값과 출처·추론 까닭 why(v2 링크 payload, P42d)만. 요청 본문·조건 값·why를 로그에 남기지 않는다.
 * - 돈·대출 칸은 받지 않는다(build_condition_link와 같은 검사 함수 fieldsToEntries).
 * - 횟수: 코드 발급 IP당 1분 5회 · 보내기 시도 IP당 1분 60회·하루 2,000회(P42d D84).
 */
import { z } from 'zod';
import { CONNECT_TTL_SEC, sha256Hex, type ConnectStore } from '../../api/_lib/connectStore';
import { encodeLink, readConditionLink, type LinkEntry, type LinkExtra } from '../domain/conditionLink';
import { getPublicOrigin, normalizeOrigin } from '../../api/_lib/origin';

export const CONNECT_CODE_LEN = 6;
export const ISSUE_RETRIES = 5;
export const CONNECT_MAX_BODY = 8 * 1024;
/**
 * P42d(D84): send_conditions는 AI 앱 서버가 부르고 여러 사용자가 같은 서버 IP를 함께 쓰므로 IP당 1분 60회·하루 2,000회.
 * 코드 발급(사용자 브라우저가 부름)은 그대로 1분 5회. 무작위로 코드를 맞히는 위험은 낮다 — 코드는 한 번만 쓰이고(첫 보내기에서 잠김),
 * 읽으려면 앱이 가진 비밀값이 필요하고, 사용자가 미리보기에서 받아들여야 들어간다.
 */
export const RATE = {
  issuePerMin: 5,
  sendPerMin: 60,
  sendPerDay: 2000,
} as const;

/** send_conditions 결과 문장(쉬운 말) */
export const SEND_TEXT = {
  ok: (filled: number, dropped: number, inferred = 0) =>
    `보냈어요. 앱 화면에서 '받은 조건 보기'를 눌러 확인해 주세요. 채운 항목 ${filled}개(AI가 추론한 항목 ${inferred}개), 버린 항목 ${dropped}개.`,
  notFound: '코드를 찾지 못했어요. 앱에서 새 코드를 받아 다시 알려 주세요.',
  used: '이 코드는 이미 쓰였어요. 앱에서 새 코드를 받아 주세요.',
  rateLimited: '잠시 뒤 다시 해 주세요.',
  // DS11 T2(D580) 꺼져 있을 때(Upstash 환경 변수 없음) — 실패를 숨기지 않고 대신 할 길을 한 줄로
  disabled: '지금은 연결 코드를 쓸 수 없어요. 사이트의 가져오기 탭에서 대화 내용을 붙여 넣어 주세요.',
  empty: '보낼 수 있는 조건이 하나도 없어요. 버린 항목을 확인해 주세요.',
} as const;

export type SendStatus = 'ok' | 'not_found' | 'used' | 'rate_limited' | 'disabled' | 'empty';

/** "123 456"·"123-456" → "123456"(숫자 6자리가 아니면 null) */
export function normalizeCode(input: string): string | null {
  const t = input.replace(/[\s-]/g, '');
  return new RegExp(`^\\d{${CONNECT_CODE_LEN}}$`).test(t) ? t : null;
}

/** 고르게 뽑은 6자리 숫자(앞자리 0 포함) */
export function randomCode(rand: (n: number) => Uint32Array = (n) => globalThis.crypto.getRandomValues(new Uint32Array(n))): string {
  const max = 10 ** CONNECT_CODE_LEN;
  const limit = Math.floor(0x1_0000_0000 / max) * max; // 치우침 없게 넘는 값은 다시 뽑음
  for (;;) {
    const v = rand(1)[0]!;
    if (v < limit) return String(v % max).padStart(CONNECT_CODE_LEN, '0');
  }
}

/** 읽기 비밀값(32바이트 → base64url 43자) */
export function randomSecret(): string {
  const b = globalThis.crypto.getRandomValues(new Uint8Array(32));
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const minuteOf = (ms: number) => Math.floor(ms / 60_000);
const dayOf = (ms: number) => Math.floor(ms / 86_400_000);

// ── 발급·받기·보내기(순수에 가까운 처리 — 저장소·시계를 받는다) ──────────────────

export interface IssueOut {
  code: string;
  secret: string;
  expiresAt: string;
}
export type IssueResult = { ok: true; out: IssueOut } | { ok: false; reason: 'rate_limited' | 'busy' };

export async function issueCode(store: ConnectStore, ip: string, now: number, opts: { code?: () => string } = {}): Promise<IssueResult> {
  if (!(await store.hit(`${ip}:issue:${minuteOf(now)}`, RATE.issuePerMin, 60))) return { ok: false, reason: 'rate_limited' };
  const secret = randomSecret();
  const hash = await sha256Hex(secret);
  for (let i = 0; i < ISSUE_RETRIES; i++) {
    const code = (opts.code ?? randomCode)();
    if (await store.createSession(code, hash, CONNECT_TTL_SEC))
      return { ok: true, out: { code, secret, expiresAt: new Date(now + CONNECT_TTL_SEC * 1000).toISOString() } };
  }
  return { ok: false, reason: 'busy' };
}

export interface TakeOut {
  status: 'waiting' | 'ready' | 'gone';
  /** ready: 받은 조건(링크와 같은 검사를 거친 값·출처) */
  fields?: Record<string, LinkEntry>;
  dropped?: { key: string; reason: string }[];
  /** P48 D129 역 가까움 기준(m) — 보낸 조건에 있을 때만 */
  stationM?: number;
}
export async function takeCode(store: ConnectStore, code: string, secret: string): Promise<TakeOut> {
  const r = await store.takeConditions(code, await sha256Hex(secret));
  if (r.status !== 'ready' || !r.payload) return { status: r.status === 'ready' ? 'gone' : r.status };
  const link = readConditionLink(r.payload);
  if (!link.ok) return { status: 'gone' };
  return {
    status: 'ready',
    fields: link.link.entries,
    dropped: link.link.dropped,
    ...(typeof link.link.stationM === 'number' ? { stationM: link.link.stationM } : {}),
  };
}

export interface SendResultOut {
  status: SendStatus;
  message: string;
  filled: number;
  dropped: { key: string; reason: string; text: string }[];
}

/** send_conditions 처리(fieldsToEntries 결과를 받아 저장소에 한 번 넣는다) */
export async function sendToCode(
  store: ConnectStore | null,
  rawCode: string,
  entries: Readonly<Record<string, LinkEntry>>,
  dropped: SendResultOut['dropped'],
  ip: string,
  now: number,
  /** P48 D129 역 가까움 기준(m, 선택) */
  extra: LinkExtra = {},
): Promise<SendResultOut> {
  const out = (status: SendStatus, message: string, filled = 0): SendResultOut => ({ status, message, filled, dropped });
  if (!store) return out('disabled', SEND_TEXT.disabled);
  // 보내기 시도는 맞든 틀리든 센다(맞는 코드는 한 번이면 끝나 사실상 잘못된 시도 제한 — 막힌 뒤에는 맞는 코드도 기다린다)
  const okMin = await store.hit(`${ip}:send:${minuteOf(now)}`, RATE.sendPerMin, 60);
  const okDay = await store.hit(`${ip}:send:d${dayOf(now)}`, RATE.sendPerDay, 86_400);
  if (!okMin || !okDay) return out('rate_limited', SEND_TEXT.rateLimited);
  const code = normalizeCode(rawCode);
  if (!code) return out('not_found', SEND_TEXT.notFound);
  const n = Object.keys(entries).length;
  if (!n) return out('empty', SEND_TEXT.empty);
  const r = await store.putConditions(code, encodeLink(entries, undefined, extra));
  if (r === 'no-session') return out('not_found', SEND_TEXT.notFound);
  if (r === 'locked') return out('used', SEND_TEXT.used);
  return out('ok', SEND_TEXT.ok(n, dropped.length, Object.values(entries).filter((e) => e.s === 'llm').length), n);
}

// ── HTTP(/api/connect, /api/connect/status, /api/connect/take) ──────────────────

export type ConnectRoute = 'status' | 'issue' | 'take';
export interface ConnectDeps {
  store: ConnectStore | null;
  /** ALLOWED_ORIGINS(앱 origin). 없으면 운영 주소 하나와 localhost */
  allowedOrigins?: readonly string[] | null;
  publicOrigin?: string | null;
  /** P42f VERCEL_URL(지금 배포)·VERCEL_PROJECT_PRODUCTION_URL(운영 도메인). 허용 목록이 없을 때 둘 다 앱 origin으로 받는다 */
  vercelUrl?: string | null;
  productionUrl?: string | null;
  now?: () => number;
  /** 로그 한 줄(경로·상태·시간만 — 코드·비밀값·조건 값 없음) */
  log?: (e: { route: ConnectRoute; status: number; ms: number }) => void;
}

export const TakeBodySchema = z.strictObject({
  code: z.string().regex(/^\d{6}$/),
  secret: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
});

/** 요청 IP(Vercel은 x-forwarded-for를 다시 써서 꾸밀 수 없게 한다 — 첫 값. 없으면 x-real-ip) */
export function clientIp(req: Request): string {
  const real = req.headers.get('x-real-ip')?.trim();
  const fwd = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return fwd || real || 'unknown';
}

const isLocalOrigin = (o: string) => /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
/** 앱 origin만 허용(MCP 주소와 달리 이 주소는 앱만 부른다) */
export function allowedAppOrigin(
  origin: string | null,
  deps: Pick<ConnectDeps, 'allowedOrigins' | 'publicOrigin' | 'vercelUrl' | 'productionUrl'>,
): boolean {
  if (!origin) return true; // 같은 출처 요청(Origin 머리 없음)
  // P42f: 운영 주소 = getPublicOrigin('link'), 이 배포 주소(VERCEL_URL)도 같은 앱이라 받는다
  const prod = getPublicOrigin('link', { PUBLIC_SITE_URL: deps.publicOrigin, VERCEL_URL: deps.vercelUrl, VERCEL_PROJECT_PRODUCTION_URL: deps.productionUrl });
  const here = normalizeOrigin(deps.vercelUrl);
  const list =
    deps.allowedOrigins && deps.allowedOrigins.length ? deps.allowedOrigins.map((x) => x.trim().replace(/\/+$/, '')) : here ? [prod, here] : [prod];
  return list.includes(origin) || ((!deps.allowedOrigins || !deps.allowedOrigins.length) && isLocalOrigin(origin));
}

const json = (status: number, body: unknown, origin: string | null) => {
  const h: Record<string, string> = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Origin' };
  if (origin) {
    h['Access-Control-Allow-Origin'] = origin;
    h['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
    h['Access-Control-Allow-Headers'] = 'Content-Type';
    h['Access-Control-Max-Age'] = '600';
  }
  return new Response(body === null ? null : JSON.stringify(body), { status, headers: h });
};

async function readBody(req: Request): Promise<{ ok: true; value: unknown } | { ok: false; status: number }> {
  if (Number(req.headers.get('content-length') ?? '0') > CONNECT_MAX_BODY) return { ok: false, status: 413 };
  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > CONNECT_MAX_BODY) return { ok: false, status: 413 };
  if (!raw.trim()) return { ok: true, value: {} };
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch {
    return { ok: false, status: 400 };
  }
}

/** 연결 코드 요청 하나(웹 표준 Request → Response) */
export async function handleConnectRequest(req: Request, route: ConnectRoute, deps: ConnectDeps): Promise<Response> {
  const t0 = Date.now();
  const now = (deps.now ?? Date.now)();
  const origin = req.headers.get('origin');
  const done = (status: number, body: unknown) => {
    deps.log?.({ route, status, ms: Date.now() - t0 });
    return json(status, body, origin && allowedAppOrigin(origin, deps) ? origin : null);
  };
  if (!allowedAppOrigin(origin, deps)) return done(403, { error: '이 주소에서는 부를 수 없어요' });
  if (req.method === 'OPTIONS') return done(204, null);
  if (route === 'status') {
    if (req.method !== 'GET') return done(405, { error: 'GET만 받아요' });
    return done(200, { enabled: !!deps.store });
  }
  if (req.method !== 'POST') return done(405, { error: 'POST만 받아요' });
  const body = await readBody(req);
  if (!body.ok) return done(body.status, { error: body.status === 413 ? '요청이 너무 커요(8KB 이하)' : '요청을 읽지 못했어요' });
  if (!deps.store) return done(404, { error: '연결 코드 기능이 꺼져 있어요', enabled: false });
  try {
    if (route === 'issue') {
      if (Object.keys((body.value as object) ?? {}).length) return done(400, { error: '본문 없이 보내 주세요' });
      const r = await issueCode(deps.store, clientIp(req), now);
      if (!r.ok) return done(r.reason === 'rate_limited' ? 429 : 503, { error: '잠시 뒤 다시 해 주세요' });
      return done(200, r.out);
    }
    const p = TakeBodySchema.safeParse(body.value);
    if (!p.success) return done(400, { error: '코드 형식이 맞지 않아요' });
    return done(200, await takeCode(deps.store, p.data.code, p.data.secret));
  } catch {
    return done(503, { error: '잠시 뒤 다시 해 주세요' });
  }
}
