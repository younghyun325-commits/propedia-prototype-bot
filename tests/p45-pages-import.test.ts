/**
 * P45 C-1(D106·D107) import:pages — 작은 가짜 원본 폴더(tests/fixtures/p45-pages)로:
 * 가리키는 쪽만 복사, 계획서·보도자료 제외, 원본에 없는 쪽 missing_in_origin, 상한 넘음 too_large, 바이트·sha256 같음, 두 번 돌려 같음.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { importPages } from '../scripts/import-pages';
import { pageFileName, planPages, referencedPages, walkRefs } from '../scripts/pages/plan';

const FIX = path.join(process.cwd(), 'tests', 'fixtures', 'p45-pages');
const ORIGIN = path.join(FIX, 'origin');
const GOSI = path.join(FIX, 'gosi.json');
const sha = (f: string) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const dirs: string[] = [];
const outDir = () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'p45-pages-'));
  dirs.push(d);
  return path.join(d, 'pages');
};
afterEach(() => {
  for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});

const run = (out: string, maxFileBytes?: number) =>
  importPages({ originDir: ORIGIN, sourceLabel: 'fixture abc', gosiFile: GOSI, refFiles: [], outDir: out, ...(maxFileBytes ? { maxFileBytes } : {}) });

describe('P45 import:pages', () => {
  it('가리키는 쪽만 복사하고(원본에 있지만 가리키지 않는 D1 3쪽은 안 함) 계획서·보도자료는 건너뛴다', () => {
    const out = outDir();
    const m = run(out);
    expect(m.pages.map((p) => `${p.doc_id}:${p.page}`)).toEqual(['D1:1', 'D1:2']);
    expect(fs.existsSync(path.join(out, 'D1', 'p003.jpg'))).toBe(false);
    expect(fs.existsSync(path.join(out, 'D2'))).toBe(false);
    expect(fs.existsSync(path.join(out, 'D8'))).toBe(false);
    expect(m.skipped).toEqual([
      { doc_id: 'D2', page: 12, reason: 'plan' },
      { doc_id: 'D8', page: 5, reason: 'press' },
      { doc_id: 'D9', page: 12, reason: 'missing_in_origin' },
    ]);
    expect(m.excluded_docs).toEqual([
      { doc_id: 'D2', doc_kind: 'plan', source_url: 'https://example.invalid/plan' },
      { doc_id: 'D8', doc_kind: 'press', source_url: null },
    ]);
    expect(m.rule).toBe('D106');
    expect(m.source).toBe('fixture abc');
  });

  it('바이트·sha256이 원본과 같다(가공 없음)', () => {
    const out = outDir();
    const m = run(out);
    for (const p of m.pages) {
      const src = path.join(ORIGIN, 'public', 'pages', p.doc_id, pageFileName(p.page));
      const dst = path.join(out, p.doc_id, pageFileName(p.page));
      expect(fs.readFileSync(dst).equals(fs.readFileSync(src))).toBe(true);
      expect(p.sha256).toBe(sha(src));
      expect(p.bytes).toBe(fs.statSync(src).size);
      expect(p.path).toBe(`/data/pages/${p.doc_id}/${pageFileName(p.page)}`);
    }
  });

  it('파일 하나가 상한을 넘으면 복사하지 않고 too_large', () => {
    const out = outDir();
    const m = run(out, 40);
    expect(m.pages.map((p) => `${p.doc_id}:${p.page}`)).toEqual(['D1:1']);
    expect(m.skipped).toContainEqual({ doc_id: 'D1', page: 2, reason: 'too_large' });
    expect(fs.existsSync(path.join(out, 'D1', 'p002.jpg'))).toBe(false);
  });

  it('두 번 돌려 결과가 같다(실행 시각 없음)', () => {
    const out = outDir();
    run(out);
    const a = fs.readFileSync(path.join(out, 'manifest.json'), 'utf8');
    run(out);
    expect(fs.readFileSync(path.join(out, 'manifest.json'), 'utf8')).toBe(a);
    expect(a).not.toMatch(/generated_at|\d{4}-\d{2}-\d{2}T/);
  });

  it('목록 밖 옛 파일은 지운다', () => {
    const out = outDir();
    fs.mkdirSync(path.join(out, 'D7'), { recursive: true });
    fs.writeFileSync(path.join(out, 'D7', 'p009.jpg'), 'old');
    run(out);
    expect(fs.existsSync(path.join(out, 'D7'))).toBe(false);
  });

  it('합계 상한을 넘으면 아무것도 쓰지 않는다', () => {
    const out = outDir();
    expect(() => importPages({ originDir: ORIGIN, sourceLabel: 'x', gosiFile: GOSI, refFiles: [], outDir: out, maxTotalBytes: 10 })).toThrow(/상한/);
    expect(fs.existsSync(out)).toBe(false);
  });

  it('가리키는 쪽: 항목·사업 사실·기한 + 다른 자료 안 {doc_id, pdf_page}', () => {
    const g = JSON.parse(fs.readFileSync(GOSI, 'utf8'));
    const refs = referencedPages(g, [{ items: [{ source: { doc_id: 'D9', pdf_page: 3 } }] }]);
    expect(refs.map((r) => `${r.doc_id}:${r.page}`)).toEqual(['D1:1', 'D1:2', 'D2:12', 'D8:5', 'D9:3', 'D9:12']);
    expect(walkRefs({ a: { doc_id: 'D1', pdf_page: null } })).toEqual([]);
    const p = planPages(g, [{ doc_id: 'DX', page: 1 }], () => ({ bytes: 1 }));
    expect(p.skipped).toEqual([{ doc_id: 'DX', page: 1, reason: 'unknown_doc' }]);
  });
});
