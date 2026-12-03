/**
 * P48 D133 단지 카드 섹션 맨 위로: 펼치면 카드 머리 아래 자리로, 접으면 제자리, 다른 섹션을 누르면 교대(한 번에 하나), "더 보기" 세부 섹션은
 * 올라가도 "더 보기"는 펼친 채·접으면 "더 보기" 안 제자리, aria-expanded·포커스 유지, 움직임 줄이기면 애니메이션 없음, 흐름 카드 ①만(②③ 없음),
 * 실제 대시보드 단지 카드(일반 9섹션·흐름 카드 ①).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router-dom';
import Accordion from '../src/components/dash/Accordion';
import { PromoteScope, PromoteSlot } from '../src/components/dash/PromotableSections';
import { PROMOTE_MOVE_MS, PROMOTE_OPEN_MS } from '../src/components/dash/promoteContext';
import { buildRoutes } from '../src/router';
import { applyPresetState, presetById } from '../src/dev/presets';
import { installFetch } from './helpers/smokeHarness';
import { resetAllDataCaches } from '../src/data/resetData';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAppLayer } from '../src/features/map/state/appLayer';

const reduce = (on: boolean) =>
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: on && q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));

function Card() {
  return (
    <div data-testid="inspector-body" style={{ overflow: 'auto' }}>
      <PromoteScope>
        <div data-testid="app-card-body">
          <div data-testid="dash-card-head">머리</div>
          <PromoteSlot />
          <div data-testid="list">
            <Accordion title="가" testId="s-a" promote>
              본문 가
            </Accordion>
            <Accordion title="나" testId="s-b" promote>
              본문 나
            </Accordion>
            <Accordion title="더 보기" testId="more">
              <div data-testid="more-inner">
                <Accordion title="다" testId="s-c" promote>
                  본문 다
                </Accordion>
              </div>
            </Accordion>
          </div>
        </div>
      </PromoteScope>
    </div>
  );
}
const slot = () => screen.getByTestId('promote-slot');
const head = (k: string) => screen.getByTestId(`${k}-head`);
const click = (k: string) =>
  act(() => {
    head(k).focus();
    fireEvent.click(head(k));
  });

let animate: ReturnType<typeof vi.fn>;
beforeEach(() => {
  reduce(false);
  animate = vi.fn();
  (Element.prototype as unknown as { animate: unknown }).animate = animate;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete (Element.prototype as unknown as { animate?: unknown }).animate;
});

describe('P48 섹션 올리기', () => {
  it('펼치면 카드 머리 아래 자리로, 접으면 제자리', () => {
    render(<Card />);
    expect(slot().children.length).toBe(0);
    click('s-b');
    expect(slot().firstElementChild).toBe(screen.getByTestId('s-b'));
    expect(screen.getByTestId('s-b')).toHaveAttribute('data-promoted', '1');
    expect(head('s-b')).toHaveAttribute('aria-expanded', 'true');
    click('s-b');
    expect(slot().children.length).toBe(0);
    const list = screen.getByTestId('list');
    expect([...list.children].map((e) => e.getAttribute('data-testid'))).toEqual(['s-a', 's-b', 'more']);
    expect(head('s-b')).toHaveAttribute('aria-expanded', 'false');
  });
  it('다른 섹션을 누르면 교대(한 번에 하나만 펼침), 원래 순서로 돌아감', () => {
    render(<Card />);
    click('s-a');
    click('s-b');
    expect(head('s-a')).toHaveAttribute('aria-expanded', 'false');
    expect(head('s-b')).toHaveAttribute('aria-expanded', 'true');
    expect([...slot().children].map((e) => e.getAttribute('data-testid'))).toEqual(['s-b']);
    expect(screen.getByTestId('list').firstElementChild).toBe(screen.getByTestId('s-a'));
  });
  it('"더 보기" 세부 섹션: 그 섹션만 올라가고 "더 보기"는 펼친 채, 접으면 "더 보기" 안 제자리', () => {
    render(<Card />);
    click('more');
    click('s-c');
    expect(slot().firstElementChild).toBe(screen.getByTestId('s-c'));
    expect(head('more')).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('more-inner').children.length).toBe(0);
    click('s-c');
    expect(screen.getByTestId('more-inner').firstElementChild).toBe(screen.getByTestId('s-c'));
    expect(head('more')).toHaveAttribute('aria-expanded', 'true');
  });
  it('"더 보기"는 올리기 대상이 아니다(다른 섹션과 함께 펼쳐 둘 수 있음)', () => {
    render(<Card />);
    click('s-a');
    click('more');
    expect(head('s-a')).toHaveAttribute('aria-expanded', 'true');
    expect(head('more')).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('more')).not.toHaveAttribute('data-promoted');
  });
  it('포커스는 누른 섹션 머리에 그대로(올라갈 때·돌아갈 때), Enter·Space도 같은 동작(버튼)', () => {
    render(<Card />);
    click('s-b');
    expect(document.activeElement).toBe(head('s-b'));
    click('s-b');
    expect(document.activeElement).toBe(head('s-b'));
    expect(head('s-a').tagName).toBe('BUTTON');
  });
  it('펼치면 인스펙터 스크롤이 카드 맨 위로', () => {
    render(<Card />);
    const body = screen.getByTestId('inspector-body');
    const to = vi.fn();
    (body as unknown as { scrollTo: unknown }).scrollTo = to;
    click('s-a');
    expect(to).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));
  });
  it('애니메이션: 자리 바꿈 200ms·펼침 150ms(transform·opacity만)', () => {
    expect([PROMOTE_MOVE_MS, PROMOTE_OPEN_MS]).toEqual([200, 150]);
    render(<Card />);
    click('s-a');
    // 펼친 본문(opacity·transform)
    const frames = animate.mock.calls.map((c) => c[0] as Keyframe[]);
    expect(frames.some((f) => 'opacity' in f[0]!)).toBe(true);
    for (const f of frames) for (const k of f) for (const p of Object.keys(k)) expect(['opacity', 'transform']).toContain(p);
    expect(screen.getByTestId('promote-slot')).toHaveAttribute('data-motion', 'on');
  });
  it('움직임 줄이기(OS)면 애니메이션 없이 바로', () => {
    reduce(true);
    render(<Card />);
    click('s-a');
    click('s-b');
    expect(animate).not.toHaveBeenCalled();
    expect(screen.getByTestId('promote-slot')).toHaveAttribute('data-motion', 'reduced');
    expect(slot().firstElementChild).toBe(screen.getByTestId('s-b'));
  });
  it('묶음 밖 Accordion(promote 없음·묶음 없음)은 지금처럼 혼자 접고 편다', () => {
    render(
      <>
        <Accordion title="x" testId="x" promote>
          x
        </Accordion>
        <Accordion title="y" testId="y">
          y
        </Accordion>
      </>,
    );
    click('x');
    click('y');
    expect(head('x')).toHaveAttribute('aria-expanded', 'true');
    expect(head('y')).toHaveAttribute('aria-expanded', 'true');
  });
  it('흐름 카드 ②③에는 올리기가 없다(소스)', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'src', 'features', 'interest', 'InterestFlow.tsx'), 'utf8');
    expect(src).not.toMatch(/\bpromote\b/);
  });
});

describe('P48 실제 대시보드 단지 카드', () => {
  beforeEach(() => {
    resetAllDataCaches();
    localStorage.clear();
    installFetch();
    useAppLayer.setState({ bjd: null, points: [], noLocation: [], dongs: [] });
    useMapStore.setState({ selected: null });
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
  });
  const open = async (sel: string, fav: boolean) => {
    const st = presetById('baseline').build();
    applyPresetState(fav ? st : { ...st, favorites: [] });
    const r = createMemoryRouter(buildRoutes(false, false), { initialEntries: [`/?sel=${encodeURIComponent(sel)}`] });
    render(<RouterProvider router={r} />);
    await waitFor(() => expect(document.querySelector('[data-testid="app-card-body"]')).not.toBeNull(), { timeout: 20_000 });
  };
  it('일반 카드: 섹션 7개 이상, 맨 아래 섹션을 펼치면 카드 머리 아래 자리로', async () => {
    const st = presetById('baseline').build();
    const fav = st.favorites.find((x) => x.kind === 'complex')!;
    await open(`cx:${fav.id}`, false);
    const heads = [...document.querySelectorAll<HTMLElement>('[data-promote-head]')];
    expect(heads.length).toBeGreaterThanOrEqual(7);
    const last = heads[heads.length - 1]!;
    act(() => {
      fireEvent.click(last);
    });
    const s = document.querySelector('[data-testid="promote-slot"]')!;
    expect(s.firstElementChild?.getAttribute('data-testid')).toBe(last.getAttribute('data-testid')!.replace(/-head$/, ''));
    // 자리는 카드 머리 바로 아래(숫자 3개보다 위). P59 D220: 목적 요약이 없는 카드에는 보이지 않는 재기 자리(card-budget-probe)가 그 사이에 있다 — 건너뛰고 본다
    let prev = s.previousElementSibling;
    while (prev && prev.getAttribute('data-testid') === 'card-budget-probe') prev = prev.previousElementSibling;
    expect(prev?.getAttribute('data-testid')).toBe('dash-card-head');
  }, 40_000);
  it('흐름 카드 ①: "더 보기" 안 추정 시세를 펼치면 카드 머리 아래로, "더 보기"는 펼친 채', async () => {
    const st = presetById('baseline').build();
    const fav = st.favorites.find((x) => x.kind === 'complex')!;
    await open(`cx:${fav.id}`, true);
    await waitFor(() => expect(document.querySelector('[data-testid="flow-more-head"]')).not.toBeNull(), { timeout: 20_000 });
    act(() => {
      fireEvent.click(document.querySelector('[data-testid="flow-more-head"]')!);
    });
    act(() => {
      fireEvent.click(document.querySelector('[data-testid="dash-sec-price-head"]')!);
    });
    expect(document.querySelector('[data-testid="promote-slot"]')!.firstElementChild?.getAttribute('data-testid')).toBe('dash-sec-price');
    expect(document.querySelector('[data-testid="flow-more-head"]')).toHaveAttribute('aria-expanded', 'true');
  }, 40_000);
});
