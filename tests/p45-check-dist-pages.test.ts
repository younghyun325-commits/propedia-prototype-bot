/**
 * P45 C-2 check:dist: 옛 원본 주소(/pages/D…)는 계속 실패, /data/pages/는 manifest 안 파일만 통과.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { checkDist, checkPagesDir } from '../scripts/check-dist';

const made: string[] = [];
function dist(files: Record<string, string>): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'p45-dist-'));
  made.push(d);
  for (const [rel, body] of Object.entries(files)) {
    const f = path.join(d, ...rel.split('/'));
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, body);
  }
  return d;
}
afterEach(() => {
  for (const d of made.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});
const manifest = JSON.stringify({ source: 'x', rule: 'D106', pages: [{ doc_id: 'D1', page: 1, path: '/data/pages/D1/p001.jpg', bytes: 3, sha256: 'a' }], skipped: [], excluded_docs: [] });
const opts = { refLayers: true, buildingFiles: true };
const pageHits = (d: string) => checkDist(d, opts).filter((h) => h.needle === '/pages/D' || h.file.startsWith('data/pages'));

describe('P45 check:dist 원문 쪽 이미지', () => {
  it('옛 원본 주소 모양 /pages/D…는 계속 실패', () => {
    const d = dist({ 'assets/a.js': 'const u = "/pages/D1/p001.jpg"' });
    expect(pageHits(d).map((h) => h.needle)).toEqual(['/pages/D']);
  });

  it('새 경로 /data/pages/D…를 가리키는 글은 통과(manifest 안 파일)', () => {
    const d = dist({ 'assets/a.js': 'fetch("/data/pages/manifest.json"); "/data/pages/D1/p001.jpg"', 'data/pages/manifest.json': manifest, 'data/pages/D1/p001.jpg': 'jpg' });
    expect(pageHits(d)).toEqual([]);
  });

  it('manifest 밖 /data/pages/ 파일은 실패', () => {
    const d = dist({ 'data/pages/manifest.json': manifest, 'data/pages/D1/p001.jpg': 'jpg', 'data/pages/D2/p012.jpg': 'plan' });
    expect(checkPagesDir(d)).toEqual([{ file: 'data/pages/D2/p012.jpg', why: expect.stringContaining('manifest') }]);
  });

  it('manifest 없이 폴더만 있으면 실패, 폴더가 없으면 통과', () => {
    expect(checkPagesDir(dist({ 'data/pages/D1/p001.jpg': 'jpg' })).length).toBe(1);
    expect(checkPagesDir(dist({ 'index.html': '<html>' }))).toEqual([]);
  });

  it('옛 위치 파일(pages/D…)은 계속 실패, data/pages/D…는 파일 이름 규칙에 걸리지 않음', () => {
    const d = dist({ 'pages/D1/p001.jpg': 'jpg', 'data/pages/manifest.json': manifest, 'data/pages/D1/p001.jpg': 'jpg' });
    expect(checkDist(d, opts).map((h) => h.file.split(path.sep).join('/'))).toEqual(['pages/D1/p001.jpg']);
  });

  it('옛 주소와 새 주소가 한 파일에 같이 있으면 옛 주소 때문에 실패', () => {
    const d = dist({ 'assets/a.js': '"/data/pages/D1/p001.jpg" + "/pages/D2/p003.jpg"' });
    expect(pageHits(d).map((h) => h.needle)).toEqual(['/pages/D']);
  });
});
