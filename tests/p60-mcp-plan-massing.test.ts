/**
 * P60-2 D233 MCP get_complex facts_for_ai.plan_massing: 근처 계획 사업마다 계획 모형 유무·단계·동 수·고시 최고층·층수 출처별 동 수·확인 상태·출처만,
 * **좌표·바닥 모양·동별 높이는 넣지 않는다**(D230). 모형이 없는 사업은 available false · lod 0. 도구 설명 문장. 함수에 목록 파일이 들어감(vercel.json).
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { PLAN_MASSING_COMPLEX_LINE, TOOL_TEXT, getComplex, mcpForbiddenIn, type FactsForAiOut } from '../src/mcp/tools';
import { MCP_DATA_FILES, type McpData } from '../src/mcp/data';
import { readLocalData } from '../scripts/mcp/appCount';

const ROOT = path.resolve(__dirname, '..');
const EUNMA = 'kapt:A13583507';
const HANYANG7 = 'aptseq:11680-384';
let data: McpData;
beforeAll(async () => {
  data = (await readLocalData(process.cwd(), '2026-11-27')) as McpData;
}, 60_000);
const facts = (x: unknown) => (x as { facts_for_ai: FactsForAiOut }).facts_for_ai;

describe('P60-2 MCP plan_massing', () => {
  it('은마 단지: 은마 사업 모형 있음(P61-1 LOD1.5 · 36동(탑 29) · 고시 최고 49층 · 조감도 어림 36 · 확인(P63-2d 일괄 승인) · 출처)', () => {
    const pm = facts(getComplex(EUNMA, data)).plan_massing!;
    const e = pm.find((p) => p.project_id === 'daechi-eunma')!;
    expect(e).toMatchObject({ available: true, lod: 1.5, plan_stage: 'notice', building_count: 36, tower_count: 29, max_floors: 49, confirmed: true } /* 고정 의도: 은마 모형 기록 회귀 값 — HARDCODED_COUNTS.md §6 */);
    expect(e.floors_by_source).toEqual({ notice: 0, site_plan: 0, rendering_estimate: 36, unknown: 0 }); // P61-2 site_plan 칸 추가
    expect(e.sources.map((s) => s.title)).toContain('은마아파트 재건축 배치도');
  });
  it('좌표·바닥 모양·높이를 넣지 않는다', () => {
    const s = JSON.stringify(facts(getComplex(EUNMA, data)).plan_massing);
    expect(s).not.toMatch(/coordinates|footprint|bbox|height|lnglat|"px"/);
    expect(s).not.toMatch(/12[67]\.\d{3,}|37\.\d{3,}/); // 경도·위도 숫자 없음
    expect(mcpForbiddenIn(s)).toEqual([]);
  });
  it('모형이 없는 사업은 available false · lod 0(한양7차 단지 → 한양7차 사업)', () => {
    const pm = facts(getComplex(HANYANG7, data)).plan_massing!;
    const h = pm.find((p) => p.project_id === 'apgujeong-6-1-hanyang7');
    expect(h).toMatchObject({ available: false, lod: 0, building_count: null, confirmed: null, sources: [] });
  });
  it('도구 설명 한 문장 · 목록 파일만 읽음 · 함수에 목록 파일이 들어감', () => {
    expect(TOOL_TEXT.get_complex.description).toContain(PLAN_MASSING_COMPLEX_LINE);
    expect(PLAN_MASSING_COMPLEX_LINE).toContain('좌표는 담지 않아요');
    expect(MCP_DATA_FILES.planModels).toBe('massing/index.json');
    const v = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
    expect(v.functions['api/mcp.ts'].includeFiles).toContain('massing/index.json');
    // 목록 파일에도 좌표가 없다(상자 bbox만 — 화면이 "들어왔는지"에만 씀)
    const ix = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'massing', 'index.json'), 'utf8'));
    expect(JSON.stringify(ix)).not.toMatch(/coordinates|footprint/);
  });
});
