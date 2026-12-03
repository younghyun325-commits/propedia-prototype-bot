/**
 * P45 C-1 실제 public/data/pages/manifest.json: 파일마다 있음·sha256 맞음, 대상 문서 종류만, 합계 12MB 이하,
 * MCP 함수 includeFiles 패턴에 걸리지 않음(함수 크기 변화 0).
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MAX_PAGE_BYTES, MAX_TOTAL_BYTES, PAGE_IMAGE_KINDS, PAGE_IMAGE_EXCLUDED_KINDS, type PagesManifest } from '../scripts/pages/plan';

const ROOT = process.cwd();
const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'pages', 'manifest.json'), 'utf8')) as PagesManifest;
const gosi = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'gangnam', 'gosi.json'), 'utf8')) as { documents: { doc_id: string; doc_kind: string }[] };
const kind = new Map(gosi.documents.map((d) => [d.doc_id, d.doc_kind]));

describe('P45 원문 쪽 이미지 manifest', () => {
  it('원본 이름표·규칙', () => {
    expect(m.rule).toBe('D106');
    expect(m.source).toMatch(/^propedia-pretotype-main [0-9a-f]{40}$/);
  });

  it('파일마다 있고 크기·sha256이 맞다', () => {
    expect(m.pages.length).toBeGreaterThan(0);
    for (const p of m.pages) {
      const f = path.join(ROOT, 'public', p.path.replace(/^\//, ''));
      const buf = fs.readFileSync(f);
      expect(buf.length, p.path).toBe(p.bytes);
      expect(createHash('sha256').update(buf).digest('hex'), p.path).toBe(p.sha256);
      expect(p.bytes).toBeLessThanOrEqual(MAX_PAGE_BYTES);
      expect(p.path).toBe(`/data/pages/${p.doc_id}/p${String(p.page).padStart(3, '0')}.jpg`);
    }
  });

  it('대상 문서 종류(고시·공고 원문)만, 계획서·보도자료는 skipped와 excluded_docs에만', () => {
    for (const p of m.pages) expect(PAGE_IMAGE_KINDS).toContain(kind.get(p.doc_id));
    for (const s of m.skipped.filter((x) => x.reason === 'plan' || x.reason === 'press')) expect(kind.get(s.doc_id)).toBe(s.reason);
    expect(m.excluded_docs.map((d) => d.doc_id).sort()).toEqual(gosi.documents.filter((d) => PAGE_IMAGE_EXCLUDED_KINDS.includes(d.doc_kind)).map((d) => d.doc_id).sort());
  });

  it('폴더에는 manifest와 목록 파일만, 합계 12MB 이하', () => {
    const dir = path.join(ROOT, 'public', 'data', 'pages');
    const files: string[] = [];
    const walk = (d: string) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        if (e.isDirectory()) walk(path.join(d, e.name));
        else files.push(path.relative(dir, path.join(d, e.name)).split(path.sep).join('/'));
      }
    };
    walk(dir);
    expect(files.sort()).toEqual(['manifest.json', ...m.pages.map((p) => p.path.replace('/data/pages/', ''))].sort());
    expect(m.pages.reduce((s, p) => s + p.bytes, 0)).toBeLessThanOrEqual(MAX_TOTAL_BYTES);
  });

  it('MCP 함수 includeFiles 패턴(public/data/{*.json,products/*.json,gangnam/*.json,massing/index.json})에 걸리지 않는다', () => {
    const v = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')) as { functions: Record<string, { includeFiles: string }> };
    const pat = v.functions['api/mcp.ts']!.includeFiles;
    // P60-2 D233: 계획 모형 목록 파일 하나(massing/index.json)를 더함
    // DS10 S4(D531): 단지별 사실 파일 gangnam/complex-facts/*.json을 더함(쪽 이미지는 여전히 밖)
    expect(pat).toBe('public/data/{*.json,products/*.json,gangnam/*.json,gangnam/complex-facts/*.json,massing/index.json}');
    // 한 단계 아래는 products·gangnam·massing/index.json만 — pages/ 아래 파일·pages/manifest.json은 들어가지 않는다
    const re = /^public\/data\/(?:[^/]+\.json|products\/[^/]+\.json|gangnam\/[^/]+\.json|massing\/index\.json)$/;
    expect(re.test('public/data/pages/manifest.json')).toBe(false);
    for (const p of m.pages) expect(re.test(`public${p.path}`)).toBe(false);
  });
});
