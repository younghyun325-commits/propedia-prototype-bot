/**
 * DS10 보충(D533): get_complex·count_matching 기본 응답은 요약(get_complex 931곳 전부 8KB 이하 — 도구 응답 그대로 잰 크기),
 * 옛 칸(facts_for_ai·counts)은 detail: true일 때만. + MCP 응답 금지 항목(931곳 자세한 응답 전부): 대표자명 · 공공 가격 단위값(H-67) ·
 * 개인 돈 값 · "추천·점수·순위·도보·걸어서·호재·수혜·기대·완공 예정".
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { readLocalData } from '../../scripts/mcp/appCount';
import { inProcessClient, structured } from '../../scripts/mcp/inProcess';
import { KEY_FACTS_MAX, countMatchingForTool, getComplexForTool, type ComplexSummaryOut } from '../../src/mcp/tools';
import type { McpData } from '../../src/mcp/data';

let d: McpData;
beforeAll(async () => {
  d = (await readLocalData(process.cwd(), '2026-12-01')) as McpData;
}, 60_000);

/** 도구 응답 모양 그대로(server.ts asText — 글 + structuredContent) */
const toolBytes = (o: unknown) => Buffer.byteLength(JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(o) }], structuredContent: o }));
export const MCP_BANNED_WORDS = ['추천', '점수', '순위', '도보', '걸어서', '호재', '수혜', '기대', '완공 예정'] as const;

describe('DS10 보충 기본 응답 크기', () => {
  it('get_complex 기본: 931곳 전부 8KB 이하, 핵심 사실 10줄 이하, 옛 칸 없음', async () => {
    const sizes: number[] = [];
    for (const r of d.master!.complexes) {
      const o = (await getComplexForTool(r.cx_id, d)) as Exclude<ComplexSummaryOut, { found: false }>;
      sizes.push(toolBytes(o));
      expect(o.key_facts.length).toBeLessThanOrEqual(KEY_FACTS_MAX);
      expect(o).not.toHaveProperty('facts_for_ai');
      expect(o).not.toHaveProperty('site_facts');
      // DS10 S10(D539): 요약 출처는 글 목록(사실 줄은 번호만) — 옛 facts_for_ai.sources 같은 큰 칸이 아님
      expect(o.sources.every((s) => typeof s === 'string')).toBe(true);
    }
    expect(sizes.length).toBe(d.master!.complexes.length);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(8192);
  }, 120_000);
  it('detail: true면 전부(facts_for_ai·site_facts), 기본은 detail_hint', async () => {
    const full = await getComplexForTool('kapt:A13583507', d, {}, undefined, undefined, true);
    expect(full).toHaveProperty('facts_for_ai');
    expect((full as { site_facts?: unknown[] }).site_facts?.length).toBeGreaterThan(10);
    const sum = await getComplexForTool('kapt:A13583507', d);
    expect(sum).toHaveProperty('detail_hint');
    expect((sum as { key_facts: { id: string }[] }).key_facts.map((f) => f.id)).toContain('transit.station.nearest');
  });
  it('count_matching 기본: 사이트 셈만(옛 counts 없음), detail이면 예전 셈도', () => {
    const a = countMatchingForTool({}, null, d) as Record<string, unknown>;
    expect(a).toHaveProperty('site_counts');
    expect(a).not.toHaveProperty('counts');
    expect(countMatchingForTool({}, null, d, true)).toHaveProperty('counts');
  });
  it('서버 도구: detail 입력이 있고 기본 응답은 요약', async () => {
    const c = await inProcessClient({ loadData: async () => d, log: () => undefined });
    const t = (await c.listTools()).tools;
    for (const name of ['get_complex', 'count_matching']) expect(Object.keys((t.find((x) => x.name === name)!.inputSchema as { properties: object }).properties)).toContain('detail');
    const x = structured<Record<string, unknown>>(await c.callTool({ name: 'get_complex', arguments: { id: 'kapt:A13583507' } }));
    expect(x).toHaveProperty('key_facts');
    expect(x).not.toHaveProperty('facts_for_ai');
    await c.close();
  });
});

describe('DS10 보충 MCP 응답 금지 항목(931곳 자세한 응답)', () => {
  it('대표자명·공공 가격 단위값·개인 돈 칸·금지 단어 없음', async () => {
    const bad: string[] = [];
    for (const r of d.master!.complexes) {
      const o = (await getComplexForTool(r.cx_id, d, {}, undefined, undefined, true)) as Record<string, unknown>;
      // 단지 이름(고유명사)은 뺀다
      const { name: _n, ...rest } = o;
      void _n;
      const t = JSON.stringify(rest);
      for (const w of MCP_BANNED_WORDS) if (t.includes(w)) bad.push(`${r.cx_id} ${w}`);
      if (/대표자|rep_name/.test(t)) bad.push(`${r.cx_id} 대표자`);
      if (/pub_?price|공시가격 ㎡당/.test(t)) bad.push(`${r.cx_id} 공공 가격 단위값`);
      if (/"(cash|income|loan|budget|asset)[a-z_]*"\s*:/.test(t)) bad.push(`${r.cx_id} 돈 칸`);
    }
    expect(bad).toEqual([]);
  }, 180_000);
});
