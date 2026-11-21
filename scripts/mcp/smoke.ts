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
import type { LinkCountData } from '../../src/domain/linkCount';
import { appCountForEntries, readLocalData } from './appCount';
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
  const client = await inProcessClient({ loadData: async () => data, log: (e) => logs.push(`${e.tool} ${e.ms}ms`) });
  const rows: Row[] = [];
  const push = (step: string, ok: boolean, detail: string) => rows.push({ step, ok, detail });

  const tools = await client.listTools();
  const names = tools.tools.map((t) => t.name).sort();
  push('도구 목록', JSON.stringify(names) === JSON.stringify([...MCP_TOOL_NAMES].sort()), names.join(', '));

  const form = structured<{ fields: unknown[]; guide: string[] }>(await client.callTool({ name: 'get_condition_form', arguments: {} }));
  push('get_condition_form', form.fields.length > 0 && form.guide.length <= 5, `항목 ${form.fields.length}개 · 안내 ${form.guide.length}줄`);

  const s1 = PRESETS[0]!.build().sections;
  const entries = profileToLinkEntries(profileFromSections(s1, { now: `${TODAY}T00:00:00.000Z`, batchId: 'smoke' }));
  const fields = Object.fromEntries(Object.entries(entries).map(([k, e]) => [k, { value: profileToFormValue(k, e.value), said: e.s === 'said' }]));
  const built = structured<{ link: string; filled: number; dropped: unknown[] }>(await client.callTool({ name: 'build_condition_link', arguments: { fields } }));
  push('build_condition_link(시나리오 1)', built.filled === Object.keys(entries).length && built.dropped.length === 0, `채움 ${built.filled}개 · 링크 ${built.link.length}자`);

  const back = readConditionLink(built.link);
  const same =
    back.ok &&
    Object.keys(entries).every((k) => JSON.stringify(back.link.entries[k]?.value) === JSON.stringify(entries[k]!.value)) &&
    Object.keys(back.link.entries).length === Object.keys(entries).length;
  push('링크 다시 읽기(앱 읽기 함수)', !!same, back.ok ? `v${back.link.version} · 항목 ${Object.keys(back.link.entries).length}개 · 값 같음 ${same ? '예' : '아니요'}` : `못 읽음(${back.reason})`);

  for (const dong of [null, YEOKSAM] as const) {
    const c = structured<{ counts: Record<string, number> }>(await client.callTool({ name: 'count_matching', arguments: dong ? { fields, dong } : { fields } }));
    // MCP는 said가 아닌 값을 'AI가 채움'으로 넣는다 — 앱 쪽도 같은 출처로 적용해 비교
    const appEntries = back.ok ? back.link.entries : entries;
    const app = appCountForEntries(appEntries, data, dong);
    const eq = JSON.stringify(c.counts) === JSON.stringify(app);
    const fmt = (x: Record<string, number>) => `초록 ${x.green} · 노랑 ${x.yellow} · 빨강 ${x.red} · 회색 ${x.gray}`;
    push(`count_matching = 앱(${dong ? '역삼동' : '강남구 전체'})`, eq, `MCP ${fmt(c.counts)} / 앱 ${fmt(app)}`);
  }

  const cx = structured<{ name?: string; dong?: string; builtYear?: number | null; households?: number | null }>(await client.callTool({ name: 'get_complex', arguments: { id: EUNMA } }));
  push('get_complex(은마)', !!cx.name, `${cx.name} · ${cx.dong} · 준공 ${cx.builtYear ?? '모름'} · 세대수 ${cx.households ?? '모름'}`);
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
