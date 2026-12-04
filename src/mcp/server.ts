/**
 * P41 D-1 원격 MCP 서버(읽기 전용, Streamable HTTP, 상태 없음). 요청마다 서버·전송을 새로 만들고 세션을 저장하지 않는다.
 * api/mcp.ts(Vercel 함수)는 이 파일을 묶은 api/_lib/mcpBundle.js(npm run build:mcp)를 부른다. 테스트·mcp:smoke는 이 파일을 바로 부른다(포트 없음).
 *
 * - 저장하지 않는다: 요청 본문·조건 값·세션·연결 코드 없음. 로그는 도구 이름과 걸린 시간만(deps.log).
 * - 입력 상한 32KB(넘으면 413), 모든 입력은 zod로 검사(SDK inputSchema + tools.ts 형식).
 * - CORS: MCP 클라이언트가 부를 수 있게 모든 출처에 열되 쿠키·인증 정보는 받지 않는다(Access-Control-Allow-Credentials 없음).
 * - 링크 주소 앞부분(origin)은 요청의 host가 허용 목록(ALLOWED_ORIGINS, 없으면 운영 주소 하나와 localhost)에 있을 때만 그 host, 아니면 운영 주소
 *   (P42f: 운영 주소 = api/_lib/origin.ts getPublicOrigin('link') — PUBLIC_ORIGIN → VERCEL_PROJECT_PRODUCTION_URL → VERCEL_URL → 기본값).
 *   서버 정보 websiteUrl에는 Vercel이 준 운영 도메인(있을 때만)을 넣어 mcp:check-remote가 링크 앞부분과 대조한다.
 * - P42 A-2 자료가 필요한 도구(count_matching·get_complex)만 자료를 읽는다. P42e: 함수에 넣은 public/data 파일이 먼저,
 *   없을 때만 getPublicOrigin('data')(PUBLIC_ORIGIN → VERCEL_URL → VERCEL_PROJECT_PRODUCTION_URL → 기본값)에서 HTTP로 받는다.
 * - P42 C-3 send_conditions: 연결 코드 저장소(deps.connectStore, 없으면 "아직 켜지지 않았어요")에 조건 값·출처만 10분 넣는다(src/mcp/connect.ts).
 *   이 도구만 읽기 전용이 아니다. 로그는 여전히 도구 이름·시간만(코드·조건 값 없음).
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import type { LinkCountData } from '../domain/linkCount';
import {
  BjdInputSchema,
  ComplexIdInputSchema,
  ConnectCodeInputSchema,
  FieldsInputSchema,
  PurposeInputSchema,
  AnswersInputSchema,
  MCP_MAX_BODY,
  TOOL_TEXT,
  DetailInputSchema,
  buildConditionLink,
  countMatchingForTool,
  fieldsToEntries,
  getComplexForTool,
  getConditionForm,
  SectionsInputSchema,
  type McpToolName,
} from './tools';
import {
  AreaInputShape,
  CompareInputShape,
  ExplainInputShape,
  FutureInputShape,
  LinkInputShape,
  SearchInputShape,
  V10_TOOL_TEXT,
  affordabilityGuide,
  buildSiteLink,
  compareComplexes,
  explainRule,
  getAreaSummary,
  getFutureView,
  searchComplexes,
  type V10ToolName,
} from './tools10';
import { sanitizeOutput } from './sanitize';

/** 기록에 남는 도구 이름(옛 이름 + DS10 S10 새 이름) */
export type AnyToolName = McpToolName | V10ToolName;
import { DEFAULT_PUBLIC_ORIGIN, getPublicOrigin, getPublicOriginInfo, normalizeOrigin, type OriginSource } from '../../api/_lib/origin';
import { DATA_FAIL_TEXT, type DataDiagReport, type McpData } from './data';
import { clientIp, sendToCode } from './connect';
import { TOOL_TIMEOUT_TEXT, checkProtocolHeader, discoverRequestId, discoverResult, downgradeInitialize, originAllowed, unsupportedVersionBody, upgradeInitializeText, withToolTimeout } from './protocol';
import type { ConnectStore } from '../../api/_lib/connectStore';

export const MCP_SERVER_NAME = 'propedia-conditions';
export const MCP_SERVER_VERSION = '0.42.0';

/** P42g build:mcp가 묶을 때 넣는 묶음 버전(묶은 원본 해시 앞 12자리). 묶지 않고 돌면(테스트·개발 서버) 'dev' */
declare const __MCP_BUNDLE_VERSION__: string | undefined;
export const MCP_BUNDLE_VERSION: string = typeof __MCP_BUNDLE_VERSION__ === 'string' ? __MCP_BUNDLE_VERSION__ : 'dev';

/** P42g 진단(비밀 아님): 링크 기준 주소·어디서 왔는지·묶음 버전. get_condition_form 결과 `_meta.propedia`에 실린다 */
export interface ServerDiag {
  origin: string;
  originSource: OriginSource | 'request_host';
  bundleVersion: string;
}

/** send_conditions가 쓰는 것(저장소가 없으면 기능 꺼짐) */
export interface McpConnectCtx {
  store: ConnectStore | null;
  ip: string;
  now: () => number;
}

export interface McpDeps {
  /** 배포 자료(한 번 읽고 메모리에 둔다 — 부르는 쪽이 같은 Promise를 돌려줌). origin은 HTTP로 받을 때 쓰는 주소(dataOriginOf) */
  loadData: (origin: string) => Promise<LinkCountData>;
  /** ALLOWED_ORIGINS(쉼표로 나눈 origin). 없으면 운영 주소 하나와 localhost */
  allowedOrigins?: readonly string[] | null;
  /** 운영 주소(없으면 DEFAULT_PUBLIC_ORIGIN) */
  publicOrigin?: string | null;
  /** P42e Vercel이 주는 이 배포의 주소(VERCEL_URL, https:// 없음). 자료를 HTTP로 받을 때 PUBLIC_ORIGIN 다음 */
  vercelUrl?: string | null;
  /** P42f Vercel이 주는 운영 도메인(VERCEL_PROJECT_PRODUCTION_URL, https:// 없음). 링크는 PUBLIC_ORIGIN 다음 */
  productionUrl?: string | null;
  /** P42e 진단(PROPEDIA_DIAG=1일 때만 있음): GET ?diag=1이 마지막 자료 읽기의 파일·방법·상태를 돌려준다 */
  dataDiag?: (() => DataDiagReport | null) | null;
  /** 로그 한 줄(도구 이름·성공·걸린 시간만 — DS10 S11 D541). 기본 console.log */
  log?: (entry: McpLogEntry) => void;
  /** P42 연결 코드 저장소(없거나 null이면 send_conditions = "아직 켜지지 않았어요") */
  connectStore?: ConnectStore | null;
  /** 시계(테스트용) */
  now?: () => number;
}

export const CORS_HEADERS: Readonly<Record<string, string>> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id, Mcp-Protocol-Version',
  'Access-Control-Max-Age': '600',
};

const isLocal = (u: URL) => u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1');

/** 요청 host → 링크 앞부분(허용 목록 밖이면 운영 주소) */
export function originFor(req: Request, allowed: readonly string[] | null | undefined, publicOrigin?: string | null): string {
  const prod = (publicOrigin || DEFAULT_PUBLIC_ORIGIN).replace(/\/+$/, '');
  let reqOrigin: URL;
  try {
    const host = req.headers.get('host');
    const u = new URL(req.url);
    reqOrigin = new URL(host ? `${u.protocol}//${host}` : u.origin);
    if (req.headers.get('x-forwarded-proto') === 'https') reqOrigin.protocol = 'https:';
  } catch {
    return prod;
  }
  const o = reqOrigin.origin;
  const list = allowed && allowed.length ? allowed.map((x) => x.trim().replace(/\/+$/, '')).filter(Boolean) : [prod];
  if (list.includes(o)) return o;
  if ((!allowed || !allowed.length) && isLocal(reqOrigin)) return o;
  return prod;
}

const jsonRpcError = (status: number, code: number, message: string) =>
  new Response(JSON.stringify({ jsonrpc: '2.0', error: { code, message }, id: null }), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS_HEADERS },
  });

const withCors = (res: Response): Response => {
  const h = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS_HEADERS)) h.set(k, v);
  h.set('Cache-Control', 'no-store');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
};

/** DS10 S10(D539) 모든 도구 응답은 내보내기 전에 금지어·지시문 같은 글을 거른다(sanitize.ts) */
const asText = (raw: unknown) => {
  const out = sanitizeOutput(raw).value;
  return { content: [{ type: 'text' as const, text: JSON.stringify(out) }], structuredContent: out as Record<string, unknown> };
};

const toolTimeout = () => ({ content: [{ type: 'text' as const, text: TOOL_TIMEOUT_TEXT }], structuredContent: { error: TOOL_TIMEOUT_TEXT } as Record<string, unknown>, isError: true });

const dataFail = () => ({ content: [{ type: 'text' as const, text: DATA_FAIL_TEXT }], structuredContent: { error: DATA_FAIL_TEXT }, isError: true });

/** DS10 S11(D541) 도구 기록 한 줄 — 도구 이름·성공(오류 결과·시간 초과면 false)·걸린 시간만(입력·결과 글·주소·IP 없음) */
export interface McpLogEntry {
  tool: AnyToolName;
  ok: boolean;
  ms: number;
}
/** 결과가 오류 결과(isError)인지 */
const isErrorResult = (r: unknown) => !!r && typeof r === 'object' && (r as { isError?: unknown }).isError === true;

/** 도구를 등록한 서버 하나(요청마다 새로). 자료가 필요한 도구(count_matching·get_complex)만 자료를 받는다(P42 A-2) */
export function createMcpServer(
  data: () => Promise<LinkCountData>,
  origin: string,
  log: (e: McpLogEntry) => void,
  connect: McpConnectCtx = { store: null, ip: 'unknown', now: () => Date.now() },
  websiteUrl: string | null = null,
  serverDiag: ServerDiag | null = null,
): McpServer {
  const server = new McpServer({ name: MCP_SERVER_NAME, version: MCP_SERVER_VERSION, ...(websiteUrl ? { websiteUrl } : {}) });
  // DS10 S3: 도구마다 8초 시간 제한(넘으면 오류 결과 — 기록은 도구 이름·시간만 그대로)
  const timed = async (tool: AnyToolName, run: () => unknown) => {
    const t0 = Date.now();
    let ok = false;
    try {
      const r = await withToolTimeout(async () => asText(await run()), toolTimeout);
      ok = !isErrorResult(r);
      return r;
    } finally {
      log({ tool, ok, ms: Date.now() - t0 });
    }
  };
  /** 자료가 필요한 도구: 못 받거나 모양이 틀리면 계산하지 않고 DATA_FAIL_TEXT */
  const withData = async (tool: AnyToolName, run: (d: LinkCountData) => unknown | Promise<unknown>) => {
    const t0 = Date.now();
    let ok = false;
    try {
      const r = await withToolTimeout(async () => {
        let d: LinkCountData;
        try {
          d = await data();
        } catch {
          return dataFail();
        }
        return asText(await run(d));
      }, toolTimeout);
      ok = !isErrorResult(r);
      return r;
    } finally {
      log({ tool, ok, ms: Date.now() - t0 });
    }
  };
  const ro = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
  server.registerTool('get_condition_form', { ...TOOL_TEXT.get_condition_form, annotations: ro }, async () => {
    const out = await timed('get_condition_form', () => getConditionForm());
    return serverDiag ? { ...out, _meta: { propedia: serverDiag } } : out;
  });
  server.registerTool(
    'build_condition_link',
    { ...TOOL_TEXT.build_condition_link, inputSchema: { fields: FieldsInputSchema, purpose: PurposeInputSchema.optional() }, annotations: ro },
    ({ fields, purpose }) => timed('build_condition_link', () => buildConditionLink(fields, origin, purpose)),
  );
  server.registerTool(
    'count_matching',
    { ...TOOL_TEXT.count_matching, inputSchema: { fields: FieldsInputSchema, dong: BjdInputSchema.optional(), detail: DetailInputSchema }, annotations: ro },
    // DS10 보충(D533): 기본은 요약(사이트와 같은 셈), detail이면 예전 셈까지
    ({ fields, dong, detail }) => withData('count_matching', (d) => countMatchingForTool(fields, dong ?? null, d, detail === true)),
  );
  server.registerTool(
    'get_complex',
    {
      ...TOOL_TEXT.get_complex,
      inputSchema: {
        id: ComplexIdInputSchema,
        fields: FieldsInputSchema.optional(),
        purpose: PurposeInputSchema.optional(),
        answers: AnswersInputSchema.optional(),
        sections: SectionsInputSchema.optional(),
        detail: DetailInputSchema,
      },
      annotations: ro,
    },
    // P60-2: assembleData가 계획 모형 목록(planModels)을 함께 싣는다(McpData) — 판정 자료 형식(LinkCountData)은 그대로
    // DS10 S4: 사이트와 같은 색·n/m·최근 실거래가(site_view) + 단지별 사실 파일(site_facts)
    // DS10 보충(D533): 기본은 요약(핵심 사실 10줄 이내), detail이면 지금처럼 전부
    // DS10 S10(D539): 요약 사실마다 기준일·확인 전·출처 번호 + 사이트 링크, sections로 구역만 더
    ({ id, fields, purpose, answers, sections, detail }) =>
      withData('get_complex', (d) => getComplexForTool(id, d as McpData, fields ?? {}, purpose, answers, detail === true, origin, sections ?? [])),
  );
  // ── DS10 S10(D539) 새 도구(모두 읽기 전용) — 옛 이름은 별칭으로 그대로 위·아래에 남김 ──
  const v10 = (name: V10ToolName) => ({ ...V10_TOOL_TEXT[name], annotations: ro });
  server.registerTool('search_complexes', { ...v10('search_complexes'), inputSchema: SearchInputShape }, (a) => withData('search_complexes', (d) => searchComplexes(a, d as McpData, origin)));
  server.registerTool('compare_complexes', { ...v10('compare_complexes'), inputSchema: CompareInputShape }, (a) => withData('compare_complexes', (d) => compareComplexes(a, d as McpData, origin)));
  server.registerTool('get_area_summary', { ...v10('get_area_summary'), inputSchema: AreaInputShape }, (a) => withData('get_area_summary', (d) => getAreaSummary(a, d as McpData, origin)));
  server.registerTool('explain_rule', { ...v10('explain_rule'), inputSchema: ExplainInputShape }, (a) => withData('explain_rule', (d) => explainRule(a, d as McpData)));
  server.registerTool('get_future_view', { ...v10('get_future_view'), inputSchema: FutureInputShape }, (a) => withData('get_future_view', (d) => getFutureView(a, d as McpData, origin)));
  server.registerTool('affordability_guide', { ...v10('affordability_guide') }, () => withData('affordability_guide', (d) => affordabilityGuide(d as McpData)));
  server.registerTool('build_site_link', { ...v10('build_site_link'), inputSchema: LinkInputShape }, (a) => timed('build_site_link', () => buildSiteLink(a, origin)));
  // P42 C-3: 읽기 전용이 아니다(연결 코드 저장소에 10분). 자료는 받지 않는다(같은 검사 함수 fieldsToEntries — 동 이름 표만 씀)
  server.registerTool(
    'send_conditions',
    {
      ...TOOL_TEXT.send_conditions,
      inputSchema: { code: ConnectCodeInputSchema, fields: FieldsInputSchema },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    ({ code, fields }) =>
      timed('send_conditions', async () => {
        const { entries, dropped, stationM } = fieldsToEntries(fields);
        return sendToCode(connect.store, code, entries, dropped, connect.ip, connect.now(), { stationM });
      }),
  );
  return server;
}

/**
 * 배포 자료를 HTTP로 받을 때의 origin(함수에 넣은 파일이 없을 때만 씀, P42e): getPublicOrigin('data') —
 * PUBLIC_ORIGIN → VERCEL_URL(https:// 붙임) → VERCEL_PROJECT_PRODUCTION_URL → 기본값. 요청 host로 정하지 않는다(P42 A-2).
 */
export const dataOriginOf = (publicOrigin?: string | null, vercelUrl?: string | null, productionUrl?: string | null): string =>
  getPublicOrigin('data', { PUBLIC_SITE_URL: publicOrigin, VERCEL_URL: vercelUrl, VERCEL_PROJECT_PRODUCTION_URL: productionUrl });

/** P42f 링크 앞부분의 운영 주소: getPublicOrigin('link') — PUBLIC_ORIGIN → VERCEL_PROJECT_PRODUCTION_URL → VERCEL_URL → 기본값 */
export const linkOriginOf = (deps: Pick<McpDeps, 'publicOrigin' | 'vercelUrl' | 'productionUrl'>): string =>
  getPublicOrigin('link', { PUBLIC_SITE_URL: deps.publicOrigin, VERCEL_URL: deps.vercelUrl, VERCEL_PROJECT_PRODUCTION_URL: deps.productionUrl });

/**
 * P42e 진단 응답(GET /api/mcp?diag=1, PROPEDIA_DIAG=1일 때만): 자료를 한 번 읽어 보고 파일마다 방법·주소·상태·Content-Type·크기·HTML 여부·까닭.
 * 조건 값·요청 본문·키는 없다. 진단이 꺼져 있으면 이 경로는 없다(GET은 405 그대로).
 */
async function diagResponse(deps: McpDeps, diag: () => DataDiagReport | null): Promise<Response> {
  const origin = dataOriginOf(deps.publicOrigin, deps.vercelUrl, deps.productionUrl);
  try {
    await deps.loadData(origin);
  } catch {
    // 진단에 남는다
  }
  const rep = diag();
  return new Response(JSON.stringify({ diag: 'p42e', http_origin: origin, ok: rep?.ok ?? false, rows: rep?.rows ?? [] }), {
    status: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS_HEADERS },
  });
}

/** 원격 MCP 요청 하나 처리(웹 표준 Request → Response). 아무것도 저장하지 않는다 */
export async function handleMcpRequest(req: Request, deps: McpDeps): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...CORS_HEADERS } });
  if (req.method === 'GET' && deps.dataDiag) {
    const wantsDiag = URL.canParse(req.url) && new URL(req.url).searchParams.get('diag') === '1';
    if (wantsDiag) return diagResponse(deps, deps.dataDiag);
  }
  if (req.method !== 'POST') return jsonRpcError(405, -32000, '이 서버는 상태 없이 POST만 받아요');
  const declared = Number(req.headers.get('content-length') ?? '0');
  if (declared > MCP_MAX_BODY) return jsonRpcError(413, -32000, '요청이 너무 커요(32KB 이하)');
  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > MCP_MAX_BODY) return jsonRpcError(413, -32000, '요청이 너무 커요(32KB 이하)');
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return jsonRpcError(400, -32700, '요청을 읽지 못했어요(JSON 형식이 아니에요)');
  }
  const linkInfo = getPublicOriginInfo('link', { PUBLIC_SITE_URL: deps.publicOrigin, VERCEL_URL: deps.vercelUrl, VERCEL_PROJECT_PRODUCTION_URL: deps.productionUrl });
  // DS10 S3(D530): Origin 머리가 있으면 허용 목록만(브라우저 밖 AI 앱·명령줄은 머리가 없어 그대로) · 규격 머리 확인 · server/discover
  const siteOrigins = [linkInfo.origin, normalizeOrigin(deps.productionUrl) ?? ''].filter(Boolean);
  if (!originAllowed(req.headers.get('origin'), siteOrigins, deps.allowedOrigins)) return jsonRpcError(403, -32000, '허용되지 않은 출처예요');
  const ver = checkProtocolHeader(req.headers.get('mcp-protocol-version'));
  if (!ver.ok) {
    const id = (parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as { id?: unknown }).id : null) ?? null;
    return new Response(JSON.stringify(unsupportedVersionBody(ver.requested, id)), { status: 400, headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS_HEADERS } });
  }
  const disc = discoverRequestId(parsed);
  if (disc)
    return new Response(JSON.stringify({ jsonrpc: '2.0', id: disc.id, result: discoverResult(MCP_SERVER_NAME, MCP_SERVER_VERSION) }), {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS_HEADERS },
    });
  const init = downgradeInitialize(parsed);
  parsed = init.body;
  const origin = originFor(req, deps.allowedOrigins, linkInfo.origin);
  const serverDiag: ServerDiag = { origin, originSource: origin === linkInfo.origin ? linkInfo.source : 'request_host', bundleVersion: MCP_BUNDLE_VERSION };
  const log = deps.log ?? ((e) => console.log(`mcp tool=${e.tool} ok=${e.ok ? 1 : 0} ms=${e.ms}`));
  const dataOrigin = dataOriginOf(deps.publicOrigin, deps.vercelUrl, deps.productionUrl);
  const server = createMcpServer(
    () => deps.loadData(dataOrigin),
    origin,
    log,
    { store: deps.connectStore ?? null, ip: clientIp(req), now: deps.now ?? (() => Date.now()) },
    normalizeOrigin(deps.productionUrl),
    serverDiag,
  );
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true, maxRequestBodySize: MCP_MAX_BODY });
  try {
    await server.connect(transport);
    // 본문을 이미 읽었으므로 같은 내용의 새 Request를 넘긴다(쿠키 등 헤더는 쓰지 않음)
    const fwd = new Request(req.url, { method: 'POST', headers: { 'content-type': 'application/json', accept: req.headers.get('accept') ?? 'application/json, text/event-stream' }, body: init.wanted ? JSON.stringify(parsed) : raw });
    const res = await transport.handleRequest(fwd, { parsedBody: parsed });
    if (!init.wanted) return withCors(res);
    // 2026-07-28 initialize: SDK 답의 규격만 되돌린다
    const text = upgradeInitializeText(await res.text(), init.wanted);
    return withCors(new Response(text, { status: res.status, statusText: res.statusText, headers: res.headers }));
  } catch {
    return jsonRpcError(500, -32603, '처리하지 못했어요');
  } finally {
    void server.close().catch(() => undefined);
  }
}

/** ALLOWED_ORIGINS 글 → 목록 */
export const parseAllowedOrigins = (v: string | undefined | null): string[] =>
  (v ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
