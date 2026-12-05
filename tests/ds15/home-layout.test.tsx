/**
 * DS15 홈 배치(D643): 제목·토글·아래 칸이 한 묶음이고, 아래 칸 높이는 두 토글 상태에서 같음(보이지 않는 카드 자리 표시 — testid·링크 없음,
 * 글 검사·읽기 프로그램 밖). 간격은 토큰(--home-gap-title·--home-gap-toggle, clamp)이고 바닥글은 맨 아래.
 * 실제 위치(세로 중심 42~52%, 움직임 ≤ 1px, CLS)는 화면 검사 `REVIEW_ONLY=ds15`가 7가지 크기로 잰다(jsdom은 배치를 계산하지 않음).
 */
import fs from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HomeV2View } from '../../src/app/v2/HomeV2';

afterEach(cleanup);
const css = fs.readFileSync('src/app/v2/home/home.css', 'utf8');
const view = (hasCond = false) =>
  render(
    <MemoryRouter initialEntries={['/']}>
      <HomeV2View hasCond={hasCond} />
    </MemoryRouter>,
  );

describe('DS15 홈 배치', () => {
  it("'봐둔 곳' 상태: 아래 칸에 검색창 + 보이지 않는 카드 자리 표시(링크·testid 없음, aria-hidden, 글 검사 밖)", () => {
    view(true);
    const slot = screen.getByTestId('home-slot');
    expect(within(slot).getByTestId('home-search')).toBeInTheDocument();
    const ghost = slot.querySelector('.v2h-slot__ghost')!;
    expect(ghost.getAttribute('aria-hidden')).toBe('true');
    expect(ghost.hasAttribute('data-copy-hidden')).toBe(true);
    expect(ghost.querySelectorAll('a, button, input, [data-testid]').length).toBe(0);
    expect(ghost.querySelector('.v2h-hascond')).not.toBeNull();
    expect(screen.queryByTestId('home-ways')).toBeNull();
  });
  it("'아직 못 정했어요' 상태: 아래 칸에 진짜 카드만(자리 표시 없음)", () => {
    view();
    fireEvent.click(screen.getAllByRole('tab')[1]!);
    const slot = screen.getByTestId('home-slot');
    expect(within(slot).getByTestId('home-ways')).toBeInTheDocument();
    expect(slot.querySelector('.v2h-slot__ghost')).toBeNull();
  });
  it('간격 토큰·1 : 1.2 여백·바닥글 맨 아래(고정 위치·JS 계산 없음)', () => {
    expect(css).toMatch(/--home-gap-title:\s*clamp\(40px, 6vh, 72px\)/);
    expect(css).toMatch(/--home-gap-toggle:\s*clamp\(36px, 4\.5vh, 48px\)/);
    expect(css).toMatch(/--home-gap-title:\s*clamp\(36px, 4vh, 40px\)/);
    expect(css).toMatch(/\.v2h-hero-wrap::after\s*\{\s*flex-grow:\s*1\.2;/);
    expect(css).toMatch(/\.v2h-slot > \*\s*\{\s*grid-area:\s*1 \/ 1;/);
    expect(css).toMatch(/\.v2h-footer\s*\{[^}]*margin-top:\s*auto;[^}]*padding-bottom:\s*var\(--pb-s6\)/);
    expect(css).not.toMatch(/position:\s*fixed/);
  });
});
