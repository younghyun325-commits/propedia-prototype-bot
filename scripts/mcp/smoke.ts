/**
 * P41 D-3 npm run mcp:smoke — 원격 MCP를 포트 없이 띄워(handleMcpRequest를 SDK 클라이언트의 fetch에 바로 이음) 한 바퀴 확인한다.
 * 도구 목록 → get_condition_form → build_condition_link(시나리오 1 값) → 받은 링크를 앱 읽기(conditionLink)로 다시 읽어 같은 값인지
 * → count_matching이 앱 숫자(store에 링크 적용 뒤 countMatchingComplexes, scripts/mcp/appCount)와 같은지(구 전체·역삼동) → get_complex 한 곳.
 * 자료는 public/data(배포본과 같은 파일)를 디스크에서 읽는다. verify에는 넣지 않는다(단위 테스트 p41-mcp-tools가 verify에 있음).
 */
import { PRESETS } from '../../src/dev/presets';
import { profileFromSections } from '../../src/engine/conditions/profile';
import { profileToFormValue, profileToLinkEntries, readConditionLink } from '../../src/domain/conditionLink';
import { MCP_TOOL_NAMES } from '../../src/mcp/tools';
import { V10_TOOL_NAMES } from '../../src/mcp/tools10';
import type { LinkCountData } from '../../src/domain/linkCount';
import { appCountForEntries, readLocalData } from './appCount';
import fs from 'node:fs';
import path from 'node:path';
import { MemoryConnectStore, connectStoreFromEnv } from '../../api/_lib/connectStore';
// @ts-expect-error — .mjs
import { parseEnv } from '../env-check.mjs';
import { issueCode, takeCode } from '../../src/mcp/connect';
import { inProcessClient, structured } from './inProcess';

const TODAY = '2026-11-20';
const YEOKSAM = '1168010100';
const EUNMA = 'kapt:A13583507';

interface Row {
  step: string;
  ok: boolean;
  detail: string;
}

async function main() {
  const root = process.cwd();
  const data: LinkCountData = await readLocalData(root, TODAY);
  const logs: string[] = [];
  // P42: 연결 코드는 메모리 저장소로(포트·바깥 저장소 없음).
  // DS11 T2(D580): UPSTASH_REDIS_REST_URL·_TOKEN이 (환경 변수 또는 .env.local에) 있으면 그 저장소로 — 켠 뒤 확인용(값은 출력하지 않음, 쓴 키는 10분 뒤 사라짐)
  const envFile = path.join(root, '.env.local');
  const fileEnv = fs.existsSync(envFile) ? (parseEnv(fs.readFileSync(envFile, 'utf8')) as Record<string, string>) : {};
  const upstash = connectStoreFromEnv({ ...fileEnv, ...process.env });
  const store = upstash ?? new MemoryConnectStore();
  console.log(`연결 코드 저장소: ${upstash ? 'Upstash' : '메모리(Upstash 환경 변수 없음)'}`);
  const client = await inProcessClient({ loadData: async () => data, log: (e) => logs.push(`${e.tool} ${e.ms}ms`), connectStore: store });
  const rows: Row[] = [];
  const push = (step: string, ok: boolean, detail: string) => rows.push({ step, ok, detail });

  const tools = await client.listTools();
  const names = tools.tools.map((t) => t.name).sort();
  push('도구 목록', JSON.stringify(names) === JSON.stringify([...MCP_TOOL_NAMES, ...V10_TOOL_NAMES].sort()), names.join(', '));

  const form = structured<{ fields: unknown[]; guide: string[] }>(await client.callTool({ name: 'get_condition_form', arguments: {} }));
  // P42d: 안내 7줄 이하(추론 원칙)
  push('get_condition_form', form.fields.length > 0 && form.guide.length <= 7, `항목 ${form.fields.length}개 · 안내 ${form.guide.length}줄`);

  const s1 = PRESETS[0]!.build().sections;
  const entries = profileToLinkEntries(profileFromSections(s1, { now: `${TODAY}T00:00:00.000Z`, batchId: 'smoke' }));
  // P42d: basis("said" | "inferred") + 추론 항목에는 까닭 why
  const SMOKE_WHY = '대화에서 아이 학교 이야기를 해서 추론했어요';
  const fields = Object.fromEntries(
    Object.entries(entries).map(([k, e]) => [k, e.s === 'said' ? { value: profileToFormValue(k, e.value), basis: 'said' } : { value: profileToFormValue(k, e.value), basis: 'inferred', why: SMOKE_WHY }]),
  );
  const built = structured<{ link: string; filled: number; inferred: number; dropped: unknown[] }>(await client.callTool({ name: 'build_condition_link', arguments: { fields } }));
  push(
    'build_condition_link(시나리오 1)',
    built.filled === Object.keys(entries).length && built.dropped.length === 0,
    `채움 ${built.filled}개 · AI가 추론 ${built.inferred}개 · 링크 ${built.link.length}자`,
  );

  const back = readConditionLink(built.link);
  const same =
    back.ok &&
    Object.keys(entries).every((k) => JSON.stringify(back.link.entries[k]?.value) === JSON.stringify(entries[k]!.value)) &&
    Object.keys(back.link.entries).length === Object.keys(entries).length;
  push('링크 다시 읽기(앱 읽기 함수)', !!same, back.ok ? `v${back.link.version} · 항목 ${Object.keys(back.link.entries).length}개 · 값 같음 ${same ? '예' : '아니요'}` : `못 읽음(${back.reason})`);

  for (const dong of [null, YEOKSAM] as const) {
    const c = structured<{ counts: Record<string, number> }>(await client.callTool({ name: 'count_matching', arguments: dong ? { fields, dong, detail: true } : { fields, detail: true } }));
    // MCP는 said가 아닌 값을 'AI가 추론'으로 넣는다 — 앱 쪽도 같은 출처로 적용해 비교
    const appEntries = back.ok ? back.link.entries : entries;
    const app = appCountForEntries(appEntries, data, dong);
    const eq = JSON.stringify(c.counts) === JSON.stringify(app);
    const fmt = (x: Record<string, number>) => `초록 ${x.green} · 노랑 ${x.yellow} · 빨강 ${x.red} · 회색 ${x.gray}`;
    push(`count_matching = 앱(${dong ? '역삼동' : '강남구 전체'})`, eq, `MCP ${fmt(c.counts)} / 앱 ${fmt(app)}`);
  }

  const cx = structured<{ name?: string; dong?: string; builtYear?: number | null; households?: number | null }>(await client.callTool({ name: 'get_complex', arguments: { id: EUNMA } }));
  push('get_complex(은마)', !!cx.name, `${cx.name} · ${cx.dong} · 준공 ${cx.builtYear ?? '모름'} · 세대수 ${cx.households ?? '모름'}`);
  // P49 D-2 facts_for_ai: 같은 조건(돈 없음)으로 좋은 점·아쉬운 점·계획대로 되면, 가격 줄 없음, note
  type F = { good: { text: string }[]; short: { text: string }[]; rules: unknown[]; plan_outlook: { name: string }[]; note: string };
  const fx = structured<{ facts_for_ai?: F | null }>(await client.callTool({ name: 'get_complex', arguments: { id: EUNMA, fields, detail: true } })).facts_for_ai;
  const noPrice = !!fx && ![...fx.good, ...fx.short].some((l) => /내 돈|대출|보유 자산/.test(l.text));
  push(
    'get_complex facts_for_ai(은마)',
    !!fx && noPrice && fx.note === '가격은 사용자 앱에서만 판정돼요' && fx.plan_outlook.some((p) => p.name.includes('은마')),
    fx ? `좋은 점 ${fx.good.length} · 아쉬운 점 ${fx.short.length} · 규칙 ${fx.rules.length} · 계획 ${fx.plan_outlook.map((p) => p.name).join(',')} · 돈 줄 ${noPrice ? '없음' : '있음'}` : '칸 없음',
  );

  // P42 연결 코드 한 바퀴: 발급 → send_conditions(띄어쓴 코드) → 앱이 받아 감(take) = 링크 경로와 같은 값 → 두 번째 보내기는 '찾지 못했어요'
  const issued = await issueCode(store, '127.0.0.1', Date.now());
  if (!issued.ok) push('연결 코드 발급', false, issued.reason);
  else {
    const spaced = `${issued.out.code.slice(0, 3)} ${issued.out.code.slice(3)}`;
    const sent = structured<{ status: string; filled: number; message: string }>(await client.callTool({ name: 'send_conditions', arguments: { code: spaced, fields } }));
    push('send_conditions(연결 코드)', sent.status === 'ok' && sent.filled === Object.keys(entries).length, `${sent.status} · 채움 ${sent.filled}개`);
    const waitingBefore = await takeCode(store, issued.out.code, 'x'.repeat(43));
    const took = await takeCode(store, issued.out.code, issued.out.secret);
    const sameAsLink =
      took.status === 'ready' && back.ok && JSON.stringify(took.fields) === JSON.stringify(back.link.entries);
    const whyBack = Object.values(took.fields ?? {}).filter((e) => e.why === SMOKE_WHY).length;
    push(
      '앱이 받아 감(take) = 링크 경로',
      waitingBefore.status === 'gone' && sameAsLink && whyBack === built.inferred,
      `비밀값 틀림 → ${waitingBefore.status} · 맞음 → ${took.status} · 링크와 같은 값 ${sameAsLink ? '예' : '아니요'} · why ${whyBack}개`,
    );
    const again = structured<{ status: string }>(await client.callTool({ name: 'send_conditions', arguments: { code: issued.out.code, fields } }));
    push('받아 간 뒤 다시 보내기', again.status === 'not_found', again.status);
  }
  await client.close();

  console.log('| 단계 | 결과 | 내용 |\n|---|---|---|');
  for (const r of rows) console.log(`| ${r.step} | ${r.ok ? '통과' : '실패'} | ${r.detail} |`);
  console.log(`\n로그(도구 이름·시간만): ${logs.join(' · ')}`);
  if (rows.some((r) => !r.ok)) process.exit(1);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : String(e));
  process.exit(1);
});
