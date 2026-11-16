/**
 * P22 상품 목록 은행 로고: 이름 정규화·완전 일치 매핑, BankAvatar(로고·글자 원·onError·스위치), 원 크기 그대로,
 * 로고 파일 안전·용량·manifest, 첫 화면 JS에 로고 경로 없음(check:dist), 파일 고르기 규칙, 배포 관문 H-14, /sources 안내.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { BANK_KEYS, BANK_LOGO_FILE, BANK_LOGO_FIT, BANK_NAMES, bankKeyOf, bankLogoFit, bankLogoUrl, normalizeBankName } from '../src/config/bankLogos';
import { BankAvatar } from '../src/pages/analyze/parts';
import { LIMIT_FILE, LIMIT_TOTAL, ManifestSchema, alphaBox, analyzeFit, markInsideCircle, pickFile, unsafeSvg, type Raster, type SourceFile } from '../scripts/logos/import';
import { firstScreenForbidden } from '../scripts/check-dist';
import { readGates } from '../scripts/check-release';
import { BANK_LOGO_NOTE } from '../src/config/dataSources';

const flags = vi.hoisted(() => ({ bankLogos: true }));
vi.mock('../src/config/features', () => ({ FEATURES: flags }));

const ROOT = path.resolve(__dirname, '..');
const LOGO_DIR = path.join(ROOT, 'public', 'logos', 'banks');

afterEach(() => {
  cleanup();
  flags.bankLogos = true;
});

describe('P22 C 금융회사명 → bank_key', () => {
  it('표의 모든 이름 예시가 맞는 bank_key로 간다(공백·주식회사·(주)·㈜ 무시)', () => {
    for (const k of BANK_KEYS)
      for (const n of BANK_NAMES[k]) {
        expect(bankKeyOf(n)).toBe(k);
        expect(bankKeyOf(`주식회사 ${n}`)).toBe(k);
        expect(bankKeyOf(`${n} 주식회사`)).toBe(k);
        expect(bankKeyOf(`(주)${n}`)).toBe(k);
        expect(bankKeyOf(`㈜ ${n}`)).toBe(k);
      }
    expect(normalizeBankName('농협은행주식회사')).toBe('농협은행');
    expect(bankKeyOf('농협은행주식회사')).toBe('nh');
    expect(bankKeyOf('토스뱅크 주식회사')).toBe('toss');
    expect(bankKeyOf('주식회사 카카오뱅크')).toBe('kakao');
  });
  it('부분 문자열로 맞추지 않는다: 같은 그룹 저축은행·캐피탈은 은행 로고 없음', () => {
    for (const n of ['신한저축은행', 'KB캐피탈', '하나저축은행', 'KB저축은행', '교보SBI저축은행', 'BNK저축은행', '우리금융저축은행', 'IBK저축은행', '엔에이치저축은행'])
      expect(bankKeyOf(n), n).toBeNull();
    expect(bankLogoUrl('신한저축은행')).toBeNull();
  });
  it('실제 상품 자료의 1금융권(은행) 이름은 모두 매핑되고, 2금융권(저축은행)은 SBI저축은행 말고는 매핑되지 않는다', () => {
    const tier1 = new Set<string>();
    const tier2 = new Set<string>();
    for (const kind of ['mortgage', 'credit', 'deposit', 'savings']) {
      const j = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/products', `${kind}.json`), 'utf8')) as { products: { bank: string; tier: number }[] };
      for (const p of j.products) (p.tier === 1 ? tier1 : tier2).add(p.bank);
    }
    expect([...tier1].filter((n) => bankKeyOf(n) === null)).toEqual([]);
    expect([...tier2].filter((n) => bankKeyOf(n) !== null && bankKeyOf(n) !== 'sbi')).toEqual([]);
  });
});

describe('P22 E BankAvatar', () => {
  it('로고 있음(contain) → img(같은 출처, lazy·async·크기 지정, alt 빈 값), 원 크기 h-10 w-10 그대로', () => {
    const { container } = render(<BankAvatar name="새마을금고" />);
    const wrap = container.querySelector('[data-testid="bank-avatar"]')!;
    const img = wrap.querySelector('img')!;
    expect(img.getAttribute('src')).toBe('/logos/banks/mg.webp');
    expect(img.getAttribute('alt')).toBe('');
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(img.getAttribute('decoding')).toBe('async');
    expect(img.getAttribute('width')).toBe('28');
    expect(img.getAttribute('height')).toBe('28');
    expect(wrap.getAttribute('aria-hidden')).toBe('true');
    expect(wrap.className).toMatch(/\bh-10\b/);
    expect(wrap.className).toMatch(/\bw-10\b/);
    expect(wrap.className).toMatch(/rounded-full/);
    expect(wrap.className).toMatch(/bg-white/);
    expect(wrap.className).toMatch(/\bborder\b/);
    expect(wrap.getAttribute('data-logo-fit')).toBe('contain');
    expect((wrap as HTMLElement).style.padding).toBe('6px');
    expect(img.className).toMatch(/object-contain/);
  });
  it('P23 cover → 원을 꽉 채움(테두리·여백·흰 배경 없음, object-cover), 원 크기 그대로', () => {
    const { container } = render(<BankAvatar name="국민은행" />);
    const wrap = container.querySelector('[data-testid="bank-avatar"]') as HTMLElement;
    const img = wrap.querySelector('img')!;
    expect(img.getAttribute('src')).toBe('/logos/banks/kb.webp');
    expect(img.getAttribute('alt')).toBe('');
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(img.getAttribute('width')).toBe('40');
    expect(img.getAttribute('height')).toBe('40');
    expect(img.className).toMatch(/object-cover/);
    expect(wrap.getAttribute('data-logo-fit')).toBe('cover');
    expect(wrap.className).toMatch(/\bh-10\b/);
    expect(wrap.className).toMatch(/\bw-10\b/);
    expect(wrap.className).toMatch(/rounded-full/);
    expect(wrap.className).toMatch(/overflow-hidden/);
    expect(wrap.className).not.toMatch(/border|bg-white/);
    expect(wrap.style.padding).toBe('');
    fireEvent.error(img);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('[data-testid="bank-avatar"]')!.textContent).toBe('국');
  });
  it('P23 manifest fit = config BANK_LOGO_FIT, cover는 bg(hex)·contain은 null, 화면도 그 방식', () => {
    const manifest = ManifestSchema.parse(JSON.parse(fs.readFileSync(path.join(LOGO_DIR, 'manifest.json'), 'utf8')));
    expect(Object.fromEntries(Object.entries(manifest).map(([k, v]) => [k, v.fit]))).toEqual(BANK_LOGO_FIT);
    for (const k of BANK_KEYS) {
      const m = manifest[k]!;
      if (m.fit === 'cover') expect(m.bg, k).toMatch(/^#[0-9a-f]{6}$/);
      else expect(m.bg, k).toBeNull();
      expect(bankLogoFit(BANK_NAMES[k][0]!)).toBe(m.fit);
      const { container } = render(<BankAvatar name={BANK_NAMES[k][0]!} />);
      expect(container.querySelector('[data-testid="bank-avatar"]')!.getAttribute('data-logo-fit')).toBe(m.fit);
      cleanup();
    }
    expect(manifest.kakao!.fit).toBe('cover');
    expect(manifest.mg!.fit).toBe('contain');
    expect(bankLogoFit('OK저축은행')).toBeNull();
  });
  it('로고 없음(저축은행) → 글자 원, 같은 크기 클래스', () => {
    const { container } = render(<BankAvatar name="OK저축은행" />);
    const wrap = container.querySelector('[data-testid="bank-avatar"]')!;
    expect(wrap.querySelector('img')).toBeNull();
    expect(wrap.textContent).toBe('O');
    expect(wrap.className).toMatch(/\bh-10\b/);
    expect(wrap.className).toMatch(/\bw-10\b/);
  });
  it('불러오기 실패(onError) → 바로 글자 원', () => {
    const { container } = render(<BankAvatar name="주식회사 하나은행" />);
    fireEvent.error(container.querySelector('img')!);
    const wrap = container.querySelector('[data-testid="bank-avatar"]')!;
    expect(wrap.querySelector('img')).toBeNull();
    expect(wrap.textContent).toBe('하');
  });
  it('스위치 bankLogos=false → 모두 글자 원', () => {
    flags.bankLogos = false;
    for (const k of BANK_KEYS) {
      const { container } = render(<BankAvatar name={BANK_NAMES[k][0]!} />);
      expect(container.querySelector('img')).toBeNull();
      cleanup();
    }
  });
  it('글자 원과 로고 원의 크기 클래스가 같다', () => {
    const sizeOf = (cls: string) => cls.split(/\s+/).filter((c) => /^(h|w)-/.test(c)).sort().join(' ');
    const a = render(<BankAvatar name="우리은행" />).container.querySelector('[data-testid="bank-avatar"]')!.className;
    cleanup();
    const b = render(<BankAvatar name="웰컴저축은행" />).container.querySelector('[data-testid="bank-avatar"]')!.className;
    expect(sizeOf(a)).toBe('h-10 w-10');
    expect(sizeOf(b)).toBe(sizeOf(a));
  });
});

describe('P22 D 로고 파일', () => {
  const manifest = ManifestSchema.parse(JSON.parse(fs.readFileSync(path.join(LOGO_DIR, 'manifest.json'), 'utf8')));
  it('manifest = config BANK_LOGO_FILE, 파일이 있고 20KB 이하·전체 300KB 이하', () => {
    const fromManifest = Object.fromEntries(Object.entries(manifest).map(([k, v]) => [k, v.file]));
    expect(fromManifest).toEqual(BANK_LOGO_FILE);
    let total = 0;
    for (const v of Object.values(manifest)) {
      const size = fs.statSync(path.join(LOGO_DIR, v.file)).size;
      expect(size).toBeLessThanOrEqual(LIMIT_FILE);
      total += size;
    }
    expect(total).toBeLessThanOrEqual(LIMIT_TOTAL);
  });
  it('public/logos/banks의 SVG에 <script·외부 href가 없다, 원본 경로·사용자 이름을 남기지 않는다', () => {
    for (const f of fs.readdirSync(LOGO_DIR)) {
      const t = fs.readFileSync(path.join(LOGO_DIR, f), 'utf8');
      if (f.endsWith('.svg')) expect(unsafeSvg(t), f).toBeNull();
    }
    const m = fs.readFileSync(path.join(LOGO_DIR, 'manifest.json'), 'utf8');
    expect(m).not.toMatch(/Users|Downloads|\\\\/);
    expect(unsafeSvg('<svg><script>x</script></svg>')).not.toBeNull();
    expect(unsafeSvg('<svg><image href="https://x/y.png"/></svg>')).not.toBeNull();
    expect(unsafeSvg('<svg><use xlink:href="http://x"/></svg>')).not.toBeNull();
  });
});

describe('P22 B 파일 고르기 규칙', () => {
  const f = (file: string, w: number, h: number, format = 'png', transparent = true): SourceFile => ({ file, w, h, format, transparent, bytes: 1 });
  it('심볼형 > 가로형, SVG > 투명 PNG > 불투명, 흰색 제외, 비율 2.5 초과 가로형은 글자 원', () => {
    expect(pickFile('kb', 'KB국민은행', [f('wide.png', 400, 100), f('symbol.png', 300, 300)]).file).toBe('symbol.png');
    expect(pickFile('kb', 'KB국민은행', [f('a.png', 500, 500), f('a.svg', 100, 100, 'svg')]).file).toBe('a.svg');
    expect(pickFile('kb', 'KB국민은행', [f('a.jpg', 900, 900, 'jpg', false), f('b.png', 200, 200)]).file).toBe('b.png');
    expect(pickFile('kb', 'KB국민은행', [f('logo_white.svg', 100, 100, 'svg'), f('b.png', 200, 200)]).file).toBe('b.png');
    expect(pickFile('kb', 'KB국민은행', [f('wide.png', 300, 100)]).file).toBeNull();
    expect(pickFile('kb', 'KB국민은행', [f('wide.png', 240, 100)]).file).toBe('wide.png');
  });
  it('두 은행 폴더: 파일명 은행 이름으로 나누고, 그룹 로고가 아닌데 구분 못 하면 고르지 않는다', () => {
    const files = [f('busan_symbol.png', 200, 200), f('kyongnam_symbol.png', 200, 200)];
    expect(pickFile('busan', '경남, 부산은행', files).file).toBe('busan_symbol.png');
    expect(pickFile('kyongnam', '경남, 부산은행', files).file).toBe('kyongnam_symbol.png');
    expect(pickFile('busan', '경남, 부산은행', [f('fill.png', 240, 240)]).reason).toMatch(/규칙 5/);
    expect(pickFile('busan', '모르는 폴더', [f('fill.png', 240, 240)]).file).toBeNull();
  });
  it('selection.yaml에 원본 절대 경로·사용자 이름이 없다', () => {
    const t = fs.readFileSync(path.join(ROOT, 'data-src/logos/selection.yaml'), 'utf8') + fs.readFileSync(path.join(ROOT, 'data-src/logos/inventory.md'), 'utf8');
    expect(t).not.toMatch(/C:\\|\/c\/Users|Users[\\/]/i);
    expect(t).toContain('~/Downloads/bank logo');
  });
});

describe('P23 A 맞춤 방식 판정(순수 함수)', () => {
  /** n×n 그림: 배경색(둥근 모서리는 투명) + 가운데 마크 */
  function icon(n: number, bg: [number, number, number, number], markHalf: number, opts: { border?: boolean } = {}): Raster {
    const data = new Uint8Array(n * n * 4);
    const c = (n - 1) / 2;
    const rad = n * 0.2;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const dx = Math.max(0, Math.abs(x - c) - (c - rad));
        const dy = Math.max(0, Math.abs(y - c) - (c - rad));
        const outside = Math.hypot(dx, dy) > rad;
        let px: number[] = outside ? [0, 0, 0, 0] : bg;
        if (!outside && opts.border && (x < 2 || y < 2 || x > n - 3 || y > n - 3)) px = [200, 200, 210, 255];
        if (Math.abs(x - c) <= markHalf * n && Math.abs(y - c) <= markHalf * n) px = [20, 20, 20, 255];
        data.set(px, (y * n + x) * 4);
      }
    return { data, w: n, h: n };
  }
  it('같은 배경색(불투명 8점) → cover + 배경색 hex, 둥근 모서리 투명이어도', () => {
    const v = analyzeFit(icon(100, [255, 227, 0, 255], 0.15));
    expect(v.fit).toBe('cover');
    expect(v.bg).toBe('#ffe300');
  });
  it('투명 배경(마크만) → contain', () => {
    const v = analyzeFit(icon(100, [0, 0, 0, 0], 0.3));
    expect(v.fit).toBe('contain');
    expect(v.bg).toBeNull();
  });
  it('가장자리 색이 배경과 다르면(테두리) → contain', () => {
    expect(analyzeFit(icon(100, [255, 255, 255, 255], 0.15, { border: true })).fit).toBe('contain');
  });
  it('마크 경계 상자: 반지름 45% 원 안이면 통과, 밖이면 잘림', () => {
    expect(markInsideCircle(icon(100, [0, 70, 255, 255], 0.2), '#0046ff').ok).toBe(true);
    const big = markInsideCircle(icon(100, [0, 70, 255, 255], 0.4), '#0046ff');
    expect(big.ok).toBe(false);
    expect(big.reach).toBeGreaterThan(0.45);
    expect(markInsideCircle(icon(100, [0, 70, 255, 255], -1), '#0046ff')).toEqual({ ok: true, reach: 0 });
  });
  it('alphaBox: 투명 여백을 뺀 영역', () => {
    const n = 10;
    const data = new Uint8Array(n * n * 4);
    for (let y = 2; y <= 7; y++) for (let x = 3; x <= 6; x++) data.set([1, 2, 3, 255], (y * n + x) * 4);
    expect(alphaBox({ data, w: n, h: n })).toEqual({ left: 3, top: 2, width: 4, height: 6 });
    expect(alphaBox({ data: new Uint8Array(n * n * 4), w: n, h: n })).toEqual({ left: 0, top: 0, width: n, height: n });
  });
});

describe('P22 E check:dist 첫 화면에 로고 경로 없음', () => {
  it('엔트리·정적 import에 logos/banks가 있으면 잡는다', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'p22-dist-'));
    fs.mkdirSync(path.join(dir, 'assets'));
    fs.writeFileSync(path.join(dir, 'index.html'), '<script type="module" src="/assets/index.js"></script>');
    fs.writeFileSync(path.join(dir, 'assets', 'index.js'), 'import "./b.js";console.log(1)');
    fs.writeFileSync(path.join(dir, 'assets', 'b.js'), 'export const x=1');
    expect(firstScreenForbidden(dir)).toEqual([]);
    fs.writeFileSync(path.join(dir, 'assets', 'b.js'), 'export const x="/logos/banks/"');
    expect(firstScreenForbidden(dir)).toEqual([{ file: 'assets/b.js', needle: 'logos/banks' }]);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe('P22 F 상표 관문 H-14', () => {
  it('release-gates.yaml에 H-14(open 또는 P26 미리보기 보류, 로고 파일·스위치), 스키마 통과', () => {
    const g = readGates().find((x) => x.id === 'H-14')!;
    expect(g.title).toBe('금융회사 로고(상표) 표시 범위 확인');
    expect(['open', 'waived_preview']).toContain(g.status);
    expect(g.affects).toEqual(['public/logos/banks/**', 'src/config/features.ts#bankLogos']);
  });
  it('/sources 안내 문구', () => {
    expect(BANK_LOGO_NOTE).toBe('금융회사 로고는 각 회사의 상표이며 상품 구분 목적으로만 표시합니다');
  });
});
