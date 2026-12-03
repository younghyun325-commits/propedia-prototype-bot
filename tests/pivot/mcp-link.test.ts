/**
 * A01 G MCP 조건 링크 = 설정의 사이트 주소(PUBLIC_SITE_URL) + 경로 + `#c=2.…`(D269). DS8(D522): 경로는 `/pro`가 아니라 가져오기 `/import`.
 * 금지어 목록(A01 F-1)의 새 말 7개는 이미 기존 목록으로 잡힌다.
 */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { conditionLinkUrl, LINK_PATH, readConditionLink } from '../../src/domain/conditionLink';
import type { McpDeps } from '../../src/mcp/server';
import { inProcessClient, structured } from '../../scripts/mcp/inProcess';
import { forbiddenIn } from '../../src/lib/wording';
import { V2_ROUTE_LIST } from '../../src/app/v2/uiRoute';

describe('A01 MCP 조건 링크(DS8: /import)', () => {
  it('LINK_PATH = 새 화면 주소 `/import`(지운 `/pro` 아님)', () => {
    expect(LINK_PATH).toBe('/import');
    expect(V2_ROUTE_LIST as readonly string[]).toContain(LINK_PATH);
    expect(conditionLinkUrl('https://site.example/', {})).toMatch(/^https:\/\/site\.example\/import#c=2\./);
  });
  it('가져오기 화면이 `#c=` 링크를 붙여 넣기 칸에 미리 넣는다(바로 적용하지 않음)', () => {
    const src = fs.readFileSync('src/app/v2/ImportV2.tsx', 'utf8');
    expect(src).toMatch(/linkPrefill/);
  });
  it('build_condition_link: 요청 host가 허용 목록 밖이면 설정의 사이트 주소(PUBLIC_SITE_URL) + /import#c=', async () => {
    const deps: McpDeps = { loadData: async () => { throw new Error('자료 없음(쓰지 않음)'); }, log: () => {}, publicOrigin: 'https://site.example', allowedOrigins: ['https://site.example'] };
    const c = await inProcessClient(deps, 'https://evil.example/api/mcp');
    const r = structured<{ link: string }>(await c.callTool({ name: 'build_condition_link', arguments: { fields: { 'listing.use': { value: 'live', basis: 'said' } } } }));
    expect(r.link.startsWith('https://site.example/import#c=2.')).toBe(true);
    expect(readConditionLink(r.link).ok).toBe(true);
    await c.close();
  });
});

describe('A01 F-1 금지어 7개', () => {
  it('모두 기존 목록으로 잡힌다(실매물 보장·보장해는 "보장"으로)', () => {
    for (const w of ['실매물 보장', '보장해', '추천 단지', '유망', '저평가', '오를', '투자 가치']) expect(forbiddenIn(`이 단지는 ${w} 요`), w).not.toEqual([]);
  });
});
