/**
 * P42 A-3 배포 뒤 확인: npm run mcp:check-remote -- <주소>   (예: PUBLIC_SITE_URL에 넣은 사이트 주소 — A01 D269, H-63 전에는 배포 주소가 없음)
 * P42f: build_condition_link의 링크 앞부분이 확인한 주소 또는 서버가 알려 준 운영 도메인(serverInfo.websiteUrl)과 같아야 통과(linkOriginVerdict).
 * 영현님이 push·배포한 뒤 한 줄로 돌린다. 네트워크를 쓰므로 verify에는 넣지 않는다.
 *
 * 순서: initialize → tools/list(도구 목록 = 이 저장소의 MCP_TOOL_NAMES) → send_conditions(있으면, 없는 코드로 한 번 — 꺼져 있으면 "아직 켜지지 않았어요",
 *       켜져 있으면 "코드를 찾지 못했어요") → get_condition_form → build_condition_link(시나리오 1) → (P53) build_condition_link(목적 원정 투자자 — 링크에 purpose=)
 *       → count_matching(강남구 전체, 로컬 계산과 비교)
 *       → get_complex(은마) → (P55) count_matching(오피스텔 칩 하나 = 로컬, 빨강 아닌 단지 = 오피스텔 수) → (P54) get_complex(은마, 목적 원정 투자자 — purpose_view 첫 규칙 = 로컬)
 *       → GET /api/connect/status.
 * 단계마다 통과/실패와 쉬운 말 까닭을 표로 찍는다. 조건 값·코드·키를 출력하지 않는다(결과 숫자·도구 이름만).
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { PRESETS } from '../../src/dev/presets';
import { profileFromSections } from '../../src/engine/conditions/profile';
import { profileToFormValue, profileToLinkEntries, readConditionLink } from '../../src/domain/conditionLink';
import { MCP_TOOL_NAMES, countMatching, getComplex, type FieldsInput } from '../../src/mcp/tools';
import { V10_TOOL_NAMES } from '../../src/mcp/tools10';
import { DATA_FAIL_TEXT, MCP_DATA_FILES, fetchJsonDiag, todaySeoul, type DataDiagRow } from '../../src/mcp/data';
import { DEFAULT_PUBLIC_ORIGIN } from '../../api/_lib/origin';
import { PURPOSE_PARAM } from '../../src/domain/purpose';
import { readLocalData } from './appCount';
import { structured } from './inProcess';
import fs from 'node:fs';
import { MCP_BUNDLE_OUT, bundleVersionOf, readBundleStamp } from './bundle';

const EUNMA = 'kapt:A13583507';

/**
 * P55 2-3 오피스텔 칩 하나('꼭')로 세기. 집 종류는 두 가지 다 넣어야 오피스텔도 판정 대상이 된다(기본값은 아파트만).
 * 예산 없음 → 오피스텔은 노랑(예산), 아파트는 오피스텔 칩 안 맞음 빨강 → 빨강 아닌 단지 = 오피스텔 수.
 */
export const OFFICETEL_ONLY_FIELDS: FieldsInput = {
  'listing.assetTypes': { value: ['apartment', 'officetel'], basis: 'said' },
  'pref.officetel_only': { value: { selected: true, level: 'must' }, basis: 'said' },
};
/** 비교용: 칩 없이 집 종류를 오피스텔만(판정 수 = 오피스텔 수). 칩의 빨강 아닌 수 = 이 결과의 빨강 아닌 수여야 한다(오피스텔 중 다른 까닭의 빨강은 양쪽 같음) */
export const OFFICETEL_TYPE_FIELDS: FieldsInput = { 'listing.assetTypes': { value: ['officetel'], basis: 'said' } };
export const notRedOf = (x: Record<string, number>): number => (x.green ?? 0) + (x.blue ?? 0) + (x.yellow ?? 0) + (x.gray ?? 0);

/**
 * P42f 링크 앞부분 판정: 링크 origin이 확인한 주소의 origin 또는 서버 운영 도메인(serverInfo.websiteUrl, 없으면 비교 안 함)과 같아야 통과.
 */
export function linkOriginVerdict(link: string, checkedOrigin: string, serverWebsite?: string | null): { ok: boolean; linkOrigin: string; hint?: string } {
  let linkOrigin: string;
  try {
    linkOrigin = new URL(link).origin;
  } catch {
    return { ok: false, linkOrigin: '(읽지 못함)', hint: '링크를 읽지 못했어요' };
  }
  const originOf = (s: string | null | undefined) => {
    try {
      return s ? new URL(s).origin : null;
    } catch {
      return null;
    }
  };
  const ok = linkOrigin === originOf(checkedOrigin) || (!!originOf(serverWebsite) && linkOrigin === originOf(serverWebsite));
  return ok
    ? { ok, linkOrigin }
    : { ok, linkOrigin, hint: `링크가 다른 사이트(${linkOrigin})를 가리켜요. Vercel 환경 변수 PUBLIC_SITE_URL을 확인하거나 비워 두세요. initialize 줄에 '번들이 옛 코드'가 있으면 배포가 이 저장소 최신 커밋이 아니에요(Vercel이 연결한 저장소·브랜치 확인).` };
}

/** P42g get_condition_form 결과 `_meta.propedia`(서버 진단) */
export interface RemoteServerDiag {
  origin?: string;
  originSource?: string;
  bundleVersion?: string;
}

/** 이 저장소 묶음(api/_lib/mcpBundle.js)의 버전(원본 해시 + DS10 S4 자료 해시 → 앞 12자리, 묶음과 같은 계산). 못 읽으면 null */
export function localBundleVersion(root: string): string | null {
  try {
    const stamp = readBundleStamp(fs.readFileSync(path.join(root, MCP_BUNDLE_OUT), 'utf8'));
    return stamp ? bundleVersionOf(stamp.hash, stamp.dataHash) : null;
  } catch {
    return null;
  }
}

/** P42g initialize 줄 내용: 이름·버전 + origin·originSource·bundleVersion, 묶음이 이 저장소와 다르면 경고 */
export function initDetail(head: string, diag: RemoteServerDiag | null, localVersion: string | null): string {
  if (!diag || !diag.bundleVersion) return `${head} · 진단 정보 없음 ⚠ 번들이 옛 코드(P42g 전 — 배포가 이 저장소 최신 커밋이 아니에요)`;
  const stale = localVersion && diag.bundleVersion !== localVersion ? ` ⚠ 번들이 옛 코드(배포 ${diag.bundleVersion} / 이 저장소 ${localVersion})` : '';
  return `${head} · origin ${diag.origin ?? '?'} · originSource ${diag.originSource ?? '?'} · bundleVersion ${diag.bundleVersion}${stale}`;
}

export interface CheckRow {
  step: string;
  ok: boolean;
  detail: string;
  /** 실패했을 때 쉬운 말 까닭·볼 곳 */
  hint?: string;
  /** P42e 진단 줄(통과·실패를 세지 않음) */
  info?: boolean;
}

/** P42e 원인 (가)~(라) */
export type DataCause = '가' | '나' | '다' | '라';
export const DATA_CAUSE_TEXT: Record<DataCause, string> = {
  가: '(가) 자료를 받는 주소가 이 배포가 아니에요(다른 배포·예전 코드) → 404',
  나: '(나) 배포 보호(로그인) 때문에 401/403 또는 로그인 HTML',
  다: '(다) 배포에 그 파일이 없어요 → 404',
  라: '(라) 받았지만 모양 검사 실패(배포 자료와 묶음 코드 버전 차이)',
};

/**
 * 진단 줄들로 원인 가리기. deployOrigin = 확인하는 배포 주소, httpOrigin = 서버가 HTTP로 받은 주소(서버 진단이 없으면 null).
 * defaultRows = 확인기가 직접 운영 기본 주소에서 받아 본 결과(서버 진단이 없을 때만).
 */
export function classifyDataCause(rows: readonly DataDiagRow[], deployOrigin: string, httpOrigin: string | null, defaultRows: readonly DataDiagRow[] = []): DataCause | null {
  if (rows.some((r) => r.reason === 'shape')) return '라';
  if (rows.some((r) => r.reason === 'protected' || r.reason === 'html')) return '나';
  const notFound = rows.some((r) => r.reason === 'not_found');
  if (httpOrigin !== null) {
    if (notFound) return httpOrigin.replace(/\/+$/, '') === deployOrigin.replace(/\/+$/, '') ? '다' : '가';
    return null;
  }
  // 서버 진단 없음: rows = 확인기가 이 배포에서 받아 본 결과
  if (notFound) return '다';
  if (rows.length && rows.every((r) => r.reason === 'ok') && defaultRows.some((r) => r.reason !== 'ok')) return '가';
  return null;
}

const diagLine = (r: DataDiagRow) =>
  `${r.via === 'file' ? '파일' : 'HTTP'} ${r.target} · 상태 ${r.status ?? '-'} · ${r.contentType ?? '-'} · ${r.bytes ?? '-'}B · HTML ${r.html ? '예' : '아니요'} · ${r.reason}`;

/** 확인기가 직접 /data/ 파일을 받아 본다(서버 진단이 꺼져 있을 때) */
async function probeFiles(origin: string, fetchFn: typeof fetch): Promise<DataDiagRow[]> {
  const rels = Object.values(MCP_DATA_FILES) as string[];
  return Promise.all(
    rels.map(async (rel) => {
      const r = await fetchJsonDiag(`${origin}/data/${rel}`, fetchFn, { retries: 0, timeoutMs: 15_000 });
      return { file: rel, ...r.diag };
    }),
  );
}

/**
 * P42e 자료가 필요한 도구가 실패했을 때 진단 줄: ① 서버 진단(GET /api/mcp?diag=1 — PROPEDIA_DIAG=1일 때만 있음) ② 없으면 확인기가 이 배포와
 * 운영 기본 주소의 /data/ 16개를 직접 받아 본다. 마지막 줄에 원인 (가)~(라).
 */
export async function dataDiagRows(origin: string, fetchFn: typeof fetch): Promise<CheckRow[]> {
  const out: CheckRow[] = [];
  const info = (step: string, detail: string) => out.push({ step, ok: true, info: true, detail });
  let server: { http_origin: string; ok: boolean; rows: DataDiagRow[] } | null = null;
  try {
    const r = await fetchFn(`${origin}/api/mcp?diag=1`, { headers: { accept: 'application/json' } });
    const body = (await r.json().catch(() => null)) as { diag?: string; http_origin?: string; ok?: boolean; rows?: DataDiagRow[] } | null;
    if (r.ok && body?.diag === 'p42e' && Array.isArray(body.rows) && typeof body.http_origin === 'string') server = { http_origin: body.http_origin, ok: !!body.ok, rows: body.rows };
  } catch {
    server = null;
  }
  let cause: DataCause | null;
  if (server) {
    info('자료 진단(서버)', `HTTP로 받을 때 주소 ${server.http_origin} · 읽기 ${server.ok ? '성공' : '실패'} · 파일 ${server.rows.length}개`);
    for (const r of server.rows) info(`자료 진단 ${r.file}`, diagLine(r));
    cause = classifyDataCause(server.rows, origin, server.http_origin);
  } else {
    info('자료 진단', '서버 진단이 꺼져 있어(PROPEDIA_DIAG=1 아님) 이 확인기가 직접 /data/ 파일을 받아 봤어요');
    const mine = await probeFiles(origin, fetchFn);
    for (const r of mine) info(`자료 진단(이 배포) ${r.file}`, diagLine(r));
    const def = DEFAULT_PUBLIC_ORIGIN.replace(/\/+$/, '');
    let defRows: DataDiagRow[] = [];
    // A01 D269: 기본값이 로컬 개발 주소면(사이트 주소 설정 없음) 원격 확인에서 따로 받아 보지 않는다
    if (def !== origin && /^https:\/\//i.test(def)) {
      defRows = await probeFiles(def, fetchFn);
      for (const r of defRows) info(`자료 진단(운영 기본 주소) ${r.file}`, diagLine(r));
    }
    cause = classifyDataCause(mine, origin, null, defRows);
  }
  info('자료 진단 원인', cause ? DATA_CAUSE_TEXT[cause] : '가리지 못했어요(진단 줄을 그대로 보고해 주세요)');
  return out;
}

/** 오류 → 쉬운 말 까닭 */
export function hintFor(step: string, err: string): string {
  if (/404/.test(err)) return '/api/mcp(또는 /api/connect)가 없어요 → 배포에 api/ 함수가 올라갔는지 확인';
  if (/50\d|Internal|FUNCTION_INVOCATION_FAILED/i.test(err))
    return '함수가 실행 중 멈췄어요 → Vercel 함수 로그에서 "Cannot find package"(zod·@modelcontextprotocol/sdk)가 보이면 A-1(dependencies) 확인';
  if (/401|403|Authentication|Protection/i.test(err)) return '배포 보호(로그인)가 켜져 있어요 → 공개 주소로 다시 시도하거나 보호 설정 확인';
  if (err.includes(DATA_FAIL_TEXT) || /data/.test(step)) return '/data/ 받기 실패 → 아래 "자료 진단" 줄과 원인 (가)~(라) 확인';
  if (/fetch failed|ENOTFOUND|ECONNREFUSED/i.test(err)) return '주소에 닿지 못했어요 → 주소 철자·배포 완료 여부 확인';
  return '오류 글을 그대로 보고해 주세요';
}

export function fieldsOfScenario1(today: string): FieldsInput {
  const s1 = PRESETS[0]!.build().sections;
  const entries = profileToLinkEntries(profileFromSections(s1, { now: `${today}T00:00:00.000Z`, batchId: 'check-remote' }));
  return Object.fromEntries(Object.entries(entries).map(([k, e]) => [k, { value: profileToFormValue(k, e.value), said: e.s === 'said' }]));
}

export function formatTable(rows: readonly CheckRow[]): string {
  const lines = ['| 단계 | 결과 | 내용 | 까닭(실패일 때) |', '|---|---|---|---|'];
  for (const r of rows) lines.push(`| ${r.step} | ${r.info ? '진단' : r.ok ? '통과' : '실패'} | ${r.detail.replace(/\|/g, '/')} | ${r.ok ? '' : (r.hint ?? '')} |`);
  return lines.join('\n');
}

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** 원격(또는 로컬) 주소 하나를 차례로 확인 */
export async function checkRemote(base: string, opts: { root?: string; fetchFn?: typeof fetch } = {}): Promise<CheckRow[]> {
  const root = opts.root ?? process.cwd();
  const fetchFn = opts.fetchFn ?? fetch;
  const origin = base.replace(/\/+$/, '');
  const rows: CheckRow[] = [];
  const push = (step: string, ok: boolean, detail: string, err = '') => rows.push({ step, ok, detail, hint: ok ? undefined : hintFor(step, err || detail) });
  const today = todaySeoul();
  const client = new Client({ name: 'propedia-check-remote', version: '0.42.0' });
  const transport = new StreamableHTTPClientTransport(new URL(`${origin}/api/mcp`), { fetch: fetchFn });
  try {
    await client.connect(transport);
    const head = `${client.getServerVersion()?.name ?? '?'} ${client.getServerVersion()?.version ?? ''}`.trim();
    let diag: RemoteServerDiag | null = null;
    try {
      const f = (await client.callTool({ name: 'get_condition_form', arguments: {} })) as { _meta?: { propedia?: RemoteServerDiag } };
      diag = f._meta?.propedia ?? null;
    } catch {
      // 아래 get_condition_form 단계가 실패로 적는다
    }
    push('initialize', true, initDetail(head, diag, localBundleVersion(root)));
  } catch (e) {
    push('initialize', false, errText(e).slice(0, 160), errText(e));
    return rows.concat(await statusRow(origin, fetchFn));
  }
  const call = async (name: string, args: Record<string, unknown>) => {
    const r = (await client.callTool({ name, arguments: args })) as { isError?: boolean; content?: { type: string; text?: string }[] };
    if (r.isError) throw new Error(r.content?.find((c) => c.type === 'text')?.text ?? '도구 오류');
    return r;
  };
  try {
    const names = (await client.listTools()).tools.map((t) => t.name).sort();
    // DS10 S10(D539) 옛 이름(별칭) + 새 도구 7개
    const want = [...MCP_TOOL_NAMES, ...V10_TOOL_NAMES].sort();
    push('tools/list', JSON.stringify(names) === JSON.stringify(want), `도구 ${names.length}개: ${names.join(', ')}${JSON.stringify(names) === JSON.stringify(want) ? '' : ` (이 저장소: ${want.join(', ')})`}`);
    if (names.includes('send_conditions')) {
      try {
        const s = structured<{ status: string; message: string }>(await call('send_conditions', { code: '000000', fields: {} }));
        const ok = s.status === 'disabled' || s.status === 'not_found' || s.status === 'empty';
        push('send_conditions(없는 코드)', ok, `${s.status === 'disabled' ? '연결 코드 꺼짐' : '연결 코드 켜짐'} · ${s.message}`);
      } catch (e) {
        push('send_conditions(없는 코드)', false, errText(e).slice(0, 160), errText(e));
      }
    }
  } catch (e) {
    push('tools/list', false, errText(e).slice(0, 160), errText(e));
  }
  try {
    const f = structured<{ fields: unknown[]; guide: string[] }>(await call('get_condition_form', {}));
    push('get_condition_form', f.fields.length > 0, `항목 ${f.fields.length}개 · 안내 ${f.guide.length}줄`);
  } catch (e) {
    push('get_condition_form', false, errText(e).slice(0, 160), errText(e));
  }
  const fields = fieldsOfScenario1(today);
  try {
    const b = structured<{ link: string; filled: number; dropped: unknown[] }>(await call('build_condition_link', { fields }));
    const back = readConditionLink(b.link);
    const v = linkOriginVerdict(b.link, origin, client.getServerVersion()?.websiteUrl ?? null);
    const okRead = back.ok && b.filled === Object.keys(fields).length;
    rows.push({
      step: 'build_condition_link(시나리오 1)',
      ok: okRead && v.ok,
      detail: `채움 ${b.filled}개 · 버림 ${b.dropped.length}개 · 링크 앞부분 ${v.linkOrigin}`,
      hint: !v.ok ? v.hint : okRead ? undefined : hintFor('build_condition_link', '링크를 다시 읽지 못했어요'),
    });
  } catch (e) {
    push('build_condition_link(시나리오 1)', false, errText(e).slice(0, 160), errText(e));
  }
  // P53 4-2 목적: purpose 'remote_investor'로 부른 링크에 `purpose=remote_investor`가 들어 있어야 한다(옛 배포는 입력을 받지 않아 실패)
  try {
    const b = structured<{ link: string }>(await call('build_condition_link', { fields, purpose: 'remote_investor' }));
    const ok = b.link.includes(`${PURPOSE_PARAM}=remote_investor`) && readConditionLink(b.link).ok;
    rows.push({
      step: 'build_condition_link(목적 원정 투자자)',
      ok,
      detail: ok ? '링크에 purpose=remote_investor 있음' : '링크에 purpose=remote_investor 없음',
      hint: ok ? undefined : '배포가 옛 묶음이에요(P53 전) → 운영 bundleVersion이 바뀔 때까지 기다린 뒤 다시',
    });
  } catch (e) {
    push('build_condition_link(목적 원정 투자자)', false, errText(e).slice(0, 160), errText(e));
  }
  try {
    const c = structured<{ counts: Record<string, number>; message?: string }>(await call('count_matching', { fields, detail: true }));
    const local = countMatching(fields, null, await readLocalData(root, today)).counts;
    const same = JSON.stringify(c.counts) === JSON.stringify(local);
    const fmt = (x: Record<string, number>) => `초록 ${x.green} · 노랑 ${x.yellow} · 빨강 ${x.red} · 회색 ${x.gray}`;
    rows.push({
      step: 'count_matching(강남구 전체) = 로컬',
      ok: same,
      detail: `배포 ${fmt(c.counts)} / 로컬 ${fmt(local)}`,
      hint: same ? undefined : '숫자가 달라요 → 배포의 public/data와 이 저장소 public/data가 같은 커밋인지(자료 기준일) 확인',
    });
  } catch (e) {
    push('count_matching(강남구 전체) /data', false, errText(e).slice(0, 160), errText(e));
  }
  try {
    const x = structured<{ name?: string; dong?: string; builtYear?: number | null; facts_for_ai?: unknown }>(await call('get_complex', { id: EUNMA, detail: true }));
    // P49 D-2: facts_for_ai 칸이 있는지만 본다(단계 수는 그대로)
    push('get_complex(은마)', !!x.name && x.facts_for_ai !== undefined, `${x.name ?? '없음'} · ${x.dong ?? ''} · 준공 ${x.builtYear ?? '모름'} · facts_for_ai ${x.facts_for_ai !== undefined ? '있음' : '없음'}`);
  } catch (e) {
    push('get_complex(은마) /data', false, errText(e).slice(0, 160), errText(e));
  }
  // P55 2-3 count_matching(오피스텔 칩 하나) = 로컬, 빨강 아닌 단지 = 오피스텔 수
  try {
    const c = structured<{ counts: Record<string, number> }>(await call('count_matching', { fields: OFFICETEL_ONLY_FIELDS, detail: true }));
    const d = await readLocalData(root, today);
    const local = countMatching(OFFICETEL_ONLY_FIELDS, null, d).counts;
    const offi = d.files.officetel?.complexes.complexes.length ?? -1;
    const typeOnly = countMatching(OFFICETEL_TYPE_FIELDS, null, d);
    const ok = JSON.stringify(c.counts) === JSON.stringify(local) && notRedOf(c.counts) === notRedOf(typeOnly.counts) && typeOnly.total === offi;
    rows.push({
      step: 'count_matching(오피스텔 칩) = 로컬',
      ok,
      detail: `배포 빨강 아님 ${notRedOf(c.counts)} · 빨강 ${c.counts.red} / 로컬 빨강 아님 ${notRedOf(local)} · 빨강 ${local.red} / 오피스텔만 판정 ${typeOnly.total}곳(오피스텔 ${offi}곳)`,
      hint: ok ? undefined : '숫자가 달라요 → 배포 묶음이 P55 전 코드인지(bundleVersion), 자료가 같은 커밋인지 확인',
    });
  } catch (e) {
    push('count_matching(오피스텔 칩) /data', false, errText(e).slice(0, 160), errText(e));
  }
  // P54 5-1 은마를 원정 투자자로: purpose_view 첫 규칙 = 로컬에서 같은 호출로 계산한 첫 규칙(은마는 토지거래허가 자료 안 → reg_land_permit)
  try {
    const args = { id: EUNMA, purpose: 'remote_investor' as const, detail: true };
    type Pv = { facts_for_ai?: { purpose_view?: { ordered_rules?: { id: string }[] } } };
    const x = structured<Pv>(await call('get_complex', args));
    const local = getComplex(EUNMA, await readLocalData(root, today), {}, 'remote_investor') as Pv;
    const got = x.facts_for_ai?.purpose_view?.ordered_rules?.[0]?.id ?? '없음';
    const want = local.facts_for_ai?.purpose_view?.ordered_rules?.[0]?.id ?? '없음';
    const ok = got === want && got === 'reg_land_permit';
    rows.push({
      step: 'get_complex(은마, 목적 원정 투자자)',
      ok,
      detail: `배포 첫 규칙 ${got} / 로컬 ${want}`,
      hint: ok ? undefined : got === '없음' ? 'purpose_view가 없어요 → 배포 묶음이 P54 전 코드인지(bundleVersion) 확인' : '첫 규칙이 달라요 → 배포의 persona-rules.json·regulations.json이 이 저장소와 같은지 확인',
    });
  } catch (e) {
    push('get_complex(은마, 목적 원정 투자자) /data', false, errText(e).slice(0, 160), errText(e));
  }
  // P56 3-3 은마·원정 투자자·답 "집 1채" → 집 수에 따른 취득세 문장이 답에 맞춰 바뀜(variant_applied true)
  try {
    const args = { id: EUNMA, purpose: 'remote_investor' as const, answers: { ri_home_count: '1' }, detail: true };
    type Pv = { facts_for_ai?: { purpose_view?: { ordered_rules?: { id: string; variant_applied?: boolean }[] } } };
    const x = structured<Pv>(await call('get_complex', args));
    const rule = x.facts_for_ai?.purpose_view?.ordered_rules?.find((r) => r.id === 'tax_acquisition_count');
    const ok = rule?.variant_applied === true;
    rows.push({
      step: 'get_complex(은마, 원정 투자자, 답 집 1채)',
      ok,
      detail: `tax_acquisition_count variant_applied ${rule ? String(rule.variant_applied) : '규칙 없음'}`,
      hint: ok ? undefined : rule?.variant_applied === undefined ? 'variant_applied가 없어요 → 배포 묶음이 P56 전 코드인지(bundleVersion) 확인' : '답 문장이 안 붙었어요 → 배포의 persona-rules.json이 이 저장소와 같은지 확인',
    });
  } catch (e) {
    push('get_complex(은마, 원정 투자자, 답 집 1채) /data', false, errText(e).slice(0, 160), errText(e));
  }
  // P57 5-5 은마 media.nearby_renderings: 조감도 출처를 찾았으면 1개 이상, 못 찾았으면 빈 배열 — 로컬에서 같은 호출로 계산한 수와 같아야 함
  try {
    type Md = { facts_for_ai?: { media?: { nearby_renderings?: unknown[]; floorplans?: unknown[] } } };
    const x = structured<Md>(await call('get_complex', { id: EUNMA, detail: true }));
    const local = getComplex(EUNMA, await readLocalData(root, today)) as Md;
    const got = x.facts_for_ai?.media?.nearby_renderings;
    const want = local.facts_for_ai?.media?.nearby_renderings?.length ?? -1;
    const ok = Array.isArray(got) && got.length === want;
    rows.push({
      step: 'get_complex(은마) media',
      ok,
      detail: `nearby_renderings 배포 ${Array.isArray(got) ? got.length : '없음'} / 로컬 ${want} · floorplans ${x.facts_for_ai?.media?.floorplans?.length ?? '없음'}`,
      hint: ok ? undefined : !Array.isArray(got) ? 'media가 없어요 → 배포 묶음이 P57 전 코드인지(bundleVersion) 확인' : '수가 달라요 → 배포의 future-projects.json이 이 저장소와 같은지 확인',
    });
  } catch (e) {
    push('get_complex(은마) media /data', false, errText(e).slice(0, 160), errText(e));
  }
  // P58 3-6 은마 land_price: 유무·연도·출처·확인 상태가 로컬과 같고, 값(price_per_m2)은 없어야 함(D210)
  try {
    type Lp = { facts_for_ai?: { land_price?: { available?: boolean; years?: { from: number; to: number } | null; verified?: boolean } } };
    const x = structured<Lp>(await call('get_complex', { id: EUNMA, detail: true }));
    const local = getComplex(EUNMA, await readLocalData(root, today)) as Lp;
    const got = x.facts_for_ai?.land_price;
    const want = local.facts_for_ai?.land_price;
    const noNumbers = !JSON.stringify(got ?? {}).includes('price');
    const ok = !!got && JSON.stringify(got) === JSON.stringify(want) && noNumbers;
    rows.push({
      step: 'get_complex(은마) land_price',
      ok,
      detail: `배포 ${got ? `available ${got.available} · ${got.years ? `${got.years.from}~${got.years.to}` : '연도 없음'} · verified ${got.verified}` : '없음'} / 로컬 ${want ? `available ${want.available}` : '없음'} · 값 칸 ${noNumbers ? '없음' : '있음(실패)'}`,
      hint: ok ? undefined : !got ? 'land_price가 없어요 → 배포 묶음이 P58 전 코드인지(bundleVersion) 확인' : '로컬과 달라요 → 배포의 complex-land-price.json이 이 저장소와 같은지 확인',
    });
  } catch (e) {
    push('get_complex(은마) land_price /data', false, errText(e).slice(0, 160), errText(e));
  }
  await client.close().catch(() => undefined);
  const status = await statusRow(origin, fetchFn);
  const dataFailed = rows.some((r) => !r.ok && r.step.endsWith('/data'));
  return rows.concat(status, dataFailed ? await dataDiagRows(origin, fetchFn) : []);
}

async function statusRow(origin: string, fetchFn: typeof fetch): Promise<CheckRow[]> {
  try {
    const r = await fetchFn(`${origin}/api/connect/status`, { headers: { accept: 'application/json' } });
    const body = (await r.json().catch(() => null)) as { enabled?: unknown } | null;
    if (!r.ok || !body || typeof body.enabled !== 'boolean') {
      const e = `HTTP ${r.status}${body ? '' : ' (JSON 아님)'}`;
      return [{ step: '/api/connect/status', ok: false, detail: e, hint: hintFor('/api/connect/status', e) }];
    }
    return [{ step: '/api/connect/status', ok: true, detail: body.enabled ? '연결 코드 켜짐(저장소 연결됨)' : '연결 코드 꺼짐(UPSTASH 환경 변수 없음 — 앱에 탭이 보이지 않음)' }];
  } catch (e) {
    return [{ step: '/api/connect/status', ok: false, detail: errText(e).slice(0, 160), hint: hintFor('/api/connect/status', errText(e)) }];
  }
}

const invokedDirectly = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  const base = process.argv.slice(2).find((a) => /^https?:\/\//.test(a));
  if (!base) {
    console.error('사용법: npm run mcp:check-remote -- https://<배포 주소>');
    process.exit(2);
  }
  checkRemote(base)
    .then((rows) => {
      console.log(`mcp:check-remote ${base}\n`);
      console.log(formatTable(rows));
      const bad = rows.filter((r) => !r.ok && !r.info).length;
      console.log(`\n${bad ? `실패 ${bad}단계` : '모든 단계 통과'}`);
      if (bad) process.exit(1);
    })
    .catch((e) => {
      console.error(errText(e));
      process.exit(1);
    });
}
