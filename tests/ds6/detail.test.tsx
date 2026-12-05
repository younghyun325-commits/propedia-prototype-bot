/**
 * DS6 P1·DS6-1·DS6-2: "모두 맞아요" 0곳 안내(가장 많이 막는 조건), 상세 변환(맞음·일부·가격 모름·빠진 단지), 주소 규칙(`?c=&d=1`만),
 * 상세 열기·닫기(뒤로·Esc·포커스), 담기 5곳 제한·빼기 + 되돌리기, 저장 버전 v19 그대로.
 */
import { useEffect } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { ListV2View, preloadListExtras, type ListV2ViewProps } from '../../src/app/v2/list/ListV2';
import ListDetail from '../../src/app/v2/list/ListDetail';
import { FIXTURE_DETAIL_FIELDS, FIXTURE_EXCLUDED, FIXTURE_FIELDS, FIXTURE_ITEMS, FIXTURE_RELAX, FIXTURE_ROWS, FIXTURE_TODAY } from '../../src/app/v2/list/listFixture';
import { BLOCKER_ORDER, DETAIL_HREF, blockerHref, topBlocker, withDetail, withSelected } from '../../src/app/v2/list/listV2Model';
import { resolveDetail } from '../../src/app/v2/list/detailModel';
import { compareRows, summaryCounts } from '../../src/app/v2/list/detailCompare';
import { plainList as L } from '../../src/copy/plainList';
import { plainDetail as D } from '../../src/copy/plainDetail';
import { BANNED_WORDS } from '../../src/copy/glossary';
import { useAnalysisStore } from '../../src/store/analysis';
import { clearAllState } from '../../src/dev/presets';
import type { ExcludeCode } from '../../src/engine/listup/types';

const seen = { loc: '' };
function Loc() {
  const l = useLocation();
  useEffect(() => {
    seen.loc = l.search;
  }, [l.search]);
  return null;
}
function show(entry: string, o: Partial<ListV2ViewProps> = {}) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <div data-ui="v2">
        <ListV2View items={FIXTURE_ITEMS} excluded={FIXTURE_EXCLUDED} relax={FIXTURE_RELAX} rows={FIXTURE_ROWS} today={FIXTURE_TODAY} fields={FIXTURE_DETAIL_FIELDS} money={null} data={null} noMap {...o} />
      </div>
      <Loc />
    </MemoryRouter>,
  );
}
const ex = (...codes: ExcludeCode[]) => ({ reasons: codes.map((code) => ({ code })) });

beforeAll(async () => {
  await preloadListExtras();
});
beforeEach(() => {
  clearAllState();
  localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(() => new Promise<never>(() => {})));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P1 가장 많이 막는 조건', () => {
  it('단지 수가 가장 많은 이유 · 한 단지의 같은 이유는 한 번', () => {
    expect(topBlocker([ex('PRICE', 'PRICE'), ex('NO_AREA'), ex('NO_AREA')])).toBe('NO_AREA');
  });
  it('동점이면 앞 순서(TYPE → NO_AREA → PRICE → REG → COMMUTE → MUST)', () => {
    expect(BLOCKER_ORDER).toEqual(['TYPE', 'NO_AREA', 'PRICE', 'REG', 'COMMUTE', 'MUST']);
    expect(topBlocker([ex('MUST'), ex('PRICE')])).toBe('PRICE');
    expect(topBlocker([ex('REG', 'TYPE')])).toBe('TYPE');
  });
  it('모두 0(빠진 단지 없음)이면 칩 없음', () => {
    expect(topBlocker([])).toBeNull();
  });
  it('칩은 그 조건을 고치는 직접 고르기 줄로 — 금액 없음', () => {
    expect(blockerHref('PRICE')).toBe('/profile?open=cash_band');
    for (const c of BLOCKER_ORDER) expect(L.blocker[c]).not.toMatch(/\d/);
  });
  it('DS10 S2: "예산에 맞는 단지" 0곳(가격 모름만 남음) → 안내 + 칩, 1곳 이상이면 안내 없음', () => {
    const some = FIXTURE_ITEMS.filter((x) => x.cx_id === 'fx-4');
    show('/list', { items: some, viewport: 'desktop' });
    const n = screen.getByTestId('v2l-noall');
    expect(n.textContent).toContain(L.noAll);
    // 가상 자료의 빠진 단지: PRICE·NO_AREA·REG 한 곳씩 → 동점, 앞 순서 NO_AREA
    expect(within(n).getByTestId('v2l-blocker').getAttribute('href')).toBe('/profile?open=area_m2');
    for (const w of BANNED_WORDS) expect(n.textContent).not.toContain(w);
    cleanup();
    show('/list', { viewport: 'desktop' });
    expect(screen.queryByTestId('v2l-noall')).toBeNull();
  });
});

describe('DS6-1 상세 변환', () => {
  const rowsOf = (u: string) => compareRows(resolveDetail(u, FIXTURE_ITEMS, FIXTURE_EXCLUDED, FIXTURE_ROWS)!, FIXTURE_DETAIL_FIELDS);
  it('모두 맞음: 집 종류·평수·예산·꼭 원한 조건 모두 맞아요', () => {
    const r = rowsOf('fx-1');
    expect(r.map((x) => `${x.key}:${x.state}`)).toEqual(['type:ok', 'area:ok', 'budget:ok', 'must:ok']);
    expect(summaryCounts(r)).toEqual({ total: 4, ok: 4 });
  });
  it('일부만 맞음: 꼭 원한 조건(역) 아니에요 — 이유는 리스트 이유 표 그대로', () => {
    const r = rowsOf('fx-3');
    expect(r.find((x) => x.key === 'must')).toEqual({ key: 'must', state: 'no', why: L.reasons.MUST });
  });
  it('가격 모름: 예산 확인 불가', () => {
    expect(rowsOf('fx-4').find((x) => x.key === 'budget')?.state).toBe('unknown');
  });
  it('빠진 단지: 엔진 이유만 아니에요, 끝까지 보지 않은 칸은 확인 불가', () => {
    const r = rowsOf('fx-x3');
    expect(r.find((x) => x.key === 'permit')).toEqual({ key: 'permit', state: 'no', why: L.reasons.REG });
    expect(r.find((x) => x.key === 'budget')?.state).toBe('unknown');
    expect(r.find((x) => x.key === 'type')?.state).toBe('ok');
  });
  it('확인된 칸이 없으면 칸 줄은 없고 엔진이 판정한 조건만 · 마스터 줄만이면 비교 줄 없음 · 못 찾은 주소는 null', () => {
    expect(compareRows(resolveDetail('fx-1', FIXTURE_ITEMS, FIXTURE_EXCLUDED, FIXTURE_ROWS)!, {}).map((x) => x.key)).toEqual(['station_near']);
    expect(compareRows({ kind: 'master', row: FIXTURE_ROWS.get('fx-1')! }, {})).toEqual([]);
    expect(resolveDetail('nope', FIXTURE_ITEMS, FIXTURE_EXCLUDED, FIXTURE_ROWS)).toBeNull();
  });
  it('가격 모름 화면: 확인 불가 ? + 가격 자료가 아직 없어요, 금지어·도보 없음, 직선거리', async () => {
    const t = resolveDetail('fx-4', FIXTURE_ITEMS, FIXTURE_EXCLUDED, FIXTURE_ROWS)!;
    const noop = () => {};
    // DS5-2: 살 수 있나의 "가진 돈 입력하기" 링크(앱 안 이동)가 있어 라우터 안에서 그린다(앱에서도 늘 라우터 안)
    render(
      <MemoryRouter>
        <div data-ui="v2">
          <ListDetail target={t} fields={FIXTURE_DETAIL_FIELDS} today={FIXTURE_TODAY} desktop checked={false} cartFull={false} onCart={noop} faved={false} onFav={noop} onClose={noop} />
        </div>
      </MemoryRouter>,
    );
    // DS5-1: 가격 맨 위 — 거래 기록이 없으면 "거래 기록이 없어요 · 확인 불가 ?"
    expect(screen.getByTestId('v2d-price-none').textContent).toBe('거래 기록이 없어요 · 확인 불가 ?');
    // DS5-5 C(D507): 아래쪽 구역은 미리 받는 따로 덩어리 — 붙은 뒤 전체 글을 본다
    await screen.findByTestId('v2d-check');
    const all = screen.getByTestId('v2-detail').textContent ?? '';
    for (const w of BANNED_WORDS) expect(all).not.toContain(w);
    // 단지 정보 박스(마스터 줄만으로도) — 지은 해 한 줄
    expect(screen.getByTestId('v2d-box-info').textContent).toMatch(/년에 지었어요 · \d+년 됐어요|지은 해는 확인 불가 \?/);
    // 허가 구역(가상 자료 규제 id) → 빨간 테두리 더보기
    expect(screen.getByTestId('v2d-permit')).toBeTruthy();
  });
});

describe('DS6-1 주소와 열기·닫기', () => {
  it('주소는 c·d(+ 보기 설정)만 — 다른 단지를 고르면 d가 빠짐', () => {
    expect(withDetail('?type=apt', 'fx-3')).toBe('?type=apt&c=fx-3&d=1');
    expect(withDetail('?type=apt&c=fx-3&d=1', null)).toBe('?type=apt&c=fx-3');
    expect(withSelected('?c=fx-3&d=1', 'fx-1')).toBe('?c=fx-1');
    expect(DETAIL_HREF('a b')).toBe('/list?c=a%20b&d=1');
  });
  it('자세히 보기 → 상세(주소 c·d만, 돈·조건 값 없음) → Esc로 닫고 고른 카드로', async () => {
    show('/list?type=apt&c=fx-3', { viewport: 'desktop' });
    // DS14-C(D640) 고른 단지 카드는 늦게 받는 묶음
    const btn = within(await screen.findByTestId('v2l-selected-card')).getByTestId('v2l-detail');
    btn.focus();
    fireEvent.click(btn);
    expect(seen.loc).toBe('?type=apt&c=fx-3&d=1');
    expect(seen.loc).not.toMatch(/cash|band|area|must|억|만/);
    const d = await screen.findByTestId('v2-detail');
    expect(document.activeElement).toBe(within(d).getByTestId('v2d-title'));
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(seen.loc).toBe('?type=apt&c=fx-3');
    expect(screen.queryByTestId('v2-detail')).toBeNull();
  });
  it('직접 접속: 빠진 단지도 열림, 모르는 단지는 안내', async () => {
    show('/list?c=fx-x3&d=1', { viewport: 'mobile' });
    expect((await screen.findByTestId('v2-detail')).getAttribute('data-kind')).toBe('excluded');
    cleanup();
    show('/list?c=nope&d=1', { viewport: 'mobile' });
    expect(screen.getByTestId('v2-detail-missing').textContent).toContain(L.detailMissing);
  });
  it('고정 바: 담기 → 담았어요 · 빼기, 찜 하트 켜고 끄기', async () => {
    show('/list?c=fx-1&d=1', { viewport: 'mobile' });
    const cartBtn = await screen.findByTestId('v2d-cart');
    fireEvent.click(cartBtn);
    expect(useAnalysisStore.getState().checkCart.map((x) => x.cx_id)).toEqual(['fx-1']);
    expect(screen.getByTestId('v2d-cart').textContent).toBe(D.cartRemove);
    fireEvent.click(screen.getByTestId('v2d-heart'));
    expect(useAnalysisStore.getState().favorites.map((f) => f.key)).toEqual(['complex:fx-1']);
    expect(screen.getByTestId('v2d-heart').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByTestId('v2d-heart'));
    expect(useAnalysisStore.getState().favorites).toEqual([]);
  });
  it('5곳이 차면 담기 비활성 + 이유(숨기지 않음)', async () => {
    useAnalysisStore.setState({ checkCart: [1, 2, 3, 4, 5].map((n) => ({ cx_id: `z${n}`, url_id: `z${n}`, name: `z${n}`, areas: [], added_at: '' })) });
    show('/list?c=fx-1&d=1', { viewport: 'mobile' });
    const b = (await screen.findByTestId('v2d-cart')) as HTMLButtonElement;
    expect(b.disabled).toBe(true);
    expect(screen.getByTestId('v2d-bar').textContent).toContain(D.cartFullWhy);
  });
});

describe('DS6-2 담기 시트', () => {
  const put = (ids: string[]) => useAnalysisStore.setState({ checkCart: ids.map((id, i) => ({ cx_id: id, url_id: id, name: id, areas: [], added_at: `t${i}` })) });
  it('알약 → 시트, 빼기 → 3초 되돌리기(원래 자리), 요청하기는 지금 요청 화면으로', async () => {
    put(['fx-1', 'fx-3', 'fx-x1']);
    show('/list', { viewport: 'desktop' });
    fireEvent.click(screen.getByTestId('v2l-cart-pill'));
    const sheet = await screen.findByTestId('v2-cart-sheet');
    expect(within(sheet).getAllByTestId('v2c-row')).toHaveLength(3);
    // 지금 조건에서 빠진 단지 줄
    expect(within(sheet).getByTestId('v2c-gone').textContent).toBe(D.cart.gone);
    expect(within(sheet).getByTestId('v2c-request').getAttribute('href')).toBe('/check/new');
    fireEvent.click(within(sheet).getAllByTestId('v2c-remove')[1]!);
    expect(useAnalysisStore.getState().checkCart.map((x) => x.cx_id)).toEqual(['fx-1', 'fx-x1']);
    fireEvent.click(screen.getByTestId('v2c-undo'));
    expect(useAnalysisStore.getState().checkCart.map((x) => x.cx_id)).toEqual(['fx-1', 'fx-3', 'fx-x1']);
  });
  it('되돌리기 알림은 3초 뒤 사라짐 · 다 빼면 빈 상태 + 지도에서 고르기', async () => {
    vi.useFakeTimers();
    try {
      put(['fx-1']);
      show('/list', { viewport: 'mobile', initialSnap: 'full' });
      fireEvent.click(screen.getByTestId('v2l-cart-pill'));
      await act(async () => {});
      fireEvent.click(screen.getByTestId('v2c-remove'));
      expect(screen.getByTestId('v2c-empty').textContent).toContain(D.cart.empty);
      expect(screen.getByTestId('v2c-undo-toast')).toBeTruthy();
      act(() => {
        vi.advanceTimersByTime(3100);
      });
      expect(screen.queryByTestId('v2c-undo-toast')).toBeNull();
      fireEvent.click(screen.getByTestId('v2c-pick'));
      expect(screen.queryByTestId('v2-cart-sheet')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
  it('5곳이면 안내', async () => {
    put(['fx-1', 'fx-2', 'fx-3', 'fx-4', 'fx-5']);
    show('/list', { viewport: 'desktop' });
    fireEvent.click(screen.getByTestId('v2l-cart-pill'));
    expect((await screen.findByTestId('v2c-full')).textContent).toBe(D.cart.full);
  });
  it('저장 구조 그대로: persist 버전 19, 담기 칸 모양 그대로', () => {
    const opts = (useAnalysisStore as unknown as { persist: { getOptions: () => { version: number } } }).persist.getOptions();
    expect(opts.version).toBe(19);
    put(['fx-1']);
    expect(Object.keys(useAnalysisStore.getState().checkCart[0]!).sort()).toEqual(['added_at', 'areas', 'cx_id', 'name', 'url_id']);
  });
});

describe('기존 리스트 조건(가상) 그대로', () => {
  it('FIXTURE_FIELDS로도 상세가 열림(비교 줄 = 평수 + 엔진이 판정한 그 밖 조건)', async () => {
    show('/list?c=fx-1&d=1', { viewport: 'desktop', fields: FIXTURE_FIELDS });
    const d = await screen.findByTestId('v2-detail');
    // DS5-1: 정보 박스 줄도 data-key가 있어 비교 목록 안만 본다
    // DS12-B B3(D591) 조건 줄 뒤에 규제 줄·그 밖의 정보 줄(줄 안에 펼친 정보 박스가 있어 바로 아래 줄만 셈)
    const rows = [...within(d).getByTestId('v2d-cmp').children].map((e) => e.getAttribute('data-key'));
    expect(rows.slice(0, 2)).toEqual(['area', 'station_near']);
    expect(rows.slice(2).filter((k) => k !== 'plan')).toEqual(['reg', 'other']);
  });
  it('일부만 맞는 단지: 리스트 카드의 맞은 수와 상세 요약이 어긋나지 않음(그 밖 조건도 줄로)', () => {
    const t = resolveDetail('fx-3', FIXTURE_ITEMS, FIXTURE_EXCLUDED, FIXTURE_ROWS)!;
    const r = compareRows(t, FIXTURE_DETAIL_FIELDS);
    expect(r.map((x) => `${x.key}:${x.state}`)).toEqual(['type:ok', 'area:ok', 'budget:ok', 'must:no', 'newish:ok', 'large_complex:unknown']);
    expect(r.find((x) => x.key === 'newish')?.label).toBe(L.cond.newish.name);
  });
});
