/**
 * P42 연결 코드 한 바퀴(node, 메모리 저장소, 포트 없음): 앱 발급(POST /api/connect) → AI send_conditions(MCP) → 앱 받기(POST /api/connect/take)
 * → 앱 미리보기 입력(lib/connectClient takeToLink) = 같은 조건을 링크 경로(build_condition_link → readConditionLink)로 받은 것과 같은 결과.
 */
import { describe, expect, it } from 'vitest';
import { MemoryConnectStore } from '../api/_lib/connectStore';
import { handleConnectRequest } from '../src/mcp/connect';
import { readConditionLink } from '../src/domain/conditionLink';
import { CONNECT_PATHS, issueConnectCode, takeConnect, takeToLink } from '../src/lib/connectClient';
import { previewRows } from '../src/lib/linkApply';
import { profileFromSections } from '../src/engine/conditions/profile';
import { emptySections } from '../src/store/sections';
import { inProcessClient, structured } from '../scripts/mcp/inProcess';

const FIELDS = {
  'listing.use': { value: 'wolse', said: true },
  'listing.assetTypes': { value: ['apartment', 'officetel'] },
  'regions.band': { value: '30' },
  'conditions.dongs': { value: ['대치', '도곡동'], said: true },
  'pref.elementary': { value: 'must', said: true },
  'funding.totalAssetsMan': { value: 100000, said: true },
};

describe('P42 연결 코드 한 바퀴', () => {
  it('발급 → send_conditions → take → 미리보기 입력 = 링크 경로', async () => {
    const store = new MemoryConnectStore();
    // 앱 쪽 fetch(같은 출처 /api/connect*)를 핸들러로 바로 잇는다
    const appFetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const p = String(input);
      const route = p === CONNECT_PATHS.issue ? 'issue' : p === CONNECT_PATHS.take ? 'take' : 'status';
      return handleConnectRequest(new Request(`http://localhost:5173${p}`, init), route, { store });
    }) as typeof fetch;

    const issued = await issueConnectCode(appFetch);
    expect((await takeConnect(issued.code, issued.secret, appFetch)).status).toBe('waiting');

    const ai = await inProcessClient({ loadData: async () => Promise.reject(new Error('no data')), log: () => {}, connectStore: store });
    const sent = structured<{ status: string; filled: number }>(await ai.callTool({ name: 'send_conditions', arguments: { code: issued.code, fields: FIELDS } }));
    expect(sent.status).toBe('ok');
    const viaLink = structured<{ link: string }>(await ai.callTool({ name: 'build_condition_link', arguments: { fields: FIELDS } }));
    await ai.close();

    const took = await takeConnect(issued.code, issued.secret, appFetch);
    expect(took.status).toBe('ready');
    const fromCode = takeToLink(took)!;
    const fromLink = readConditionLink(viaLink.link);
    expect(fromLink.ok).toBe(true);
    if (!fromLink.ok) return;
    expect(fromCode.entries).toEqual(fromLink.link.entries);
    expect(fromCode.version).toBe(2);
    // 돈 칸은 어느 경로로도 들어오지 않는다
    expect(fromCode.entries['funding.totalAssetsMan']).toBeUndefined();
    // 미리보기 줄(빈 프로필 기준)이 같다
    const base = profileFromSections(emptySections(), { now: '2026-11-22T00:00:00.000Z', batchId: 'e2e' });
    expect(previewRows(fromCode, base)).toEqual(previewRows(fromLink.link, base));
    // 한 번 받으면 끝(다시 받으면 gone)
    expect((await takeConnect(issued.code, issued.secret, appFetch)).status).toBe('gone');
  });
});
