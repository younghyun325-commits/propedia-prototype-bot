/**
 * P15 A: S15~S17 이름, 다음 버튼 문구, 지도 기준일 요약 파일, 첫 화면 JS 상한 검사.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { getScreen, nextButtonLabel } from '../src/screens';
import { s13NextLabel } from '../src/pages/analyze/S13Favorites';
import { S14_NEXT_LABEL } from '../src/pages/analyze/S14FavoritesPage';
import { NOT_READY_SCREENS } from '../src/engine/flow';
import { snapshotSummary } from '../scripts/map/snapshot-summary';
import { FIRST_SCREEN_JS_BUDGET_KB, firstScreenJs, staticImports } from '../scripts/check-dist';
import { MapSnapshotSummarySchema } from '../src/data/mapData';

describe('A-1·A-2 화면 이름과 다음 버튼', () => {
  it('S15 중개사무소 찾기·S16 통화 준비·S17 통화 기록(P18에서 엶)', () => {
    expect(['S15', 'S16', 'S17'].map((id) => getScreen(id as 'S15').navLabel)).toEqual([
      '중개사무소 찾기',
      '통화 준비',
      '통화 기록',
    ]);
    // P18: 준비 중 화면 없음
    expect(NOT_READY_SCREENS).toEqual([]);
  });
  it('S13 "다음 · 즐겨찾기 정리 (n개)", S14 "다음 · 중개사무소 찾기"', () => {
    expect(s13NextLabel(0)).toBe('다음 · 즐겨찾기 정리 (0개)');
    expect(s13NextLabel(12)).toBe('다음 · 즐겨찾기 정리 (12개)');
    expect(S14_NEXT_LABEL).toBe('다음 · 중개사무소 찾기');
    expect(S14_NEXT_LABEL).toBe(nextButtonLabel(getScreen('S15')));
  });
});

describe('A-3 지도 기준일 요약', () => {
  it('snapshot-summary.json = SNAPSHOT.json의 {origin_commit, exported_at, as_of}', () => {
    const dir = path.resolve(__dirname, '../public/data/map');
    const snap = JSON.parse(fs.readFileSync(path.join(dir, 'SNAPSHOT.json'), 'utf8'));
    const sum = MapSnapshotSummarySchema.strict().parse(
      JSON.parse(fs.readFileSync(path.join(dir, 'snapshot-summary.json'), 'utf8')),
    );
    expect(sum).toEqual(snapshotSummary(snap));
    expect(Object.keys(sum)).toEqual(['origin_commit', 'exported_at', 'as_of']);
    expect(fs.statSync(path.join(dir, 'snapshot-summary.json')).size).toBeLessThan(500);
  });
});

describe('A-4 첫 화면 JS 상한', () => {
  it('정적 import만 따라가고 동적 import는 뺀다', () => {
    const code = `import{a as b}from"./x.js";import"./y.js";export{c}from"./z.js";const l=()=>import("./lazy.js");`;
    expect(staticImports(code).sort()).toEqual(['./x.js', './y.js', './z.js']);
  });
  it('index.html 엔트리부터 gzip 합계', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'p15-dist-'));
    fs.mkdirSync(path.join(dir, 'assets'));
    fs.writeFileSync(
      path.join(dir, 'index.html'),
      '<script type="module" crossorigin src="/assets/index.js"></script>',
    );
    const a = 'import{x}from"./dep.js";const l=()=>import("./lazy.js");console.log(x)';
    const b = 'export const x=1;'.repeat(50);
    fs.writeFileSync(path.join(dir, 'assets', 'index.js'), a);
    fs.writeFileSync(path.join(dir, 'assets', 'dep.js'), b);
    fs.writeFileSync(path.join(dir, 'assets', 'lazy.js'), 'x'.repeat(10000));
    const r = firstScreenJs(dir);
    expect(r.files.map((f) => f.file).sort()).toEqual(['assets/dep.js', 'assets/index.js']);
    expect(r.gzipTotal).toBe(
      zlib.gzipSync(a, { level: 9 }).length + zlib.gzipSync(b, { level: 9 }).length,
    );
    expect(FIRST_SCREEN_JS_BUDGET_KB).toBe(90.7); // P18 A: 250 → 200KB, A01 F-5: 새 `/` 기준 113.66KB, A13(D374) 102.8KB, DS8(D524) 90.7KB(DS9도 유지)
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
