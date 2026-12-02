/** DS1-1 토큰: 이름·값, [data-ui="v2"] 범위에만, 유리 대체(흐림 안 됨·투명도 줄이기), 13px 이상, 중단점 1024가 CSS·TS에서 같음. */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { BREAKPOINT_DESKTOP } from '../../src/ui/tokens';

const UI = path.resolve(__dirname, '../../src/ui');
const tokens = fs.readFileSync(path.join(UI, 'tokens.css'), 'utf8');
const cssFiles = fs.readdirSync(UI).filter((f) => f.endsWith('.css'));
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '');

describe('DS1-1 토큰 값', () => {
  it.each([
    ['--pb-bg', '#f7f7f9'],
    ['--pb-ink', '#111214'],
    ['--pb-sub', '#6b7280'],
    ['--pb-faint', '#b8bdc4'],
    ['--pb-line', '#e1e3e8'],
    ['--pb-blue', '#0065ff'],
    ['--pb-blue-ink', '#0057db'],
    ['--pb-grad', 'linear-gradient(90deg, #3b3cd6, #0282f9)'],
    ['--pb-no', '#ee5c33'],
    ['--pb-reg', '#e64040'],
    ['--pb-plan', '#8040d9'],
    ['--pb-gosi', '#e6b333'],
    ['--pb-land', '#ff8c1a'],
    ['--pb-glass-bg', 'rgba(255, 255, 255, 0.72)'],
    ['--pb-glass-border', 'rgba(255, 255, 255, 0.9)'],
    ['--pb-glass-blur', '20px'],
    ['--pb-r-card', '28px'],
    ['--pb-r-card-sm', '20px'],
    ['--pb-r-chip', '16px'],
    ['--pb-r-pill', '999px'],
    ['--pb-s1', '4px'],
    ['--pb-s8', '32px'],
  ])('%s = %s', (name, value) => {
    expect(tokens).toContain(`${name}: ${value};`);
  });
  it('상태 배경 10%·12%·12%, 그림자 2단계, 굵기 400·500·700만', () => {
    expect(tokens).toContain('--pb-ok-bg: rgba(0, 101, 255, 0.1);');
    expect(tokens).toContain('--pb-unknown-bg: rgba(107, 114, 128, 0.12);');
    expect(tokens).toContain('--pb-no-bg: rgba(238, 92, 51, 0.12);');
    expect(tokens).toMatch(/--pb-shadow-1:/);
    expect(tokens).toMatch(/--pb-shadow-2:/);
    const weights = [...stripComments(cssFiles.map((f) => fs.readFileSync(path.join(UI, f), 'utf8')).join('\n')).matchAll(/font-weight:\s*([^;]+);/g)].map((m) => m[1]!.trim());
    for (const w of weights) expect(['var(--pb-fw-regular)', 'var(--pb-fw-medium)', 'var(--pb-fw-bold)'], w).toContain(w);
  });
  it('글꼴 Pretendard(D390) — 새 의존성 없이 이미 있는 pretendard 패키지', () => {
    expect(tokens).toMatch(/--pb-font: 'Pretendard Variable', Pretendard/);
    const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../package.json'), 'utf8')) as { dependencies: Record<string, string> };
    expect(pkg.dependencies.pretendard).toBeTruthy();
  });
  it('유리 대체: 흐림을 못 그리면·투명도 줄이기면 0.96 바탕, 흐림 0', () => {
    expect(tokens).toMatch(/@supports not \(\(backdrop-filter: blur\(1px\)\) or \(-webkit-backdrop-filter: blur\(1px\)\)\)\s*\{[\s\S]*?--pb-glass-bg: rgba\(255, 255, 255, 0\.96\);[\s\S]*?--pb-glass-blur: 0px;/);
    expect(tokens).toMatch(/@media \(prefers-reduced-transparency: reduce\)\s*\{[\s\S]*?--pb-glass-bg: rgba\(255, 255, 255, 0\.96\);[\s\S]*?--pb-glass-blur: 0px;/);
  });
});

describe('DS1 범위: 모든 규칙이 [data-ui="v2"] 아래', () => {
  it.each(cssFiles)('%s', (f) => {
    const css = stripComments(fs.readFileSync(path.join(UI, f), 'utf8'));
    // 선택자 줄(…{ 로 끝남) 중 @ 규칙이 아닌 것은 모두 [data-ui='v2']로 시작
    const selectors = css
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.endsWith('{') && !l.startsWith('@'));
    expect(selectors.length).toBeGreaterThan(0);
    for (const s of selectors) expect(s.startsWith("[data-ui='v2']"), `${f}: ${s}`).toBe(true);
  });
  it('13px 미만 글자 없음(P28 — 배지도 13, D395)', () => {
    for (const f of cssFiles) {
      const css = fs.readFileSync(path.join(UI, f), 'utf8');
      for (const m of css.matchAll(/(\d+(?:\.\d+)?)px \* var\(--font-scale/g)) expect(Number(m[1]), `${f}: ${m[0]}`).toBeGreaterThanOrEqual(13);
    }
  });
  it('중단점 1024 — TS 상수와 CSS 미디어 쿼리가 같음', () => {
    expect(BREAKPOINT_DESKTOP).toBe(1024);
    // 중단점을 쓰는 부품 CSS(있는 것만 — 부품은 DS1 둘째 커밋)
    for (const f of cssFiles.filter((x) => /@media \(min-width: \d+px\)/.test(fs.readFileSync(path.join(UI, x), 'utf8'))))
      expect(fs.readFileSync(path.join(UI, f), 'utf8'), f).not.toMatch(new RegExp(`@media \\(min-width: (?!${BREAKPOINT_DESKTOP}px)\\d+px\\)`));
  });
});
