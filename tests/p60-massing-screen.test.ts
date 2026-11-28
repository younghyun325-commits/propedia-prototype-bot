/**
 * P60 §5 계획 모형 화면 규칙: 동 누름 글, 지금 건물과 같은 레이어 종류(fill-extrusion), 투명도 줄이기면 불투명, 모형이 없으면 육면체 그대로(LOD0),
 * 보이기(덩어리 3D + 계획, 테두리 계획 2D·3D), 라벨 = 가장 높은 동, 숨길 지금 건물, 불러오기(목록 한 번·사업 파일은 부를 때만), 판정에 쓰지 않음(D171).
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import type { MassingFile } from '../src/data/massing';
import { massingRecords } from './helpers/dataCounts';
import { FUTURE_STYLE } from '../src/config/mapStyles';
import { buildingLayers } from '../src/features/map/three/layers';
import {
  MASSING_COPY,
  bboxInView,
  boxFilterExcluding,
  loadMassingFile,
  loadMassingIndex,
  massingCollection,
  massingHiddenIds,
  massingLayers,
  massingPopupText,
  massingRequestLog,
  massingVisibility,
  resetMassingCache,
  tallestBuilding,
} from '../src/features/map/future/massing';

const ROOT = path.resolve(__dirname, '..');
const fixture = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'future-view', 'out', 'massing', 'fixture-view-a.fixture.json'), 'utf8')) as MassingFile;

beforeEach(() => resetMassingCache());

describe('P60 계획 모형 화면 규칙', () => {
  it('동 누름 글: "101동 · 약 49층 (고시)" / (조감도로 어림) / (층수 자료 없음), 저층부 위 탑은 꼭대기 층', () => {
    // P61-1 2-2: 화면 이름은 label("101" → "101동"), 기록 안 id는 쓰지 않는다
    expect(massingPopupText({ part: 'tower', label: '101', floors: 49, base_floors: 0, floors_source: 'notice' })).toBe('101동 · 약 49층 (고시)');
    expect(massingPopupText({ part: 'tower', label: '102', floors: 28, base_floors: 0, floors_source: 'rendering_estimate' })).toBe('102동 · 약 28층 (조감도로 어림)');
    expect(massingPopupText({ part: 'tower', label: '103', floors: 35, base_floors: 0, floors_source: 'unknown' })).toBe('103동 · 약 35층 (층수 자료 없음)');
    expect(massingPopupText({ part: 'tower', label: '104', floors: 20, base_floors: 2, floors_source: 'rendering_estimate' })).toBe('104동 · 약 22층 (조감도로 어림)');
  });
  it('지금 건물 3D와 같은 레이어 종류(fill-extrusion, 같은 조명), 계획 색 반투명 · 투명도 줄이기면 불투명, 바닥 테두리 실선', () => {
    const bld = buildingLayers('1168010100', null).find((l) => l.type === 'fill-extrusion')!;
    const [fill, line] = massingLayers(false) as unknown as { type: string; paint: Record<string, unknown> }[];
    expect(fill!.type).toBe(bld.type);
    expect(fill!.paint).toMatchObject({ 'fill-extrusion-color': FUTURE_STYLE.fill, 'fill-extrusion-opacity': FUTURE_STYLE.fillOpacity, 'fill-extrusion-height': ['get', 'height'], 'fill-extrusion-base': ['get', 'base_height'] });
    expect((massingLayers(true)[0] as unknown as { paint: Record<string, unknown> }).paint['fill-extrusion-opacity']).toBe(1);
    expect(line!.type).toBe('line');
    expect(line!.paint['line-dasharray']).toBeUndefined();
  });
  it('모형이 없으면 육면체 그대로(LOD0 — 필터 없음), 있으면 그 사업만 육면체에서 뺀다', () => {
    expect(boxFilterExcluding([])).toBeNull();
    expect(boxFilterExcluding(['b', 'a'])).toEqual(['!', ['in', ['get', 'project_id'], ['literal', ['a', 'b']]]]);
  });
  it('보이기: 덩어리 = 3D + 계획, 테두리 = 계획(2D·3D), 지금 보기는 없음', () => {
    expect(massingVisibility(true, true)).toEqual({ fill: true, line: true });
    expect(massingVisibility(true, false)).toEqual({ fill: false, line: true });
    expect(massingVisibility(false, true)).toEqual({ fill: false, line: false });
  });
  it('"계획 최고 n층" 라벨 자리 = 가장 높은 동(가상 예시: 101동 35층)', () => {
    const t = tallestBuilding(fixture)!;
    expect(t).toMatchObject({ id: '101', floors: 35 });
    const f101 = fixture.features.find((f) => f.properties.id === '101')!.geometry.coordinates[0]!;
    expect(t.at[0]).toBeGreaterThan(Math.min(...f101.map((q) => q[0]!)));
    expect(t.at[0]).toBeLessThan(Math.max(...f101.map((q) => q[0]!)));
  });
  it('숨길 지금 건물 = 받은 모형 hide_existing 합, 소스 = 동 모두', () => {
    expect(massingHiddenIds([{ hide_existing: ['b2', 'b1'] }, { hide_existing: ['b1'] }])).toEqual(['b1', 'b2']);
    expect(massingCollection([fixture]).features).toHaveLength(4);
  });
  it('화면에 들어왔는지: 상자 겹침', () => {
    expect(bboxInView(fixture.bbox, { west: 127.03, south: 37.5, east: 127.035, north: 37.51 })).toBe(true);
    expect(bboxInView(fixture.bbox, { west: 127.05, south: 37.5, east: 127.06, north: 37.51 })).toBe(false);
  });
  it('불러오기: 목록 한 번, 사업 파일은 부를 때만(실제 주소, 가상 예시 모드 꺼짐)', async () => {
    const calls: string[] = [];
    const f = async (u: string) => (calls.push(u), { ok: true, json: async () => (u.endsWith('index.json') ? { projects: [] } : { ...fixture, project: 'x' }) });
    await loadMassingIndex(f);
    await loadMassingIndex(f);
    expect(calls).toEqual(['/data/massing/index.json']);
    expect(await loadMassingFile('x', f)).not.toBeNull();
    expect(await loadMassingFile('y', f)).toBeNull(); // project가 다르면 버림
    expect(massingRequestLog).toEqual(['/data/massing/index.json', '/data/massing/x.json', '/data/massing/y.json']);
  });
  it('저장소: 실제 모형은 은마 하나(P60-2), 한양7차는 모형이 없어 육면체 그대로(LOD0)', () => {
    const ix = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'massing', 'index.json'), 'utf8')) as { projects: { project: string; lod: number }[] };
    // P63-0 §5 모형 수를 박지 않음 — 목록 파일 = 사람이 쓴 모형 기록(P61-2 기준 은마·도곡개포한신, 둘 다 LOD1.5)
    expect(ix.projects.map((p) => [p.project, p.lod])).toEqual(massingRecords());
    expect(massingRecords().map(([id]) => id)).toContain('daechi-eunma');
    expect(ix.projects.some((p) => p.project === 'apgujeong-6-1-hanyang7')).toBe(false);
  });
  it('카드 문구', () => {
    expect(MASSING_COPY.cardNote).toBe('계획 도면을 보고 만든 추정 모형이에요. 실제와 다를 수 있어요.');
    expect(MASSING_COPY.badge).toBe('추정·확인 전');
  });
  it('판정·충족률·개수 세기 코드는 모형을 읽지 않는다(D171)', () => {
    for (const f of ['src/engine/fit.ts', 'src/engine/fitCoverage.ts', 'src/domain/countData.ts', 'src/domain/linkCount.ts'])
      expect(fs.readFileSync(path.join(ROOT, f), 'utf8'), f).not.toMatch(/massing/i);
  });
  it('가상 예시 모형 크기(gzip 30KB 이하 기준의 시험)', () => {
    expect(fs.statSync(path.join(ROOT, 'tests', 'fixtures', 'future-view', 'out', 'massing', 'fixture-view-a.fixture.json')).size).toBeLessThan(30 * 1024);
  });
});
