/**
 * DS4 새 리스트 화면(가상 자료, 지도 없이): 모바일 반/전체 시트·카드 수·구분선 자리·0곳 완화 제안·안 맞는 단지·
 * 카드로 고르기(주소 c만) → 고른 카드·담기·Esc 해제·렌즈 바꾸면 장단점만 바뀜·레이어 켜고 끄기(이 기기에만).
 */
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { ListV2View, type ListV2ViewProps } from '../../src/app/v2/list/ListV2';
import { FIXTURE_EXCLUDED, FIXTURE_FIELDS, FIXTURE_ITEMS, FIXTURE_RELAX, FIXTURE_ROWS, FIXTURE_TODAY } from '../../src/app/v2/list/listFixture';
import { LAYERS_KEY } from '../../src/app/v2/list/listV2Model';
import { plainList as L } from '../../src/copy/plainList';
import { useAnalysisStore } from '../../src/store/analysis';
import { clearAllState } from '../../src/dev/presets';

const seen = { loc: '' };
function Loc() {
  const l = useLocation();
  useEffect(() => {
    seen.loc = l.search;
  }, [l.search]);
  return null;
}
function show(entry = '/list', o: Partial<ListV2ViewProps> = {}) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <div data-ui="v2">
        <ListV2View items={FIXTURE_ITEMS} excluded={FIXTURE_EXCLUDED} relax={FIXTURE_RELAX} rows={FIXTURE_ROWS} today={FIXTURE_TODAY} fields={FIXTURE_FIELDS} money={null} data={null} noMap {...o} />
      </div>
      <Loc />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  clearAllState();
  localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(() => new Promise<never>(() => {})));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('목록', () => {
  it('모바일 반 시트(기본) → 전체: 아래 탭 바 보임', () => {
    show('/list', { viewport: 'mobile' });
    expect(screen.getByTestId('list-v2').getAttribute('data-snap')).toBe('half');
    expect(screen.queryByRole('navigation', { name: '아래 메뉴' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: `${L.count(5)} 크게 보기` }));
    expect(screen.getByTestId('list-v2').getAttribute('data-snap')).toBe('full');
    expect(screen.getByRole('navigation', { name: '아래 메뉴' })).toBeTruthy();
  });
  it('아파트 탭 카드 5장 · 구분선은 모두 맞춘 단지(2곳) 바로 뒤', () => {
    show('/list', { viewport: 'desktop' });
    expect(screen.getByTestId('v2l-count').textContent).toBe(L.count(5));
    const kids = [...screen.getByTestId('v2l-cards').children].map((e) => e.getAttribute('data-testid') + (e.getAttribute('data-cx') ?? ''));
    expect(kids).toEqual(['v2l-cardfx-1', 'v2l-cardfx-2', 'v2l-divider', 'v2l-cardfx-3', 'v2l-cardfx-4', 'v2l-cardfx-5']);
    expect(screen.getByTestId('v2l-divider').textContent).toContain(L.dividerSub(3));
    // 위치 없는 단지에 배지, 가격 없는 단지는 "가격 확인 불가 ?"
    const c5 = screen.getAllByTestId('v2l-card').find((e) => e.getAttribute('data-cx') === 'fx-5')!;
    expect(c5.textContent).toContain(L.noLocation);
    const c4 = screen.getAllByTestId('v2l-card').find((e) => e.getAttribute('data-cx') === 'fx-4')!;
    expect(c4.textContent).toContain('가격 확인 불가 ?');
  });
  it('0곳이면 완화 제안', () => {
    show('/list', { viewport: 'desktop', items: [] });
    expect(screen.getByTestId('v2l-relax').textContent).toContain(L.relaxTitle);
  });
  it('안 맞는 단지 보기: 이유를 쉬운 말로', () => {
    show('/list?view=excluded', { viewport: 'desktop' });
    const rows = screen.getAllByTestId('v2l-xrow');
    expect(rows.map((r) => r.textContent)).toEqual([
      `[가상] 빠진 단지 1${L.reasons.PRICE}`,
      `[가상] 빠진 단지 2${L.reasons.NO_AREA}`,
      `[가상] 빠진 단지 3${L.reasons.REG}`,
    ]);
  });
});

describe('단지 고르기', () => {
  it('카드를 누르면 주소에 c만, 고른 카드 + 더보기, 담기 → 담았어요 ✓, Esc로 해제', () => {
    show('/list?type=apt', { viewport: 'mobile' });
    fireEvent.click(within(screen.getAllByTestId('v2l-card')[2]!).getByRole('button', { name: '[가상] 단지 3' }));
    expect(seen.loc).toBe('?type=apt&c=fx-3');
    expect(seen.loc).not.toMatch(/cash|area|억|만/);
    const card = screen.getByTestId('v2l-selected-card');
    expect(within(card).getByTestId('v2l-why').textContent).toContain(L.whyTitle(2));
    expect(within(card).getByTestId('v2l-reg').textContent).toContain(L.regBadge);
    fireEvent.click(within(card).getByTestId('v2l-cart-toggle'));
    expect(useAnalysisStore.getState().checkCart.map((x) => x.cx_id)).toEqual(['fx-3']);
    expect(within(screen.getByTestId('v2l-selected-card')).getByTestId('v2l-cart-toggle').textContent).toBe(L.cartAdded);
    // DS6(D421): 자세히 보기 = 새 상세(`?c=&d=1`) — 버튼(주소는 DS6 시험이 봄)
    expect(within(card).getByTestId('v2l-detail').tagName).toBe('BUTTON');
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(seen.loc).toBe('?type=apt');
    expect(screen.queryByTestId('v2l-selected-card')).toBeNull();
  });
  it('담기 5곳 넘으면 안내', () => {
    useAnalysisStore.setState({ checkCart: [1, 2, 3, 4, 5].map((n) => ({ cx_id: `z${n}`, url_id: `z${n}`, name: `z${n}`, areas: [], added_at: '' })) });
    show('/list?c=fx-1', { viewport: 'mobile' });
    fireEvent.click(screen.getByTestId('v2l-cart-toggle'));
    expect(useAnalysisStore.getState().checkCart.length).toBe(5);
    // 옛 리스트와 같은 안내(확인 담기 hook 그대로)
    expect(screen.getByRole('status').textContent).toContain('5곳');
  });
  it('렌즈를 바꿔도 목록 순서는 그대로', () => {
    show('/list', { viewport: 'desktop' });
    const order = () => screen.getAllByTestId('v2l-card').map((e) => e.getAttribute('data-cx'));
    const before = order();
    fireEvent.click(within(screen.getByTestId('v2l-lens')).getByRole('button', { name: L.lens.remote_investor }));
    expect(within(screen.getByTestId('v2l-lens')).getByRole('button', { name: L.lens.remote_investor }).getAttribute('aria-pressed')).toBe('true');
    expect(order()).toEqual(before);
  });
});

describe('레이어', () => {
  it('켜고 끈 상태는 이 기기에만(localStorage), 범례는 켜진 것만', () => {
    show('/list', { viewport: 'mobile', initialLayerSheet: true });
    expect(screen.getByTestId('v2l-legend').textContent).toContain(L.legendReg);
    fireEvent.click(screen.getByTestId('v2l-layer-reg'));
    expect(JSON.parse(localStorage.getItem(LAYERS_KEY)!)).toMatchObject({ reg: false });
    // DS5-0: 범례 줄은 규제 하나뿐이라 규제를 끄면 범례가 사라진다
    expect(screen.queryByTestId('v2l-legend')).toBeNull();
    fireEvent.click(screen.getByTestId('v2l-layer-close'));
    expect(screen.queryByTestId('v2l-layer-sheet')).toBeNull();
  });
});
