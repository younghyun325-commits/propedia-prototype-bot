/**
 * P42 A-3 배포 뒤 확인: npm run mcp:check-remote -- <주소>   (예: https://propedia-prototype.vercel.app)
 * 영현님이 push·배포한 뒤 한 줄로 돌린다. 네트워크를 쓰므로 verify에는 넣지 않는다.
 *
 * 순서: initialize → tools/list(도구 목록 = 이 저장소의 MCP_TOOL_NAMES) → send_conditions(있으면, 없는 코드로 한 번 — 꺼져 있으면 "아직 켜지지 않았어요",
 *       켜져 있으면 "코드를 찾지 못했어요") → get_condition_form → build_condition_link(시나리오 1) → count_matching(강남구 전체, 로컬 계산과 비교)
 *       → get_complex(은마) → GET /api/connect/status.
 * 단계마다 통과/실패와 쉬운 말 까닭을 표로 찍는다. 조건 값·코드·키를 출력하지 않는다(결과 숫자·도구 이름만).
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { PRESETS } from '../../src/dev/presets';
import { profileFromSections } from '../../src/engine/conditions/profile';
import { profileToFormValue, profileToLinkEntries, readConditionLink } from '../../src/domain/conditionLink';
import { MCP_TOOL_NAMES, countMatching, type FieldsInput } from '../../src/mcp/tools';
import { DATA_FAIL_TEXT, todaySeoul } from '../../src/mcp/data';
import { readLocalData } from './appCount';
import { structured } from './inProcess';

const EUNMA = 'kapt:A13583507';

export interface CheckRow {
  step: string;
  ok: boolean;
  detail: string;
  /** 실패했을 때 쉬운 말 까닭·볼 곳 */
  hint?: string;
}

/** 오류 → 쉬운 말 까닭 */
export function hintFor(step: string, err: string): string {
  if (/404/.test(err)) return '/api/mcp(또는 /api/connect)가 없어요 → 배포에 api/ 함수가 올라갔는지 확인';
  if (/50\d|Internal|FUNCTION_INVOCATION_FAILED/i.test(err))
    return '함수가 실행 중 멈췄어요 → Vercel 함수 로그에서 "Cannot find package"(zod·@modelcontextprotocol/sdk)가 보이면 A-1(dependencies) 확인';
  if (/401|403|Authentication|Protection/i.test(err)) return '배포 보호(로그인)가 켜져 있어요 → 공개 주소로 다시 시도하거나 보호 설정 확인';
  if (err.includes(DATA_FAIL_TEXT) || /data/.test(step)) return '/data/ 받기 실패 → PUBLIC_ORIGIN 환경 변수가 이 배포 주소인지 확인';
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
  for (const r of rows) lines.push(`| ${r.step} | ${r.ok ? '통과' : '실패'} | ${r.detail.replace(/\|/g, '/')} | ${r.ok ? '' : (r.hint ?? '')} |`);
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
    push('initialize', true, `${client.getServerVersion()?.name ?? '?'} ${client.getServerVersion()?.version ?? ''}`.trim());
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
    const want = [...MCP_TOOL_NAMES].sort();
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
    push('build_condition_link(시나리오 1)', back.ok && b.filled === Object.keys(fields).length, `채움 ${b.filled}개 · 버림 ${b.dropped.length}개 · 링크 앞부분 ${new URL(b.link).origin}`);
  } catch (e) {
    push('build_condition_link(시나리오 1)', false, errText(e).slice(0, 160), errText(e));
  }
  try {
    const c = structured<{ counts: Record<string, number>; message?: string }>(await call('count_matching', { fields }));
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
    const x = structured<{ name?: string; dong?: string; builtYear?: number | null }>(await call('get_complex', { id: EUNMA }));
    push('get_complex(은마)', !!x.name, `${x.name ?? '없음'} · ${x.dong ?? ''} · 준공 ${x.builtYear ?? '모름'}`);
  } catch (e) {
    push('get_complex(은마) /data', false, errText(e).slice(0, 160), errText(e));
  }
  await client.close().catch(() => undefined);
  return rows.concat(await statusRow(origin, fetchFn));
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
      const bad = rows.filter((r) => !r.ok).length;
      console.log(`\n${bad ? `실패 ${bad}단계` : '모든 단계 통과'}`);
      if (bad) process.exit(1);
    })
    .catch((e) => {
      console.error(errText(e));
      process.exit(1);
    });
}
