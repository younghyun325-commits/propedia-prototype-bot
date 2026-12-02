/**
 * DS3 P1: 3D 이모지 6개(MIT, 8KB 이하·출처 문서) · 파비콘·apple-touch·manifest 연결 · 새 화면 공통 틀 V2Shell
 * (1024px 기준 위 메뉴/아래 탭 전환은 CSS — 같은 숫자 대조, 흐름 화면은 아래 탭 없이 "‹ 뒤로"만).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import V2Shell from '../../src/ui/V2Shell';
import { BREAKPOINT_DESKTOP } from '../../src/ui/tokens';
import { HOME_HREF, TAB_ITEMS } from '../../src/ui/navItems';
import { LOGO_FILES } from '../../src/ui/logoFiles';

const ROOT = path.resolve(__dirname, '../..');
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8');
afterEach(cleanup);

export const EMOJI = ['search', 'robot', 'clipboard', 'house', 'money', 'metro'] as const;

describe('P1-1 3D 이모지(Microsoft Fluent Emoji, MIT)', () => {
  it.each(EMOJI)('%s.webp: 있음 · 8KB 이하 · WebP', (n) => {
    const p = path.join(ROOT, 'public/emoji', `${n}.webp`);
    const b = fs.readFileSync(p);
    expect(b.length).toBeLessThanOrEqual(8 * 1024);
    expect(b.subarray(0, 4).toString('ascii')).toBe('RIFF');
    expect(b.subarray(8, 12).toString('ascii')).toBe('WEBP');
  });
  it('출처 문서: 저장소 주소·MIT·받은 날·파일 6개', () => {
    const t = read('docs/licenses/fluent-emoji.md');
    expect(t).toContain('https://github.com/microsoft/fluentui-emoji');
    expect(t).toMatch(/MIT License/);
    expect(t).toMatch(/2026-12-02/);
    for (const n of EMOJI) expect(t).toContain(`public/emoji/${n}.webp`);
  });
  it('이모지 폴더에 문서 밖 그림 없음', () => {
    expect(fs.readdirSync(path.join(ROOT, 'public/emoji')).sort()).toEqual(EMOJI.map((n) => `${n}.webp`).sort());
  });
});

describe('P1-2 로고·파비콘 연결(D394에서 미룬 것)', () => {
  it('index.html: favicon.ico · apple-touch-icon(180) · manifest', () => {
    const h = read('index.html');
    expect(h).toContain('href="/brand/favicon.ico"');
    expect(h).toMatch(/rel="apple-touch-icon" href="\/brand\/apple-touch-icon\.png" sizes="180x180"/);
    expect(h).toContain('rel="manifest" href="/manifest.webmanifest"');
    expect(h).toMatch(/<title>Propedia · 투자 분석<\/title>/);
  });
  it('manifest 아이콘 192·512가 실제 파일', () => {
    const m = JSON.parse(read('public/manifest.webmanifest')) as { icons: { src: string; sizes: string }[] };
    expect(m.icons.map((i) => i.sizes)).toEqual(['192x192', '512x512']);
    for (const i of m.icons) expect(fs.existsSync(path.join(ROOT, 'public', i.src))).toBe(true);
  });
  it('Logo 부품은 public/brand/*.webp', () => {
    for (const f of Object.values(LOGO_FILES)) {
      expect(f.src).toMatch(/^\/brand\/.+\.webp$/);
      expect(fs.existsSync(path.join(ROOT, 'public', f.src))).toBe(true);
    }
  });
});

describe('P1-3 V2Shell', () => {
  it('full: data-ui="v2" · 위 메뉴 + 아래 탭, 뒤로 줄 없음', () => {
    render(<V2Shell chrome="full" tabActive="home">본문</V2Shell>);
    const s = screen.getByTestId('v2-shell');
    expect(s.getAttribute('data-ui')).toBe('v2');
    expect(s.querySelector('[data-pb="top-nav"]')).not.toBeNull();
    expect(s.querySelector('[data-pb="mobile-tab-bar"]')).not.toBeNull();
    expect(screen.queryByTestId('v2-flowbar')).toBeNull();
    expect(screen.getByTestId('v2-main').textContent).toBe('본문');
  });
  it('flow(조건 넣기): 아래 탭 숨김 · "‹ 뒤로" 하나', () => {
    const back = vi.fn();
    render(<V2Shell chrome="flow" onBack={back} />);
    expect(screen.getByTestId('v2-shell').querySelector('[data-pb="mobile-tab-bar"]')).toBeNull();
    fireEvent.click(screen.getByTestId('v2-back'));
    expect(back).toHaveBeenCalledOnce();
    expect(screen.getByTestId('v2-back').textContent).toBe('‹ 뒤로');
  });
  it('bare(로그인): 아래 탭·뒤로 줄 없음', () => {
    render(<V2Shell chrome="bare" />);
    expect(screen.getByTestId('v2-shell').querySelector('[data-pb="mobile-tab-bar"]')).toBeNull();
    expect(screen.queryByTestId('v2-flowbar')).toBeNull();
  });
  it('1024px 기준: 위 메뉴는 1024 이상에서만, 아래 탭·뒤로 줄은 1024 이상에서 숨김(CSS 숫자 = tokens.ts)', () => {
    expect(BREAKPOINT_DESKTOP).toBe(1024);
    expect(read('src/ui/TopNav.css')).toMatch(/@media \(min-width: 1024px\)\s*\{\s*\[data-ui='v2'\] \.pb-topnav \{[^}]*display: block/);
    expect(read('src/ui/MobileTabBar.css')).toMatch(/@media \(min-width: 1024px\)\s*\{\s*\[data-ui='v2'\] \.pb-tabbar \{\s*display: none/);
    expect(read('src/ui/V2Shell.css')).toMatch(/@media \(min-width: 1024px\)\s*\{\s*\[data-ui='v2'\] \.pb-shell__flowbar \{\s*display: none/);
  });
  it('로고·홈 탭은 /?home=1(다시 온 사람도 홈)', () => {
    render(<V2Shell chrome="full" />);
    expect(screen.getByTestId('v2-shell').querySelector('.pb-topnav__logo')?.getAttribute('href')).toBe(HOME_HREF);
    expect(TAB_ITEMS.find((t) => t.key === 'home')?.href).toBe('/?home=1');
  });
  it('바탕 번짐은 CSS 그라데이션(그림 파일 없음)', () => {
    const css = read('src/ui/V2Shell.css');
    expect(css).toMatch(/radial-gradient/);
    expect(css).not.toMatch(/url\(/);
  });
});
