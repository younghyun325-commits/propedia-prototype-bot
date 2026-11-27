/**
 * P61-1 §1 D234 계획 단계(plan_stage): 기록 형식 필수(없거나 틀리면 실패), 구상(concept)인데 층수 출처가 고시인 동은 경고,
 * 결과 파일·목록·MCP plan_massing에 그대로, 화면 문구(concept·unknown 한 줄, notice·approved 없음). 동 이름(label)은 선택 칸으로 결과에 그대로.
 */
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildMassing, checkMassing, type MassingContext } from '../scripts/massing/core';
import { MassingYamlSchema, type MassingYaml } from '../scripts/massing/schema';
import { massingPaths, zonesOf } from '../scripts/massing/io';
import { massingTemplate } from '../scripts/massing/add';
import { PLAN_STAGES } from '../src/data/massing';
import { MASSING_COPY } from '../src/features/map/future/model';
import { PLAN_MASSING_COMPLEX_LINE, getComplex, type FactsForAiOut } from '../src/mcp/tools';
import type { McpData } from '../src/mcp/data';
import { readLocalData } from '../scripts/mcp/appCount';
import { forbiddenIn } from '../src/lib/wording';

const ROOT = path.resolve(__dirname, '..');
const raw = (): Record<string, unknown> =>
  YAML.parse(fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'future-view', 'massing', 'fixture-view-a.yaml'), 'utf8')) as Record<string, unknown>;
const base = (): MassingYaml => MassingYamlSchema.parse(raw());
const zone = zonesOf(massingPaths(ROOT, true)).get('fixture-view-a')!;
const ctx: MassingContext = { zone, existing: [] };
const rules = (y: MassingYaml) => checkMassing(y, buildMassing(y, ctx), ctx).map((p) => `${p.level}:${p.rule}`);

describe('P61-1 계획 단계 필드', () => {
  it('값은 concept · notice · approved · unknown 넷', () => {
    expect(PLAN_STAGES).toEqual(['concept', 'notice', 'approved', 'unknown']);
  });
  it('필드가 없으면 형식 실패', () => {
    const r = raw();
    delete r.plan_stage;
    expect(MassingYamlSchema.safeParse(r).success).toBe(false);
  });
  it('틀린 값이면 형식 실패', () => {
    expect(MassingYamlSchema.safeParse({ ...raw(), plan_stage: 'draft' }).success).toBe(false);
  });
  it('구상(concept)인데 층수 출처가 고시인 동이 있으면 경고(실패 아님)', () => {
    const y = { ...base(), plan_stage: 'concept' as const };
    y.buildings[0] = { ...y.buildings[0]!, floors_source: 'notice' };
    y.sources = [...y.sources, { id: 's-nt', kind: 'notice_table', title: '가상 고시', publisher: 'x', url: null, date: null }];
    y.notice = { ...y.notice, source: 's-nt' };
    const r = rules(y);
    expect(r).toContain('warn:plan_stage');
    expect(r.filter((x) => x.startsWith('fail:'))).toEqual([]);
    expect(rules({ ...y, plan_stage: 'notice' })).not.toContain('warn:plan_stage');
  });
  it('결과 파일·목록 한 줄에 그대로, label은 있을 때만 결과 속성에', () => {
    const y = base();
    y.buildings[0] = { ...y.buildings[0]!, label: '101' };
    const b = buildMassing({ ...y, plan_stage: 'approved' }, ctx);
    expect(b.file.plan_stage).toBe('approved');
    expect(b.index.plan_stage).toBe('approved');
    expect(b.file.features[0]!.properties.label).toBe('101');
    expect('label' in b.file.features[3]!.properties).toBe(false); // 가상 사업 104동은 label 없음
  });
  it('label이 비었거나 20자를 넘으면 형식 실패', () => {
    const r = raw() as { buildings: Record<string, unknown>[] };
    r.buildings[0]!.label = '';
    expect(MassingYamlSchema.safeParse(r).success).toBe(false);
    r.buildings[0]!.label = '가'.repeat(21);
    expect(MassingYamlSchema.safeParse(r).success).toBe(false);
  });
  it('실제 기록(은마)은 notice, 빈 틀은 unknown이고 형식 통과', () => {
    // 기록 폴더 경로는 io.ts 한 곳(massingPaths) — 작은 기록 파일만 읽는다(P35 A-1)
    const e = MassingYamlSchema.parse(YAML.parse(fs.readFileSync(path.join(massingPaths(ROOT, false).srcDir, 'daechi-eunma.yaml'), 'utf8')));
    expect(e.plan_stage).toBe('notice');
    const t = MassingYamlSchema.parse(YAML.parse(massingTemplate('x-test', '2026-11-28')));
    expect(t.plan_stage).toBe('unknown');
    const ix = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'massing', 'index.json'), 'utf8')) as { projects: { project: string; plan_stage: string }[] };
    expect(ix.projects.find((p) => p.project === 'daechi-eunma')!.plan_stage).toBe('notice');
  });
  it('화면 문구: concept·unknown 한 줄, notice·approved는 지금 문구 그대로(줄 없음)', () => {
    expect(MASSING_COPY.planStage).toEqual({
      concept: '구상 단계의 예시 배치예요. 크게 바뀔 수 있어요.',
      notice: null,
      approved: null,
      unknown: '계획 단계를 확인하지 못했어요.',
    });
    expect(forbiddenIn(MASSING_COPY.planStage.concept + MASSING_COPY.planStage.unknown)).toEqual([]);
  });
});

describe('P61-1 MCP plan_massing plan_stage', () => {
  let data: McpData;
  beforeAll(async () => {
    data = (await readLocalData(process.cwd(), '2026-11-28')) as McpData;
  }, 60_000);
  it('은마 모형 = notice, 모형이 없는 사업 = null, 도구 설명에 plan_stage', () => {
    const f = (getComplex('kapt:A13583507', data) as { facts_for_ai: FactsForAiOut }).facts_for_ai;
    expect(f.plan_massing!.find((p) => p.project_id === 'daechi-eunma')!.plan_stage).toBe('notice');
    const h = (getComplex('aptseq:11680-384', data) as { facts_for_ai: FactsForAiOut }).facts_for_ai;
    expect(h.plan_massing!.every((p) => p.available || p.plan_stage === null)).toBe(true);
    expect(PLAN_MASSING_COMPLEX_LINE).toContain('plan_stage');
  });
});
