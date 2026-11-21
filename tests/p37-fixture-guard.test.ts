/**
 * P37 F 가상 예시 모드(화면 검사 전용) 막는 장치.
 * - 켜는 조건: mode review + VITE_FUTURE_FIXTURE=1만(배포·개발·테스트는 꺼짐), .env.review에만 값이 있다
 * - 가상 자료: 이름·고시 번호가 모두 "[가상]"으로 시작, A 1·B 1(동 3)·link_only 조감도 1·확인된 철거 3·검토 전 1·검토 끝 1
 * - 실제·가상 섞지 않음: 앱은 모드에 따라 한 벌의 주소만 읽는다(테스트 빌드는 실제 주소)
 * - check:dist: 가상 파일·"[가상]" 글자·가상 분기 표식이 dist에 있으면 잡는다
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { futureFixtureOn, FUTURE_FIXTURE_FILES, FUTURE_FIXTURE_SRC_DIR } from '../scripts/future/fixtureMode';
import { buildFixture, FIXTURE_PREFIX } from '../scripts/future/build-fixture';
import { checkDist, FUTURE_FIXTURE_NEEDLES } from '../scripts/check-dist';
import { FUTURE_URLS, futureFixtureMode, futureUrls } from '../src/features/map/future/ids';
import type { FutureProjectsFile } from '../src/data/future';

const ROOT = process.cwd();

describe('P37 F 가상 예시 모드 켜는 조건', () => {
  it('mode review + VITE_FUTURE_FIXTURE=1일 때만', () => {
    expect(futureFixtureOn('review', { VITE_FUTURE_FIXTURE: '1' })).toBe(true);
    expect(futureFixtureOn('production', { VITE_FUTURE_FIXTURE: '1' })).toBe(false);
    expect(futureFixtureOn('development', { VITE_FUTURE_FIXTURE: '1' })).toBe(false);
    expect(futureFixtureOn('review', {})).toBe(false);
    expect(futureFixtureOn('review', { VITE_FUTURE_FIXTURE: 'true' })).toBe(false);
  });
  it('값은 .env.review에만 있고 .env.production·.env에는 없다', () => {
    expect(fs.readFileSync(path.join(ROOT, '.env.review'), 'utf8')).toMatch(/^VITE_FUTURE_FIXTURE=1$/m);
    for (const f of ['.env', '.env.production', '.env.development'])
      if (fs.existsSync(path.join(ROOT, f))) expect(fs.readFileSync(path.join(ROOT, f), 'utf8')).not.toMatch(/VITE_FUTURE_FIXTURE/);
  });
  it('테스트 빌드(=배포와 같은 define false)는 실제 주소 한 벌만 읽는다', () => {
    expect(__FUTURE_FIXTURE__).toBe(false);
    expect(futureFixtureMode()).toBe(false);
    expect(futureUrls()).toEqual(FUTURE_URLS);
    for (const u of Object.values(futureUrls())) expect(u).not.toMatch(/fixture/);
  });
});

describe('P37 F 가상 자료', () => {
  const r = buildFixture(ROOT, '2026-11-21');
  const committed = JSON.parse(fs.readFileSync(path.join(ROOT, FUTURE_FIXTURE_SRC_DIR, FUTURE_FIXTURE_FILES[0]), 'utf8')) as FutureProjectsFile;
  it('빌드 통과, 커밋된 결과와 같다(npm run future:fixture)', () => {
    expect(r.ok, r.lines.join('\n')).toBe(true);
    expect(r.projects).toEqual(committed);
  });
  it('구성: A 1 · B 1(동 3) · link_only 조감도 1 · 확인된 철거 3 · 검토 전 1 · 검토 끝 1', () => {
    const ps = committed.projects;
    expect(ps.map((p) => p.precision).sort()).toEqual(['A', 'B']);
    expect(ps.find((p) => p.precision === 'B')!.heights.map((h) => h.building_id)).toEqual(['d101', 'd102', 'd103']);
    expect(ps.flatMap((p) => p.renderings).map((x) => x.rights)).toEqual(['link_only']);
    expect(ps.flatMap((p) => p.demolish)).toHaveLength(3);
    expect(ps.map((p) => p.review.status).sort()).toEqual(['검토 끝', '검토 전']);
  });
  it('이름·고시 번호·조감도 제목이 모두 "[가상]"으로 시작한다', () => {
    for (const p of committed.projects) {
      expect(p.name.startsWith(FIXTURE_PREFIX)).toBe(true);
      for (const s of p.sources) expect(s.title.startsWith(FIXTURE_PREFIX) && s.gosi_no!.startsWith(FIXTURE_PREFIX)).toBe(true);
      for (const x of p.renderings) expect(x.title.startsWith(FIXTURE_PREFIX)).toBe(true);
    }
  });
  it('가상 자료는 data-src/·public/에 없다', () => {
    const hit = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? hit(path.join(dir, e.name)) : /fixture-view|\.fixture\./.test(e.name) ? [path.join(dir, e.name)] : []));
    expect(hit(path.join(ROOT, 'data-src'))).toEqual([]);
    expect(hit(path.join(ROOT, 'public'))).toEqual([]);
    for (const f of ['data-src/manual/gosi-inbox.yaml', 'public/data/gangnam/future-projects.json'])
      expect(fs.readFileSync(path.join(ROOT, ...f.split('/')), 'utf8')).not.toContain(FIXTURE_PREFIX);
  });
});

describe('P37 F check:dist가 가상 자료를 잡는다', () => {
  const mk = (files: Record<string, string>) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'p37-dist-'));
    for (const [rel, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
      fs.writeFileSync(path.join(dir, rel), text);
    }
    return dir;
  };
  it('깨끗한 dist는 통과', () => {
    const d = mk({ 'index.html': '<html></html>', 'assets/a.js': 'const a = 1;' });
    expect(checkDist(d, { refLayers: true, buildingFiles: true })).toEqual([]);
  });
  it('가상 파일·"[가상]" 글자·가상 분기 표식이 있으면 실패', () => {
    const d = mk({
      'data/gangnam/future-projects.fixture.json': '{}',
      'assets/b.js': 'const n = "[가상] 시험 재건축 A";',
      'assets/c.js': 'const k = "propedia-review-real-future";',
    });
    const hits = checkDist(d, { refLayers: true, buildingFiles: true });
    expect(hits.some((h) => h.file.endsWith('future-projects.fixture.json') && /가상 예시/.test(h.why))).toBe(true);
    expect(hits.some((h) => h.needle === '[가상]')).toBe(true);
    expect(hits.some((h) => h.needle === 'propedia-review-real-future')).toBe(true);
    expect(FUTURE_FIXTURE_NEEDLES).toContain('VITE_FUTURE_FIXTURE');
  });
});
