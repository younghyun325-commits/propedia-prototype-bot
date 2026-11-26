/**
 * P53 4-1 MCP build_condition_link 목적 입력: 4종 enum(선택), 링크에 `purpose=`(unset이면 없음), 틀린 값은 도구 오류.
 * count_matching 입력에는 purpose가 없다(D171 — 판정과 무관, 같은 조건이면 같은 개수). P54부터 get_complex는 purpose를 받아 purpose_view만 더한다.
 * 도구 설명에 목적 4종 뜻 · "추측해서 넣지 마세요" · "판정 결과를 바꾸지 않습니다"(4문장 이하). 묶음 버전 = 고정한 값(P53에서 바뀜).
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { LinkCountData } from '../src/domain/linkCount';
import { type McpDeps } from '../src/mcp/server';
import { PURPOSE_TOOL_LINE, TOOL_TEXT, buildConditionLink, countMatching, mcpForbiddenIn } from '../src/mcp/tools';
import { PURPOSES, PURPOSE_LABEL } from '../src/domain/purpose';
import { readConditionLink } from '../src/domain/conditionLink';
import { readLocalData } from '../scripts/mcp/appCount';
import { inProcessClient, structured } from '../scripts/mcp/inProcess';
import { MCP_BUNDLE_VERSION, MCP_BUNDLE_VERSION_P50 } from './helpers/mcpBundleVersion';

const ROOT = process.cwd();
let data: LinkCountData;
const deps = (): McpDeps => ({ loadData: async () => data, log: () => undefined });
beforeAll(async () => {
  data = await readLocalData(ROOT, '2026-11-20');
}, 60_000);

const FIELDS = { 'listing.assetTypes': { value: ['apartment'], basis: 'said' } };

describe('P53 MCP 목적', () => {
  it('build_condition_link 입력 스키마에 purpose(4종 enum), count_matching에는 없음(P54: get_complex는 purpose_view용으로 받음)', async () => {
    const c = await inProcessClient(deps());
    const tools = (await c.listTools()).tools;
    const schema = (n: string) => tools.find((t) => t.name === n)!.inputSchema as { properties?: Record<string, { enum?: string[] }> };
    expect(schema('build_condition_link').properties!.purpose!.enum).toEqual([...PURPOSES]);
    expect(schema('count_matching').properties).not.toHaveProperty('purpose');
    // P54 5-1 get_complex purpose(선택, 같은 4종) — 판정은 바뀌지 않음(tests/p54-mcp-purpose-view)
    expect(schema('get_complex').properties!.purpose!.enum).toEqual([...PURPOSES]);
    await c.close();
  });
  it('purpose를 주면 링크에 purpose=, unset·없음이면 없음, 틀린 값은 도구 오류', async () => {
    const c = await inProcessClient(deps());
    const call = async (args: Record<string, unknown>) => structured<{ link: string }>(await c.callTool({ name: 'build_condition_link', arguments: args }));
    const r = await call({ fields: FIELDS, purpose: 'remote_investor' });
    expect(r.link).toContain('purpose=remote_investor');
    const back = readConditionLink(r.link);
    expect(back.ok && back.link.purpose).toBe('remote_investor');
    expect((await call({ fields: FIELDS, purpose: 'unset' })).link).not.toContain('purpose=');
    expect((await call({ fields: FIELDS })).link).not.toContain('purpose=');
    expect((await c.callTool({ name: 'build_condition_link', arguments: { fields: FIELDS, purpose: 'landlord' } })).isError).toBe(true);
    await c.close();
  });
  it('도구 설명: 목적 4종 뜻, "추측해서 넣지 마세요", "판정 결과를 바꾸지 않습니다", 4문장 이하, 금지어 없음', () => {
    const d = TOOL_TEXT.build_condition_link.description;
    expect(d).toContain('추측해서 넣지 마세요');
    expect(d).toContain('목적은 판정 결과를 바꾸지 않습니다');
    for (const p of PURPOSES) {
      expect(d).toContain(p);
      expect(d).toContain(PURPOSE_LABEL[p]);
    }
    expect(PURPOSE_TOOL_LINE.split(/(?<=[.다요])\s/).filter((s) => s.trim()).length).toBeLessThanOrEqual(4);
    expect(mcpForbiddenIn(PURPOSE_TOOL_LINE)).toEqual([]);
    expect(TOOL_TEXT.count_matching.description).not.toContain('purpose');
  });
  it('같은 조건이면 목적과 상관없이 같은 개수(count_matching은 목적을 받지 않음), 링크 함수는 목적만 더함', () => {
    const a = countMatching(FIELDS, null, data).counts;
    const b = countMatching(FIELDS, null, data).counts;
    expect(a).toEqual(b);
    const plain = buildConditionLink(FIELDS, 'https://site.test').link;
    for (const p of ['first_home', 'move_up', 'remote_investor'] as const) expect(buildConditionLink(FIELDS, 'https://site.test', p).link).toBe(`${plain}&purpose=${p}`);
    expect(buildConditionLink(FIELDS, 'https://site.test', 'unset').link).toBe(plain);
  });
  it('묶음 버전은 P53에서 바뀌었다 = 저장소 묶음', () => {
    expect(MCP_BUNDLE_VERSION).not.toBe(MCP_BUNDLE_VERSION_P50);
    expect(fs.readFileSync(path.join(ROOT, 'api/_lib/mcpBundle.js'), 'utf8')).toContain(`MCP_BUNDLE_VERSION = true ? "${MCP_BUNDLE_VERSION}"`);
  });
});
