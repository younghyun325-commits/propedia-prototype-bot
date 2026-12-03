/**
 * DS5-4 A 정비사업 — 단계 표(원자료 단계 이름 전부 · 순서), 원자료 지번 읽기, 단지 ↔ 사업 잇기(경계 안·지번 일치·이름만 비슷하면 안 잇기·
 * 새로 지은 단지 빼기·둘 이상이면 잇지 않음), 근처 사업(1km · 최대 3 · 가까운 순), 결과 파일·사실·공식 링크.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { MultiPolygon } from 'geojson';
import { REDEV_BAR, REDEV_STAGES, stageBySource } from '../../src/domain/redevelopmentStages';
import { excelDate, linkProjects, pnusOf, projectsOf, sheetAsOf, REDEV_RULE, type ZoneIn } from '../../scripts/redev/compute';
import { RedevFileSchema, type RedevProject } from '../../src/data/redev';
import { isOfficialUrl } from '../../src/domain/officialUrl';
import { dongCodeOf } from '../../src/domain/dongNames';

const ROOT = path.resolve(__dirname, '../..');
const read = <T>(rel: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')) as T;

describe('DS5-4 단계 표', () => {
  it('막대는 8칸, 단계 표 순서(막대 칸)는 줄어들지 않는다', () => {
    expect(REDEV_BAR).toHaveLength(8);
    const bars = REDEV_STAGES.map((s) => s.bar);
    for (let i = 1; i < bars.length; i++) expect(bars[i]!).toBeGreaterThanOrEqual(bars[i - 1]!);
    expect(new Set(REDEV_STAGES.map((s) => s.code)).size).toBe(REDEV_STAGES.length);
  });
  it('결과 파일의 원자료 단계 이름은 모두 표에 있다', () => {
    const f = RedevFileSchema.parse(read('data-src/derived/redev-projects.json'));
    for (const p of f.projects) if (p.stage_source) expect(stageBySource(p.stage_source), p.stage_source).not.toBeNull();
  });
  it('표에 없는 단계 이름이 나오면 unknownStages로 알린다(build:redev가 실패)', () => {
    const r = projectsOf([{ C: '강남구', D: '가상', E: '역삼동1', I: '공동주택재건축', J: '해제검토' }], { dongCode: dongCodeOf, gis: () => null, zones: [] });
    expect(r.unknownStages).toEqual(['해제검토']);
  });
  it('날짜가 없으면 단계 확인 불가(stage_known false)', () => {
    const r = projectsOf([{ C: '강남구', D: '가상', E: '역삼동1', I: '공동주택재건축', J: '조합설립' }], { dongCode: dongCodeOf, gis: () => null, zones: [] });
    expect(r.projects[0]!.stage_known).toBe(false);
    const r2 = projectsOf([{ C: '강남구', D: '가상', E: '역삼동1', I: '공동주택재건축', J: '조합설립', O: '45191' }], { dongCode: dongCodeOf, gis: () => null, zones: [] });
    expect(r2.projects[0]!.stage_known).toBe(true);
    expect(r2.projects[0]!.stage_date).toBe('2023-09-22');
  });
  it('강남구 밖 줄은 뺀다', () => {
    expect(projectsOf([{ C: '서초구', D: 'x', E: '반포동1', J: '조합설립' }], { dongCode: dongCodeOf, gis: () => null, zones: [] }).projects).toEqual([]);
  });
});

describe('DS5-4 원자료 읽기', () => {
  it('엑셀 날짜·시트 기준 달', () => {
    expect(excelDate('45191')).toBe('2023-09-22');
    expect(excelDate('')).toBeNull();
    expect(sheetAsOf('`26.6월말 기준_재개발, 재건축 추진현황')).toBe('2026-06-30');
  });
  it('지번 → PNU(동 이름 이어 쓰기 · 외n · 강남구 밖 동 버림)', () => {
    expect(pnusOf('개포동187', dongCodeOf)).toEqual(['1168010300101870000']);
    expect(pnusOf('청담동65,삼성동53-2', dongCodeOf)).toEqual(['1168010400100650000', '1168010500100530002']);
    expect(pnusOf('반포동591-1외5', dongCodeOf)).toEqual([]);
  });
});

const proj = (id: string, over: Partial<RedevProject> = {}): RedevProject => ({
  id,
  name: id,
  kind: '재건축',
  type_source: '공동주택재건축',
  stage_source: '조합설립',
  stage_code: 'union',
  stage_date: '2023-09-22',
  stage_known: true,
  jibun_text: '',
  pnus: [],
  point: null,
  point_basis: null,
  zone_id: null,
  official_url: null,
  ...over,
});
const zoneSq = (x: number, y: number, d: number): ZoneIn => ({ id: 'z', official_url: null, geometry: { type: 'MultiPolygon', coordinates: [[[[x, y], [x + d, y], [x + d, y + d], [x, y + d], [x, y]]]] } as MultiPolygon });

describe('DS5-4 단지 ↔ 사업 잇기', () => {
  it('지번(PNU)이 같을 때만 잇고, 이름만 비슷하면 잇지 않는다', () => {
    const r = linkProjects([proj('p', { name: '은마아파트', pnus: ['A'] })], [
      { id: 'c1', pnus: ['A'], point: null },
      { id: 'c2', pnus: ['B'], point: null },
    ], []);
    expect(r.self).toEqual({ c1: 'p' });
  });
  it('구역 경계가 있으면 경계 안 단지만(지번이 같아도 밖이면 안 이음)', () => {
    const z = zoneSq(127.0, 37.5, 0.01);
    const r = linkProjects([proj('p', { pnus: ['A'], point: { lng: 127.005, lat: 37.505 }, point_basis: 'gis_center' })], [
      { id: 'in', pnus: [], point: { lng: 127.002, lat: 37.502 } },
      { id: 'out', pnus: ['A'], point: { lng: 127.05, lat: 37.55 } },
    ], [z]);
    expect(r.self).toEqual({ in: 'p' });
    expect(r.projects[0]!.zone_id).toBe('z');
  });
  it('사업 단계 날짜보다 나중에 사용승인된 단지(그 사업으로 새로 지은 단지)는 잇지 않는다', () => {
    const r = linkProjects([proj('p', { pnus: ['A'], stage_date: '2024-02-06' })], [{ id: 'new', pnus: ['A'], point: null, approved: '2026-03-01' }], []);
    expect(r.self).toEqual({});
  });
  it('한 단지에 사업이 둘이면 잇지 않고 ambiguous', () => {
    const r = linkProjects([proj('p1', { pnus: ['A'] }), proj('p2', { pnus: ['A'] })], [{ id: 'c', pnus: ['A'], point: null }], []);
    expect(r.self).toEqual({});
    expect(r.ambiguous).toEqual([{ cx_id: 'c', projects: ['p1', 'p2'] }]);
  });
  it('근처 사업: 직선 1km 안 · 가까운 순 · 최대 3개 · 이 단지의 사업은 뺌', () => {
    const at = (m: number) => ({ lng: 127.0 + m / 88300, lat: 37.5 });
    const ps = [proj('self', { pnus: ['A'], point: at(0) }), proj('d900', { point: at(900) }), proj('d200', { point: at(200) }), proj('d500', { point: at(500) }), proj('d700', { point: at(700) }), proj('d1200', { point: at(1200) })];
    const r = linkProjects(ps, [{ id: 'c', pnus: ['A'], point: at(0) }], []);
    expect(r.near['c']!.map((n) => n.id)).toEqual(['d200', 'd500', 'd700']);
    expect(r.near['c']!.every((n) => n.m <= REDEV_RULE.nearM)).toBe(true);
  });
});

describe('DS5-4 결과 파일·공식 링크', () => {
  const f = RedevFileSchema.parse(read('data-src/derived/redev-projects.json'));
  it('출처·이용허락·기준 달이 있다', () => {
    expect(f.source.dataset_id).toBe('OA-22856');
    expect(f.source.license).toBe('이용허락범위 제한 없음');
    expect(f.source.as_of).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  it('은마 = 이 단지의 사업(구역 경계 · 건축 심의)', () => {
    const p = f.projects.find((x) => x.id === f.self['kapt:A13583507']);
    expect(p?.name).toBe('은마아파트');
    expect(p?.zone_id).toBe('daechi-eunma');
    expect(p?.stage_code).toBe('design_review');
  });
  it('공식 링크 허용 목록: https + .go.kr만', () => {
    expect(isOfficialUrl('https://cleanup.seoul.go.kr/cafe/x')).toBe(true);
    expect(isOfficialUrl('https://www.eum.go.kr/web')).toBe(true);
    expect(isOfficialUrl('http://cleanup.seoul.go.kr/')).toBe(false);
    expect(isOfficialUrl('https://cafe.naver.com/eunma')).toBe(false);
    expect(isOfficialUrl('https://news.example.com/go.kr')).toBe(false);
    for (const p of f.projects) if (p.official_url) expect(isOfficialUrl(p.official_url), p.official_url).toBe(true);
    const geo = read<{ features: { properties: { url: string | null } }[] }>('public/data/gangnam/redev/projects.geojson');
    for (const g of geo.features) if (g.properties.url) expect(isOfficialUrl(g.properties.url)).toBe(true);
  });
  it('사실 redev.self·redev.near는 마스터 배지와 같다', () => {
    const m = read<{ complexes: { cx_id: string; url_id: string; summary: { redev_badge?: { kind: string; stage: string | null } } }[] }>('public/data/gangnam/complex-master.json').complexes;
    const withBadge = m.filter((c) => c.summary.redev_badge);
    expect(withBadge.length).toBe(Object.keys(f.self).length);
    for (const c of withBadge) expect(f.self[c.cx_id], c.cx_id).toBeDefined();
  });
});
