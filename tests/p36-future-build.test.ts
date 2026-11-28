// P36 D 미래 자료 빌드: 결과 모양, height_basis 두 값, 높이 = 층수 × 규칙값, rights_hold, 건물 파일 없을 때 경고만, 사업 0개면 빈 결과
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { FUTURE_HEIGHT_BASES } from '../src/data/future';
import { demolishCandidates, futureBuildingsGeojson, futureProjectsFile, heightOf, type ExistingBuilding } from '../scripts/future/build-core';
import { FUTURE_OUT, runFutureBuild } from '../scripts/future/build';
import { polygonsOf } from '../scripts/future/geo';
import { futurePaths, readValidateInput, todaySeoul } from '../scripts/future/io';
import { validateFuture } from '../scripts/future/validate';
import { FIXTURE_DIR, fixtureInput } from './helpers/futureFixture';
import { GosiFileSchema } from '../src/data/gosi';

const OPTS = { floorHeightM: 3, floorHeightVerified: false, h06Confirmed: false };
const S = 'fixture-sample.yaml';

describe('P36 future-projects.json·future-buildings.geojson', () => {
  const v = validateFuture(fixtureInput());
  it('사업마다 숫자(값·출처·쪽·원문 주소)·검토 상태·조감도 기록·자료 기준일', () => {
    const f = futureProjectsFile(v, OPTS);
    expect(f.counts).toEqual({ projects: 2, pending: 0, review_pending: 1, rights_hold: 0 });
    const s = f.projects.find((p) => p.id === 'fixture-sample')!;
    expect(s).toMatchObject({ precision: 'A', stage: '정비구역 지정·정비계획 결정', stage_index: 2, review: { status: '검토 전', by: null, on: null }, as_of: '2026-01-15', rights_hold: false });
    expect(s.numbers.max_floors).toEqual({ value: 35, source: 's1', page: 4, url: 'https://example.invalid/fixture/g-001' });
    expect(s.numbers.far_percent).toMatchObject({ value: 300, kind: '상한' });
    expect(s.numbers.height_m).toBeNull();
    expect(s.sources[0]).toMatchObject({ gosi_no: '가상 고시 제0000-001호' });
    expect(s.renderings).toEqual([
      expect.objectContaining({ id: 'fixture-r-1', rights: 'link_only', image: null, caption_note: '용역사가 그린 초안이라 실제와 다를 수 있어요' }),
    ]);
    expect(f.floor_height_rule).toEqual({ rule_key: 'future.floor_height_m', m: 3, verified: false });
  });
  it('A = 구역 하나, B = 동마다 하나, 높이 = 층수 × 규칙값(고시 높이가 없을 때)', () => {
    const errors: string[] = [];
    const g = futureBuildingsGeojson(v, OPTS, errors);
    expect(errors).toEqual([]);
    expect(g.features.map((x) => [x.properties.project_id, x.properties.building_id ?? '-', x.properties.floors, x.properties.height_m, x.properties.height_basis])).toEqual([
      ['fixture-dongs', 'd101', 20, 60, 'floors_x_rule'],
      ['fixture-dongs', 'd102', 15, 45, 'floors_x_rule'],
      ['fixture-sample', '-', 35, 105, 'floors_x_rule'],
    ]);
    for (const x of g.features) expect(x.properties.review_status).toMatch(/^검토 (전|끝)$/);
    // 좌표 소수 6자리
    const flat = JSON.stringify(g).match(/\d+\.\d+/g)!;
    for (const n of flat) expect(n.split('.')[1]!.length).toBeLessThanOrEqual(6);
    // 규칙 값이 바뀌면 높이도 바뀐다(코드에 층고 숫자를 쓰지 않음)
    expect(futureBuildingsGeojson(v, { ...OPTS, floorHeightM: 3.3 }, []).features.at(-1)!.properties.height_m).toBe(115.5);
    expect(fs.readFileSync(path.join(process.cwd(), 'scripts', 'future', 'build-core.ts'), 'utf8')).not.toMatch(/\*\s*3(\.0)?\b|3\.0/);
  });
  it('고시에 높이(m)가 있으면 gosi_m — height_basis는 두 값뿐', () => {
    const v2 = validateFuture(fixtureInput({ edit: { [S]: (t) => t.replace('height_m: null', 'height_m: { value: 120, source: s1, page: 4 }') } }));
    const a = futureBuildingsGeojson(v2, OPTS, []).features.find((x) => x.properties.project_id === 'fixture-sample')!;
    expect(a.properties).toMatchObject({ height_m: 120, height_basis: 'gosi_m', floors: 35 });
    expect([...FUTURE_HEIGHT_BASES]).toEqual(['gosi_m', 'floors_x_rule']);
    expect(heightOf(10, null, null)).toBeNull();
    const errors: string[] = [];
    futureBuildingsGeojson(v, { ...OPTS, floorHeightM: null }, errors);
    expect(errors.join('\n')).toMatch(/높이를 정할 수 없어요/);
  });
  it('공공누리 4유형 도형이면 H-06 확인 전까지 rights_hold', () => {
    const v4 = validateFuture(fixtureInput({ edit: { [S]: (t) => t.replace('rights: 고시 원문', 'rights: 공공누리 4유형') } }));
    expect(futureProjectsFile(v4, OPTS).projects.find((p) => p.id === 'fixture-sample')!.rights_hold).toBe(true);
    expect(futureProjectsFile(v4, { ...OPTS, h06Confirmed: true }).projects.find((p) => p.id === 'fixture-sample')!.rights_hold).toBe(false);
    expect(futureBuildingsGeojson(v4, OPTS, []).features.find((x) => x.properties.project_id === 'fixture-sample')!.properties.rights_hold).toBe(true);
  });
  it('자료 대기 사업은 결과에서 빼고 pending에 적는다', () => {
    const vp = validateFuture(fixtureInput({ edit: { [S]: (t) => t.replace('max_floors: { value: 35, source: s1, page: 4 }', 'max_floors: null') } }));
    const f = futureProjectsFile(vp, OPTS);
    expect(f.projects.map((p) => p.id)).toEqual(['fixture-dongs']);
    // P37: 자료 대기에 이름·도형 출처를 함께 남긴다(지금 지도 사업 카드의 "자료 준비 중" 한 줄)
    expect(f.pending).toEqual([{ id: 'fixture-sample', missing: ['최고 층수(envelope.max_floors)'], name: '가상 시험 단지 재건축', geometry_source: 's1' }]);
  });
});

describe('P36 철거 후보', () => {
  const zone = polygonsOf({ type: 'Polygon', coordinates: [[[127.056, 37.5], [127.0571, 37.5], [127.0571, 37.5009], [127.056, 37.5009], [127.056, 37.5]]] })!;
  const sq = (id: string, x0: number, y0: number, x1: number, y1: number, stale = false): ExistingBuilding => ({
    id,
    bjd: '1168010600',
    h: 30,
    floors: 10,
    approved_year: 1980,
    complex_id: null,
    stale,
    polys: polygonsOf({ type: 'Polygon', coordinates: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]] })!,
  });
  it('바닥 중심이 구역 안인 건물만, stale 제외, 경계에 걸친 건물(20~80%) 표시', () => {
    const c = demolishCandidates(zone, [
      sq('b-in', 127.0562, 37.5002, 127.0564, 37.5004),
      sq('b-edge', 127.0569, 37.5004, 127.0572, 37.5006), // 중심 127.05705 → 안, 약 2/3 걸침
      sq('b-out', 127.058, 37.5004, 127.0582, 37.5006),
      sq('b-stale', 127.0562, 37.5005, 127.0564, 37.5007, true),
    ]);
    expect(c.map((x) => [x.id, x.boundary])).toEqual([
      ['b-edge', true],
      ['b-in', false],
    ]);
    // P42d: 겹친 비율 이름이 inside_ratio(소수 셋째 자리)로 바뀌었다
    expect(c.find((x) => x.id === 'b-in')!.inside_ratio).toBe(1);
  });
});

describe('P36 future:build(임시 폴더)', () => {
  const copy = (root: string, from: string, to: string) => {
    fs.mkdirSync(path.dirname(path.join(root, to)), { recursive: true });
    fs.copyFileSync(from, path.join(root, to));
  };
  const setup = (withFixtures: boolean) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'p36-build-'));
    const cwd = process.cwd();
    for (const rel of ['public/data/map/base/gangnam.geojson', 'public/data/rules.json', 'data-src/release-gates.yaml', 'public/data/gangnam/gosi.json', 'public/data/map/feed.json'])
      copy(root, path.join(cwd, ...rel.split('/')), rel);
    const p = futurePaths(root);
    if (withFixtures) {
      for (const f of ['fixture-sample.yaml', 'fixture-dongs.yaml']) copy(root, path.join(FIXTURE_DIR, f), path.relative(root, path.join(p.futureDir, f)));
      for (const f of fs.readdirSync(path.join(FIXTURE_DIR, 'geometry'))) copy(root, path.join(FIXTURE_DIR, 'geometry', f), path.relative(root, path.join(p.futureDir, 'geometry', f)));
      copy(root, path.join(FIXTURE_DIR, 'gosi-inbox.yaml'), path.relative(root, p.inbox));
      copy(root, path.join(FIXTURE_DIR, 'renderings.yaml'), path.relative(root, p.renderings));
    }
    return root;
  };
  it('사업 0개면 빈 결과로 통과, gosi.json은 한 글자도 바뀌지 않는다', () => {
    const root = setup(false);
    try {
      const before = fs.readFileSync(FUTURE_OUT(root).gosi, 'utf8');
      const r = runFutureBuild(root, '2026-11-21');
      expect(r.ok).toBe(true);
      expect(JSON.parse(fs.readFileSync(FUTURE_OUT(root).projects, 'utf8'))).toMatchObject({ counts: { projects: 0 }, projects: [] });
      expect(JSON.parse(fs.readFileSync(FUTURE_OUT(root).buildings, 'utf8'))).toEqual({ type: 'FeatureCollection', features: [] });
      // P38: 커밋된 gosi.json에는 등록함 고시 3건(DI-)이 붙어 있다. 등록함이 없는 이 임시 폴더에서는 그 3건만 빠지고 원래 10건은 그대로
      const after = GosiFileSchema.parse(JSON.parse(fs.readFileSync(FUTURE_OUT(root).gosi, 'utf8')));
      expect(after.documents).toEqual(GosiFileSchema.parse(JSON.parse(before)).documents.filter((d) => d.origin !== 'inbox'));
      // 저장소에 커밋된 결과 = 지금 사업 파일을 검사한 결과(P63-0 §5 — 개수를 박지 않음. P61-2 기준 세움 3곳·자료 대기 1곳(모아타운)), 등록함 피드 3건
      const committed = JSON.parse(fs.readFileSync(FUTURE_OUT(process.cwd()).projects, 'utf8')) as { counts: unknown; projects: { id: string }[] };
      const repo = validateFuture(readValidateInput(futurePaths(process.cwd()), todaySeoul(), { buildings: false }));
      expect(committed).toMatchObject({ counts: { projects: repo.ready.length, pending: repo.pending.length } });
      expect(committed.projects.map((x) => x.id)).toEqual(repo.ready.map((x) => x.id));
      expect(repo.ready.length).toBeGreaterThanOrEqual(2);
      const feed = JSON.parse(fs.readFileSync(FUTURE_OUT(process.cwd()).inboxFeed, 'utf8')) as { items: unknown[] };
      expect(feed.items).toHaveLength(3);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
  it('가상 사업: 결과 2개 + 등록함 고시 피드, 건물 파일이 없으면 철거 후보는 경고만', () => {
    const root = setup(true);
    try {
      const r = runFutureBuild(root, '2026-11-21');
      expect(r.ok).toBe(true);
      expect(r.lines.join('\n')).toMatch(/철거 후보: 동별 건물 파일이 없어 계산하지 않았어요/);
      expect(JSON.parse(fs.readFileSync(FUTURE_OUT(root).projects, 'utf8')).counts.projects).toBe(2);
      expect(JSON.parse(fs.readFileSync(FUTURE_OUT(root).inboxFeed, 'utf8')).items).toHaveLength(2);
      // 다시 돌려도 같다
      const again = runFutureBuild(root, '2026-11-21');
      expect(again.lines.join('\n')).toMatch(/future-projects\.json 같음/);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
  it('출처 없는 숫자가 있으면 실패하고 파일을 쓰지 않는다', () => {
    const root = setup(true);
    try {
      const f = path.join(futurePaths(root).futureDir, S);
      fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('households: { value: 1200, source: s1, page: 5 }', 'households: { value: 1200, page: 5 }'));
      const r = runFutureBuild(root, '2026-11-21');
      expect(r.ok).toBe(false);
      expect(r.lines.join('\n')).toMatch(/출처\(source\)가 없어요/);
      expect(fs.existsSync(FUTURE_OUT(root).projects)).toBe(false);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});
