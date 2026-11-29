/**
 * P61-2 도곡개포한신: 구역 도형(D239 — 고시 제2026-169호 정비구역 결정(변경)도를 따라 그림, 연속지적도 464 필지로 위치 맞춤),
 * 계획 모형(D240 — 2023 배치도는 고시 이전 35층 안, 층수는 배치도 표기 site_plan, 계획 단계 unknown), MCP plan_massing.
 * 판정(신호등)에는 쓰지 않는다(D171 — 기준값 테스트가 따로 고정).
 */
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { beforeAll, describe, expect, it } from 'vitest';
import type { MassingFile, MassingIndex } from '../src/data/massing';
import { MASSING_COPY, massingPopupText } from '../src/features/map/future/model';
import { preNoticeText } from '../src/features/map/future/preNotice';
import { MassingYamlSchema } from '../scripts/massing/schema';
import { getComplex, type FactsForAiOut } from '../src/mcp/tools';
import type { McpData } from '../src/mcp/data';
import { readLocalData } from '../scripts/mcp/appCount';

const ROOT = path.resolve(__dirname, '..');
const read = (...p: string[]) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');
const DOGOK = 'kapt:A13527016';

/** 위경도 고리 면적(㎡, 지역 평면 근사 — 테스트 전용) */
function ringArea(ring: number[][]): number {
  const lat0 = ring.reduce((s, p) => s + p[1]!, 0) / ring.length;
  const R = 6378137;
  const kx = (Math.PI / 180) * R * Math.cos((lat0 * Math.PI) / 180);
  const ky = (Math.PI / 180) * R;
  let a = 0;
  for (let i = 0; i < ring.length - 1; i++) a += ring[i]![0]! * kx * ring[i + 1]![1]! * ky - ring[i + 1]![0]! * kx * ring[i]![1]! * ky;
  return Math.abs(a / 2);
}

describe('P61-2 도곡개포한신 구역 도형', () => {
  const g = JSON.parse(read('data-src', 'future', 'geometry', 'dogok-gaepo-hanshin.geojson')) as { type: string; coordinates: number[][][][] };
  it('본 덩어리 + 남부순환로·언주로변 띠 두 조각, 면적이 고시 31,953.06㎡와 3% 안', () => {
    expect(g.type).toBe('MultiPolygon');
    expect(g.coordinates).toHaveLength(2);
    const total = g.coordinates.reduce((s, poly) => s + ringArea(poly[0]!), 0);
    expect(Math.abs(total - 31953.06) / 31953.06).toBeLessThan(0.03);
  });
  it('바뀌지 않은 꼭짓점은 연속지적도 464 필지 좌표 그대로(남·서·남동 모서리)', () => {
    const parcel = (JSON.parse(read('public', 'data', 'gangnam', 'complex-parcels.json')) as { features: { properties: { id: string }; geometry: { coordinates: number[][][][] } }[] }).features.find(
      (f) => f.properties.id === DOGOK,
    )!;
    const pv = new Set(parcel.geometry.coordinates[0]![0]!.map((p) => p.join(',')));
    const main = g.coordinates[0]![0]!.map((p) => p.join(','));
    for (const k of ['127.047332,37.486971', '127.050404,37.486869', '127.048255,37.485693', '127.047604,37.486596']) {
      expect(pv.has(k)).toBe(true);
      expect(main).toContain(k);
    }
  });
  it('사업 파일: 직접 작성·따라 그린 사람·고시 숫자(쪽 번호)·지도에 그려짐', () => {
    const y = YAML.parse(read('data-src', 'future', 'dogok-gaepo-hanshin.yaml')) as {
      geometry: { file: string; rights: string; traced_by: { by: string } };
      envelope: Record<string, { value: number; page: number }>;
    };
    expect(y.geometry).toMatchObject({ file: 'geometry/dogok-gaepo-hanshin.geojson', rights: '직접 작성' });
    expect(y.envelope.max_floors).toMatchObject({ value: 49, page: 6 });
    expect(y.envelope.height_m).toMatchObject({ value: 170, page: 13 });
    expect(y.envelope.households).toMatchObject({ value: 792, page: 13 });
    expect(y.envelope.area_m2).toMatchObject({ value: 31953.06, page: 9 });
    const out = JSON.parse(read('public', 'data', 'gangnam', 'future-projects.json')) as { projects: { id: string; renderings: { id: string }[] }[] };
    const p = out.projects.find((x) => x.id === 'dogok-gaepo-hanshin')!;
    expect(p.renderings.map((r) => r.id)).toEqual(['r-dogok-gaepo-hanshin-1']); // D222로 숨겨 두었던 조감도가 이제 보임
  });
});

describe('P61-2 도곡개포한신 계획 모형', () => {
  const y = MassingYamlSchema.parse(YAML.parse(read('data-src', 'manual', 'massing', 'dogok-gaepo-hanshin.yaml')));
  const f = JSON.parse(read('public', 'data', 'massing', 'dogok-gaepo-hanshin.json')) as MassingFile;
  it('탑 7동(101~107, 배치도 표기 층수) + 시설 3, 계획 단계 unknown, 배치도는 고시 이전 안', () => {
    const towers = y.buildings.filter((b) => b.part === 'tower');
    expect(towers.map((b) => b.label)).toEqual(['101', '102', '103', '104', '105', '106', '107']);
    expect(towers.every((b) => b.floors_source === 'site_plan' && b.floors <= 35)).toBe(true);
    expect(y.plan_stage).toBe('unknown');
    const s1 = y.sources.find((s) => s.id === 's1')!;
    expect(s1.pre_notice).toBe(true);
    expect(s1.note).toMatch(/816 \/ 고시 792/);
    // P63-2d D265: households가 결과 파일로 옮겨짐(카드 "고시(…792세대)보다 낮은 이전 안" 문구가 읽음)
    expect(f.notice).toEqual({ max_floors: 49, max_height_m: 170, building_count: null, households: 792 });
    expect(f.floor_height_basis).toBe('notice_height');
    expect(preNoticeText(f)).toBe('고시(49층·170 m·792세대)보다 낮은 이전 안 기준 모형이에요.');
  });
  it('누름 글: "101동 · 약 35층 (배치도 표기)", 카드 계획 단계 줄', () => {
    const b101 = f.features.find((x) => x.properties.id === '101')!.properties;
    expect(massingPopupText(b101)).toBe('101동 · 약 35층 (배치도 표기)');
    expect(MASSING_COPY.planStage[f.plan_stage]).toBe('계획 단계를 확인하지 못했어요.');
  });
  it('목록 파일: 층수 출처별 동 수', () => {
    const ix = JSON.parse(read('public', 'data', 'massing', 'index.json')) as MassingIndex;
    const e = ix.projects.find((p) => p.project === 'dogok-gaepo-hanshin')!;
    expect(e.floors_by_source).toEqual({ notice: 0, site_plan: 7, rendering_estimate: 3, unknown: 0 });
    expect(e).toMatchObject({ building_count: 10, tower_count: 7, max_floors: 49, plan_stage: 'unknown', confirmed: true }); // 고정 의도: 도곡 모형 기록 회귀 값 — HARDCODED_COUNTS.md §6 (P63-2d H-61 일괄 승인으로 confirmed)
  });
});

describe('P61-2 MCP plan_massing(도곡개포한신 단지)', () => {
  let data: McpData;
  beforeAll(async () => {
    data = (await readLocalData(process.cwd(), '2026-11-28')) as McpData;
  }, 60_000);
  it('구역 안 단지 — 모형 있음·계획 단계 unknown·배치도 표기 7동, 좌표 없음', () => {
    const pm = (getComplex(DOGOK, data) as { facts_for_ai: FactsForAiOut }).facts_for_ai.plan_massing!;
    const e = pm.find((p) => p.project_id === 'dogok-gaepo-hanshin')!;
    expect(e).toMatchObject({ available: true, lod: 1.5, plan_stage: 'unknown', tower_count: 7, max_floors: 49 }); // 고정 의도: 도곡 모형 기록 회귀 값 — HARDCODED_COUNTS.md §6
    expect(e.floors_by_source).toMatchObject({ site_plan: 7 });
    expect(JSON.stringify(e)).not.toMatch(/127\.0\d{4}/);
  });
});
