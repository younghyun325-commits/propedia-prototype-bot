/**
 * DS1 지키기: 화면이 새 부품을 아직 쓰지 않음(`/` 묶음 변화 0), `/dev/ui`는 개발 서버에서만(운영 빌드 check:dist가 막음),
 * ui.v2 스위치 기본값 모두 false·운영 빌드에서 ?ui=v2 무시, 새 UI 라이브러리 없음.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { FEATURES } from '../../src/config/features';
import { isUiV2, uiV2Attr } from '../../src/ui/uiV2';
import { FORBIDDEN_CONTENT } from '../../scripts/check-dist';
import { DEV_PATHS } from '../../src/router';

const ROOT = path.resolve(__dirname, '../..');
/** DS3에서 켠 주소(커밋마다 하나씩 늘어남 — 마지막 DS3-5 뒤 다섯) */
// DS4-5에서 '/list'를 켬
// DS6: 찜 `/watch`도 켬(D425)
// DS7: 확인 요청·결제·내 결과·요청 상세·보고서(끝이 '/'인 키는 그 아래 주소 — D434)
const DS3_ON: string[] = ['/', '/check/new', '/import', '/list', '/login', '/me', '/me/requests/', '/pay/', '/profile', '/report/', '/start', '/watch'].sort();
const SRC = path.join(ROOT, 'src');
function walk(dir: string): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(p);
  }
  return out;
}
const rel = (f: string) => path.relative(ROOT, f).replace(/\\/g, '/');
/** 파일이 import하는 상대 경로를 src 기준 경로로 */
function importsOf(file: string): string[] {
  const t = fs.readFileSync(file, 'utf8');
  const out: string[] = [];
  for (const m of t.matchAll(/(?:import|export)\s[^'"]*?from\s+['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"]+)['"]\s*\)|import\s+['"](\.[^'"]+)['"]/g)) {
    const spec = m[1] ?? m[2] ?? m[3]!;
    out.push(rel(path.resolve(path.dirname(file), spec)));
  }
  return out;
}

describe('DS1 기존 화면은 새 부품을 쓰지 않음(DS3 새 화면은 src/app/v2에만)', () => {
  it('src/ui·src/copy를 import하는 곳은 src/ui·src/copy·src/app/v2(DS3 새 화면)·/dev/ui 전시 페이지뿐', () => {
    const bad: string[] = [];
    for (const f of walk(SRC)) {
      const r = rel(f);
      if (r.startsWith('src/ui/') || r.startsWith('src/copy/') || r.startsWith('src/app/v2/') || r === 'src/pages/dev/UiGalleryPage.tsx') continue;
      for (const i of importsOf(f)) if (i.startsWith('src/ui/') || i.startsWith('src/copy/')) bad.push(`${r} → ${i}`);
    }
    expect(bad).toEqual([]);
  });
  it('새 UI 라이브러리 없음(dependencies에 UI 키트 이름 없음)', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { dependencies: Record<string, string>; devDependencies: Record<string, string> };
    const names = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
    for (const n of names) expect(n, n).not.toMatch(/^(@mui\/|@chakra-ui\/|antd$|@radix-ui\/|@headlessui\/|@mantine\/|styled-components$|@emotion\/|framer-motion$|@shadcn\/)/);
  });
});

describe('/dev/ui 개발 전용', () => {
  it('라우터: DEV_PATHS에 있고 devRoutes(import.meta.env.DEV) 안에서 지연 import', () => {
    expect(DEV_PATHS).toContain('/dev/ui');
    // DS9 P0(D526): 개발 라우트는 src/baseRoutes.tsx(router.tsx는 표를 합치기만)
    const r = fs.readFileSync(path.join(SRC, 'baseRoutes.tsx'), 'utf8');
    const devBlock = r.slice(r.indexOf('const devRoutes'), r.indexOf(': [];', r.indexOf('const devRoutes')));
    expect(devBlock).toMatch(/path: '\/dev\/ui',\s*lazy: \(\) => import\('\.\/pages\/dev\/UiGalleryPage'\)/);
  });
  it('check:dist가 운영 빌드에서 경로·전시 표식을 막음', () => {
    const needles = FORBIDDEN_CONTENT.map((x) => x.needle);
    expect(needles).toContain('/dev/ui');
    expect(needles).toContain('propedia-dev-ui-gallery');
  });
});

describe('DS1-3 ui.v2 스위치', () => {
  it('켠 화면은 홈·로그인·조건 넣기(DS3)와 리스트(DS4)·찜(DS6)·요청·결제·결과(DS7)뿐', () => {
    const v = FEATURES.uiV2 as Readonly<Record<string, boolean>>;
    expect(Object.keys(v).length).toBeGreaterThan(0);
    const on = Object.entries(v)
      .filter(([, x]) => x)
      .map(([k]) => k)
      .sort();
    expect(on).toEqual(DS3_ON);
    for (const k of Object.keys(v)) expect(isUiV2(k, '', false)).toBe(DS3_ON.includes(k));
  });
  it('개발 모드에서만 ?ui=v2로 그 화면을 켬, 운영 빌드에서는 쿼리 무시', () => {
    // DS4에서 '/list'를 켜서 아직 꺼진 '/complex'로 본다
    expect(isUiV2('/complex', '?ui=v2', true)).toBe(true);
    expect(isUiV2('/complex', '?ui=v2', false)).toBe(false);
    expect(isUiV2('/complex', '?ui=v1', true)).toBe(false);
    expect(isUiV2('/complex', '', true)).toBe(false);
  });
  it('켜진 화면 최상위 속성 data-ui="v2"', () => {
    expect(uiV2Attr(true)).toEqual({ 'data-ui': 'v2' });
    expect(uiV2Attr(false)).toEqual({});
  });
});
