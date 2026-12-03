// P63-2b 결정 A — 옛 주소 안내·canonical·noindex. 주소별(운영·옛 주소 2개·미리보기·localhost)로 맞는지.
import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  LEGACY_HOSTS,
  LEGACY_NOTICE_TEXT,
  applyHostMeta,
  canonicalHref,
  canonicalOrigin,
  isLegacyHost,
  newAddressHref,
} from '../src/lib/hostMeta';
import LegacyHostNotice from '../src/components/LegacyHostNotice';

// A01 D269: 원본 운영 주소 기본값(CANONICAL_ORIGIN_DEFAULT)을 없앴다 — 기준 주소는 VITE_PUBLIC_SITE_URL(여기서는 가상 사이트 주소), 없으면 지금 창의 origin
const C = 'https://site.example';
const CASES: { host: string; legacy: boolean }[] = [
  { host: 'propedia-prototype-mcp.vercel.app', legacy: false },
  { host: 'propedia-prototype-front.vercel.app', legacy: true },
  { host: 'younghyun325-commits-propedia-proto.vercel.app', legacy: true },
  { host: 'propedia-prototype-mcp-git-v3-mcp-younghyun.vercel.app', legacy: false },
  { host: 'propedia-prototype-front-git-main-abc.vercel.app', legacy: false },
  { host: 'localhost', legacy: false },
  { host: '127.0.0.1', legacy: false },
];

describe('P63-2b 기준 주소', () => {
  it('VITE_PUBLIC_SITE_URL이 있으면 그 값(끝 / 제거), 형식이 틀리거나 없으면 지금 창의 origin(원본 운영 주소 아님)', () => {
    expect(canonicalOrigin('https://a.example/')).toBe('https://a.example');
    expect(canonicalOrigin('')).toBe(window.location.origin);
    expect(canonicalOrigin('nope')).toBe(window.location.origin);
    expect(canonicalOrigin(undefined)).toBe(window.location.origin);
  });
  it('옛 주소 목록 2개, 기준 주소는 목록에 없음', () => {
    expect(LEGACY_HOSTS).toHaveLength(2);
    expect(LEGACY_HOSTS).not.toContain(new URL(C).hostname);
  });
});

describe('P63-2b 주소별 판정', () => {
  for (const c of CASES) {
    it(`${c.host} → 옛 주소 ${c.legacy}`, () => {
      expect(isLegacyHost(c.host, C)).toBe(c.legacy);
    });
  }
  it('기준 주소가 옛 주소 목록의 값이면 안내하지 않음', () => {
    expect(isLegacyHost('propedia-prototype-front.vercel.app', 'https://propedia-prototype-front.vercel.app')).toBe(false);
  });
});

describe('P63-2b <head>', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
  });
  for (const c of CASES) {
    it(`${c.host}: canonical 늘, noindex는 옛 주소만`, () => {
      applyHostMeta(document, { hostname: c.host, pathname: '/settings/data' }, C);
      const links = document.head.querySelectorAll('link[rel="canonical"]');
      expect(links).toHaveLength(1);
      expect((links[0] as HTMLLinkElement).getAttribute('href')).toBe(`${C}/settings/data`);
      const robots = document.head.querySelectorAll('meta[name="robots"]');
      expect(robots).toHaveLength(c.legacy ? 1 : 0);
      if (c.legacy) expect((robots[0] as HTMLMetaElement).content).toBe('noindex');
    });
  }
  it('다시 불러도 요소가 늘지 않고 경로만 바뀜', () => {
    applyHostMeta(document, { hostname: 'propedia-prototype-front.vercel.app', pathname: '/' }, C);
    applyHostMeta(document, { hostname: 'propedia-prototype-front.vercel.app', pathname: '/sources' }, C);
    expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
    expect(document.head.querySelectorAll('meta[name="robots"]')).toHaveLength(1);
    expect(document.head.querySelector('link[rel="canonical"]')!.getAttribute('href')).toBe(`${C}/sources`);
  });
  it('canonical에는 쿼리·해시가 없고, 새 주소 링크에는 있음', () => {
    expect(canonicalHref('/', C)).toBe(`${C}/`);
    expect(newAddressHref({ pathname: '/', search: '?d=1168010600', hash: '#c=2.x' }, C)).toBe(`${C}/?d=1168010600#c=2.x`);
  });
});

describe('P63-2b 안내 줄', () => {
  for (const c of CASES) {
    it(`${c.host}: 안내 줄 ${c.legacy ? '있음' : '없음'}`, () => {
      render(
        <MemoryRouter initialEntries={['/?d=1168010600']}>
          <LegacyHostNotice hostname={c.host} />
        </MemoryRouter>,
      );
      const el = screen.queryByTestId('legacy-host-notice');
      if (!c.legacy) {
        expect(el).toBeNull();
        return;
      }
      expect(el).not.toBeNull();
      expect(el!.textContent).toContain(LEGACY_NOTICE_TEXT);
      const a = screen.getByTestId('legacy-host-link') as HTMLAnchorElement;
      // A01 D269: 컴포넌트는 설정된 사이트 주소(없으면 지금 창의 origin)를 기준으로 한다
      expect(a.getAttribute('href')).toBe(`${canonicalOrigin()}/?d=1168010600`);
      expect(a.getAttribute('target')).toBeNull();
    });
  }
});
