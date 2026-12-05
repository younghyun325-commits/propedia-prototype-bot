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
import { plainGroups as G } from '../../src/copy/plainGroups';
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
  it('DS10 S2: 아파트 5곳 · 예산에 맞는 단지 4곳(맞은 수 → 가격 낮은 순) · 가격을 모르는 단지 1곳은 접힌 구역', () => {
    show('/list', { viewport: 'desktop' });
    expect(screen.getByTestId('v2l-count').textContent).toBe(L.count(5));
    const kids = [...screen.getByTestId('v2l-cards').children].map((e) => e.getAttribute('data-cx'));
    expect(kids).toEqual(['fx-3', 'fx-2', 'fx-1', 'fx-5']);
    expect(screen.getByTestId('v2l-good').textContent).toContain(G.fitTitle(4));
    const unk = screen.getByTestId('v2l-unknown');
    expect(unk.textContent).toContain(G.unknownTitle(1));
    expect(within(unk).queryAllByTestId('v2l-card')).toHaveLength(0);
    // 가격 때문에 빠진 단지가 없으면 "예산을 넘는 단지" 구역은 없음
    expect(screen.queryByTestId('v2l-over')).toBeNull();
    fireEvent.click(screen.getByTestId('v2l-unknown-toggle'));
    // 목록 카드는 세 줄 — 위치 없음 표시는 카드에서 빼고 상세로(카드에는 표시 속성만)
    const c5 = screen.getAllByTestId('v2l-card').find((e) => e.getAttribute('data-cx') === 'fx-5')!;
    expect(c5.getAttribute('data-noloc')).toBe('1');
    expect(c5.textContent).not.toContain(L.noLocation);
    // 가격 자료가 없는 단지는 "거래 기록이 없어요 · 확인 불가 ?", 가격 있는 단지는 첫 줄이 최근 실거래가
    const c4 = screen.getAllByTestId('v2l-card').find((e) => e.getAttribute('data-cx') === 'fx-4')!;
    expect(c4.textContent).toContain('거래 기록이 없어요 · 확인 불가 ?');
    const c1 = screen.getAllByTestId('v2l-card').find((e) => e.getAttribute('data-cx') === 'fx-1')!;
    expect(within(c1).getByTestId('v2-price-main').textContent).toBe('16억 5천 ~ 17억 8천');
    expect(within(c1).getByTestId('v2-match').textContent).toBe('2/2');
  });
  it('0곳이면 완화 제안', () => {
    show('/list', { viewport: 'desktop', items: [] });
    expect(screen.getByTestId('v2l-relax').textContent).toContain(L.relaxTitle);
  });
  it('안 맞는 단지 보기: 이유를 쉬운 말로', async () => {
    show('/list?view=excluded', { viewport: 'desktop' });
    const rows = await screen.findAllByTestId('v2l-xrow');
    expect(rows.map((r) => r.textContent)).toEqual([
      `[가상] 빠진 단지 1${L.reasons.PRICE}`,
      `[가상] 빠진 단지 2${L.reasons.NO_AREA}`,
      `[가상] 빠진 단지 3${L.reasons.REG}`,
    ]);
  });
});

describe('단지 고르기', () => {
  it('카드를 누르면 주소에 c만, 고른 카드 + 더보기, 담기 → 담았어요 ✓, Esc로 해제', async () => {
    show('/list?type=apt', { viewport: 'mobile' });
    fireEvent.click(screen.getByRole('button', { name: '[가상] 단지 3' }));
    expect(seen.loc).toBe('?type=apt&c=fx-3');
    expect(seen.loc).not.toMatch(/cash|area|억|만/);
    // DS14-C(D640) 고른 단지 카드는 고를 때 받는 묶음 — 그려질 때까지 기다림
    const card = await screen.findByTestId('v2l-selected-card');
    expect(within(card).getByTestId('v2l-why').textContent).toContain(L.matchOf(4, 2));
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
  it('담기 5곳 넘으면 안내', async () => {
    useAnalysisStore.setState({ checkCart: [1, 2, 3, 4, 5].map((n) => ({ cx_id: `z${n}`, url_id: `z${n}`, name: `z${n}`, areas: [], added_at: '' })) });
    show('/list?c=fx-1', { viewport: 'mobile' });
    fireEvent.click(await screen.findByTestId('v2l-cart-toggle'));
    expect(useAnalysisStore.getState().checkCart.length).toBe(5);
    // 옛 리스트와 같은 안내(확인 담기 hook 그대로)
    expect(screen.getByRole('status').textContent).toContain('5곳');
  });
  // DS10 S9(D537) 목적(store purpose)을 바꿔도 목록 순서는 그대로(D171). DS12-A(D585) 목적 고르기는 지도에서 `/profile` 첫 줄로 옮김 — 여기서는 store로 바꿈
  it('목적을 바꿔도 목록 순서는 그대로 · 지도 위 목적·조건 상자 없음', () => {
    show('/list', { viewport: 'desktop' });
    expect(screen.queryByTestId('v2l-lens')).toBeNull();
    const order = () => screen.getAllByTestId('v2l-card').map((e) => e.getAttribute('data-cx'));
    const before = order();
    act(() => useAnalysisStore.getState().setPurpose('remote_investor'));
    expect(order()).toEqual(before);
  });
});

describe('레이어', () => {
  it('켜고 끈 상태는 이 기기에만(localStorage), 범례는 켜진 것만', async () => {
    show('/list', { viewport: 'mobile', initialLayerSheet: true });
    expect(screen.getByTestId('v2l-legend').textContent).toContain(L.legendReg);
    // DS12-B(D589) 레이어 목록은 패널을 열 때 받는 묶음
    fireEvent.click(await screen.findByTestId('v2l-layer-reg'));
    expect(JSON.parse(localStorage.getItem(LAYERS_KEY)!)).toMatchObject({ reg: false });
    // DS5-0: 범례 줄은 규제 하나뿐이라 규제를 끄면 범례가 사라진다
    expect(screen.queryByTestId('v2l-legend')).toBeNull();
    fireEvent.click(screen.getByTestId('v2l-layer-close'));
    expect(screen.queryByTestId('v2l-layer-sheet')).toBeNull();
  });
});
