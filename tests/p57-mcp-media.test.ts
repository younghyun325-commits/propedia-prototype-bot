/**
 * P57 5-5 MCP get_complex facts_for_ai.media: 모양({floorplans, nearby_renderings}), 링크만(이미지 없음), 기록이 없으면 빈 배열, 목적과 상관없이 늘, 도구 설명 문장.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { LinkCountData } from '../src/domain/linkCount';
import { TOOL_TEXT, getComplex, mediaOf, type FactsForAiOut } from '../src/mcp/tools';
import { MEDIA_TOOL_LINE } from '../src/domain/media';
import { MCP_DATA_FILES } from '../src/mcp/data';
import { readLocalData } from '../scripts/mcp/appCount';
import type { FutureRenderingOut } from '../src/data/future';

const EUNMA = 'kapt:A13583507';
let data: LinkCountData;
beforeAll(async () => {
  data = await readLocalData(process.cwd(), '2026-11-27');
}, 60_000);
const facts = (x: unknown) => (x as { facts_for_ai: FactsForAiOut }).facts_for_ai;

describe('P57 MCP media', () => {
  it('도구 설명에 지시 문장, 평면도 자료 파일을 읽음', () => {
    expect(MEDIA_TOOL_LINE).toBe('조감도는 계획 초안이라 실제와 다를 수 있다고 사용자에게 알려 주세요.');
    expect(TOOL_TEXT.get_complex.description).toContain(MEDIA_TOOL_LINE);
    expect(MCP_DATA_FILES.floorplans).toBe('gangnam/complex-floorplans.json');
  });
  it('모양: floorplans·nearby_renderings 배열, 목적이 있어도 없어도 같음', () => {
    const a = facts(getComplex(EUNMA, data)).media!;
    expect(Object.keys(a).sort()).toEqual(['floorplans', 'nearby_renderings']);
    expect(Array.isArray(a.floorplans)).toBe(true);
    expect(Array.isArray(a.nearby_renderings)).toBe(true);
    expect(facts(getComplex(EUNMA, data, {}, 'remote_investor')).media).toEqual(a);
  });
  it('가짜 기록을 넣은 자료: 링크·확인 여부만(이미지 칸 없음), 거리 100m 단위', () => {
    const r: FutureRenderingOut = { id: 'r1', title: '페이지', publisher: '서울특별시', url: 'https://news.seoul.go.kr/x', date: null, rights: 'link_only', image: null, permission_scope: null, caption_note: '초안', added_by: 'claude', confirmed: false };
    const fut = data.future!;
    const eunma = fut.projects.find((p) => p.id === 'daechi-eunma')!;
    const d: LinkCountData = {
      ...data,
      future: { ...fut, projects: fut.projects.map((p) => (p.id === eunma.id ? { ...p, renderings: [r] } : p)) },
      floorplans: { source: 'data-src/manual/floorplans.yaml', version: 1, complexes: { [EUNMA]: [{ exclusive_m2: 84.43, source_org: '청약홈', source_title: 't', source_date: null, source_url: 'https://www.applyhome.co.kr/x', rights: 'link_only', image: null, confirmed: true }] } },
    };
    const m = facts(getComplex(EUNMA, d)).media!;
    expect(m.floorplans).toEqual([{ exclusive_m2: 84.43, source_org: '청약홈', source_url: 'https://www.applyhome.co.kr/x', confirmed: true }]);
    expect(m.nearby_renderings[0]).toEqual({ project_id: 'daechi-eunma', project_name: eunma.name, distance_m: 0, inside: true, source_org: '서울특별시', source_url: 'https://news.seoul.go.kr/x', confirmed: false });
    expect(JSON.stringify(m)).not.toMatch(/image|\.jpg|\.png|\.webp/);
  });
  it('기록이 없으면 빈 배열(평면도 0건 파일)', () => {
    expect(mediaOf('kapt:NONE', data, []).floorplans).toEqual([]);
    expect(mediaOf('kapt:NONE', data, []).nearby_renderings).toEqual([]);
  });
});
