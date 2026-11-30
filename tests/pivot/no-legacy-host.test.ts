/**
 * A01 C-1 (D269) 원본 운영 주소·프로젝트 이름이 코드(src/·api/·MCP 서버·scripts/·루트 설정)에 없어야 한다.
 * 사이트 주소는 PUBLIC_SITE_URL(서버, api/_lib/origin.ts)·VITE_PUBLIC_SITE_URL(브라우저, src/config/site.ts) 한 곳.
 * 예외는 원본 공개 기록을 설명하는 문서 생성기의 상수 파일 하나(scripts/review/legacyProject.ts)뿐이다.
 * docs/·CLAUDE.md 기록·테스트 기대값의 설명 글은 검사 밖.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PUBLIC_ORIGIN, getPublicOrigin, getPublicOriginInfo } from '../../api/_lib/origin';
import { DEV_PORT } from '../../api/_lib/ports';
import { getSiteUrl, siteUrlFrom } from '../../src/config/site';
import { LEGACY_PROD_ORIGIN, LEGACY_VERCEL_PROJECT } from '../../scripts/review/legacyProject';

const ROOT = path.resolve(__dirname, '..', '..');
const NEEDLE = 'propedia-prototype-mcp';
const ALLOWED = new Set([path.join('scripts', 'review', 'legacyProject.ts')]);

function walk(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', '.vite'].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx|js|mjs|cjs|json|html)$/.test(e.name)) out.push(p);
  }
  return out;
}

describe('A01 옛 운영 주소 없음', () => {
  it('src/·api/(MCP 묶음 포함)·scripts/·루트 설정에 원본 운영 주소·프로젝트 이름이 없다(예외 파일 하나)', () => {
    const files = [
      ...walk(path.join(ROOT, 'src')),
      ...walk(path.join(ROOT, 'api')),
      ...walk(path.join(ROOT, 'scripts')),
      ...['vite.config.ts', 'vercel.json', 'index.html', 'package.json'].map((f) => path.join(ROOT, f)).filter((f) => fs.existsSync(f)),
    ];
    expect(files.length).toBeGreaterThan(100);
    const hits = files.map((f) => path.relative(ROOT, f)).filter((rel) => !ALLOWED.has(rel) && fs.readFileSync(path.join(ROOT, rel), 'utf8').includes(NEEDLE));
    expect(hits).toEqual([]);
  });

  it('예외 파일은 설명용 상수만(원본 동결 기록)', () => {
    expect(LEGACY_VERCEL_PROJECT).toBe(NEEDLE);
    expect(LEGACY_PROD_ORIGIN.startsWith('https://')).toBe(true);
  });

  it('서버 기본값은 원본 운영 주소가 아니라 로컬 개발 주소(D270 포트), 설정이 있으면 PUBLIC_SITE_URL', () => {
    expect(DEFAULT_PUBLIC_ORIGIN).toBe(`http://localhost:${DEV_PORT}`);
    expect(getPublicOrigin('link', {})).toBe(DEFAULT_PUBLIC_ORIGIN);
    expect(getPublicOriginInfo('link', { PUBLIC_SITE_URL: 'https://site.example/' })).toEqual({ origin: 'https://site.example', source: 'PUBLIC_SITE_URL' });
    // 미리보기는 VERCEL_URL
    expect(getPublicOrigin('link', { VERCEL_URL: 'bot-git-x.vercel.app' })).toBe('https://bot-git-x.vercel.app');
    // 옛 이름은 읽지 않는다
    expect(getPublicOrigin('link', { PUBLIC_ORIGIN: 'https://old.example' } as never)).toBe(DEFAULT_PUBLIC_ORIGIN);
  });

  it('브라우저 getSiteUrl: VITE_PUBLIC_SITE_URL → 지금 창 origin, 원본 운영 주소로 대체하지 않음', () => {
    expect(siteUrlFrom('https://site.example/', 'http://localhost:5183')).toBe('https://site.example');
    expect(siteUrlFrom(undefined, 'http://localhost:5183')).toBe('http://localhost:5183');
    expect(siteUrlFrom('not-a-url', undefined)).toBe('');
    expect(getSiteUrl(undefined, 'https://preview.example')).toBe('https://preview.example');
  });
});
