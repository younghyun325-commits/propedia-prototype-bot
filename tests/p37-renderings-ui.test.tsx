/** P37 D-1 조감도 카드: kogl_1·permission 이미지에 lazy·alt·출처·초안 안내(permission은 허락 범위), link_only는 이미지 없음, 기록 0개면 섹션 숨김 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { FutureProjectCard, RenderingsBody } from '../src/features/map/future/FutureCard';
import { renderingsSummary } from '../src/features/map/future/cardModel';
import type { FutureRenderingOut } from '../src/data/future';
import { FIXTURE_FILE, projectOf, renderQ, setFuture, stubFeedFetch } from './helpers/futureView';

const base = { publisher: '서울특별시', url: 'https://example.invalid/r', date: '2026-01-02', caption_note: '용역사가 그린 초안이라 실제와 다를 수 있어요' };
const ITEMS: FutureRenderingOut[] = [
  { id: 'r1', title: '시험 조감도 1', rights: 'kogl_1', image: 'public/renderings/r1.webp', permission_scope: null, ...base },
  { id: 'r2', title: '시험 조감도 2', rights: 'permission', image: 'public/renderings/r2.webp', permission_scope: '이 서비스 화면 표시만', ...base },
  { id: 'r3', title: '시험 조감도 3', rights: 'link_only', image: null, permission_scope: null, ...base },
];

beforeEach(() => stubFeedFetch());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P37 D-1 조감도', () => {
  it('kogl_1·permission: 이미지 loading=lazy, alt "{제목} 조감도", 출처·초안 안내, permission은 허락 범위', () => {
    render(<RenderingsBody items={ITEMS} />);
    const imgs = document.querySelectorAll('img');
    expect(imgs).toHaveLength(2);
    expect([...imgs].map((i) => [i.getAttribute('loading'), i.getAttribute('alt'), i.getAttribute('src')])).toEqual([
      ['lazy', '시험 조감도 1 조감도', '/renderings/r1.webp'],
      ['lazy', '시험 조감도 2 조감도', '/renderings/r2.webp'],
    ]);
    expect(screen.getAllByTestId('future-rendering-note').map((x) => x.textContent)).toEqual([base.caption_note, base.caption_note]);
    expect(screen.getAllByTestId('future-rendering-scope').map((x) => x.textContent)).toEqual(['허락 범위: 이 서비스 화면 표시만']);
    // 이미지 카드는 "기관 · 날짜" 한 줄. P57부터 link_only는 공통 출처 카드(기관·날짜가 따로 줄)
    for (const c of screen.getAllByTestId('future-rendering').filter((x) => x.getAttribute('data-rights') !== 'link_only')) expect(c.textContent).toContain('서울특별시 · 2026.01.02');
    const link = screen.getAllByTestId('future-rendering').find((x) => x.getAttribute('data-rights') === 'link_only')!;
    expect(link.textContent).toContain('서울특별시');
    expect(link.textContent).toContain('2026.01.02');
  });
  it('link_only는 이미지 없이 출처 카드만', () => {
    render(<RenderingsBody items={[ITEMS[2]!]} />);
    expect(document.querySelectorAll('img')).toHaveLength(0);
    expect(screen.getByTestId('future-rendering-link').getAttribute('rel')).toBe('noopener noreferrer');
  });
  it('요약: 이미지·링크 개수', () => {
    expect(renderingsSummary(ITEMS)).toBe('이미지 2개 · 링크 1개');
    expect(renderingsSummary([ITEMS[2]!])).toBe('링크 1개');
  });
  it('기록이 0개면 조감도 섹션을 숨긴다(B 가상 사업)', () => {
    setFuture(FIXTURE_FILE());
    renderQ(<FutureProjectCard id={projectOf(FIXTURE_FILE(), 'B').id} />);
    expect(screen.queryByTestId('future-acc-renderings')).toBeNull();
    expect(screen.getByTestId('future-acc-numbers')).toBeTruthy();
  });
});
