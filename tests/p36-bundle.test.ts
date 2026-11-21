// P36 pdfjs-dist·zod 스키마(scripts/future) 코드는 앱 묶음에 들어가지 않는다. 배포 묶음에 PDF·가상 사업·고시 원본 경로가 없다
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkDist, type ChunkInfo } from '../scripts/check-dist';
import { findPdfsInDir } from '../scripts/check-dist-secrets';

const ROOT = process.cwd();
function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

describe('P36 앱 묶음', () => {
  it('src/는 scripts/future·pdfjs-dist를 import하지 않는다(타입 파일 src/data/future.ts만)', () => {
    const bad = walk(path.join(ROOT, 'src'))
      .filter((f) => /\.(ts|tsx)$/.test(f))
      .filter((f) => /from\s+['"][^'"]*(scripts\/future|pdfjs-dist)[^'"]*['"]|import\(\s*['"][^'"]*(scripts\/future|pdfjs-dist)/.test(fs.readFileSync(f, 'utf8')));
    expect(bad).toEqual([]);
    expect(fs.readFileSync(path.join(ROOT, 'src', 'data', 'future.ts'), 'utf8')).not.toMatch(/from 'zod'/);
  });
  it('빌드 결과(있으면): 어느 묶음에도 pdfjs-dist·scripts/future 모듈이 없다', () => {
    const report = path.join(ROOT, '.vite', 'chunk-report.json');
    if (!fs.existsSync(report)) return;
    const { chunks } = JSON.parse(fs.readFileSync(report, 'utf8')) as { chunks: ChunkInfo[] };
    const mods = chunks.flatMap((c) => c.modules);
    expect(mods.filter((m) => /pdfjs-dist|scripts\/future/.test(m))).toEqual([]);
  });
  it('pdfjs-dist는 개발 의존성(배포 런타임 아님)', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { dependencies: Record<string, string>; devDependencies: Record<string, string> };
    expect(pkg.dependencies['pdfjs-dist']).toBeUndefined();
    expect(pkg.devDependencies['pdfjs-dist']).toMatch(/^\d+\.\d+\.\d+$/);
  });
});

describe('P36 check:dist·check:secrets', () => {
  it('PDF·가상 사업·고시 원본 경로가 있으면 잡는다', () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'p36-dist-'));
    try {
      fs.mkdirSync(path.join(d, 'data'), { recursive: true });
      fs.writeFileSync(path.join(d, 'index.html'), '<!doctype html>');
      fs.writeFileSync(path.join(d, 'data', 'g.pdf'), '%PDF-1.4');
      fs.writeFileSync(path.join(d, 'data', 'x.json'), JSON.stringify({ id: 'fixture-sample', f: 'data-src/raw/gosi/a.pdf' }));
      const hits = checkDist(d, { refLayers: false, buildingFiles: false });
      expect(hits.map((h) => h.why)).toEqual(
        expect.arrayContaining(['고시 PDF 원본(data-src/raw/gosi, git·배포 제외)', '가상 미래 사업(테스트 전용)', '고시 PDF 원본 경로']),
      );
      expect(findPdfsInDir(d)).toEqual(['data/g.pdf']);
    } finally {
      fs.rmSync(d, { recursive: true, force: true });
    }
  });
});
