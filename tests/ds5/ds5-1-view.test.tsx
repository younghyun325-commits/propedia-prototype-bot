/**
 * DS5-1 B·D 화면: 정렬 고르기(주소에 sort만) · 단지별/동별 · 동 머리 접기 · 검색(조건 밖 단지도, 고르면 상세 — 검색어는 주소에 없음).
 */
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { ListV2View, type ListV2ViewProps } from '../../src/app/v2/list/ListV2';
import { FIXTURE_EXCLUDED, FIXTURE_FIELDS, FIXTURE_ITEMS, FIXTURE_RELAX, FIXTURE_ROWS, FIXTURE_TODAY } from '../../src/app/v2/list/listFixture';
import { plainList as L } from '../../src/copy/plainList';
import { clearAllState } from '../../src/dev/presets';

const seen = { loc: '' };
function Loc() {
  const l = useLocation();
  useEffect(() => {
    seen.loc = l.search;
  }, [l.search]);
  return null;
}
const rows = new Map([...FIXTURE_ROWS, ['fx-x1', { ...FIXTURE_ROWS.get('fx-1')!, cx_id: 'fx-x1', url_id: 'fx-x1', name: '[가상] 빠진 단지 1' }]]);
function show(entry = '/list', o: Partial<ListV2ViewProps> = {}) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <div data-ui="v2">
        <ListV2View items={FIXTURE_ITEMS} excluded={FIXTURE_EXCLUDED} relax={FIXTURE_RELAX} rows={rows} today={FIXTURE_TODAY} fields={FIXTURE_FIELDS} money={null} data={null} noMap viewport="desktop" {...o} />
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

const cardIds = () => screen.getAllByTestId('v2l-card').map((e) => e.getAttribute('data-cx'));

describe('DS5-1 정렬', () => {
  it('가격 낮은 순으로 바꾸면 예산에 맞는 단지 구역 안 순서가 바뀌고 주소에는 sort만', () => {
    show();
    fireEvent.change(screen.getByTestId('v2l-sort'), { target: { value: 'price_asc' } });
    // DS10 S2: 예산에 맞는 단지(known_fit)만 펼친 구역에 — 가격 모르는 fx-4는 접힌 "가격을 모르는 단지"
    expect(cardIds()).toEqual(['fx-5', 'fx-3', 'fx-2', 'fx-1']);
    expect(seen.loc).toBe('?sort=price_asc');
    for (const o of screen.getByTestId('v2l-sort').querySelectorAll('option')) expect(o.textContent).not.toMatch(/순위|점수|추천/);
  });
});

describe('DS5-1 동별 보기', () => {
  it('동 머리(경로 · 색 점 개수) · 누르면 접힘 · 지도 단추', async () => {
    show('/list?group=dong');
    // DS12-B(D589) 동별 보기는 그 보기를 열 때 받는 묶음
    const dongs = await screen.findAllByTestId('v2l-dong');
    expect(dongs).toHaveLength(1);
    // DS10 S2: "강남구 전체 › 개포동" + 초록·파랑·노랑 개수(지도 유리 상자와 같은 셈)
    expect(dongs[0]!.textContent).toContain(`${L.dongPathRoot} ›`);
    expect(dongs[0]!.textContent).toContain('개포동');
    expect(within(dongs[0]!).getByTestId('v2l-dong-dots').getAttribute('aria-label')).toMatch(/^초록 \d+곳, 파랑 \d+곳, 노랑 \d+곳$/);
    expect(within(dongs[0]!).getAllByTestId('v2l-card')).toHaveLength(5);
    fireEvent.click(screen.getByTestId('v2l-dong-toggle'));
    expect(within(screen.getByTestId('v2l-dong')).queryAllByTestId('v2l-card')).toHaveLength(0);
    expect(screen.getByTestId('v2l-dong-map').getAttribute('aria-label')).toBe(L.dongMap('개포동'));
  });
});

describe('DS5-1 단지 검색', () => {
  it('이름으로 찾기 — 조건 밖 단지도, 4/7 배지·가격 한 줄, 고르면 상세(주소에 검색어 없음)', () => {
    show();
    const input = screen.getByTestId('v2l-search-input');
    fireEvent.change(input, { target: { value: '빠진' } });
    const row = screen.getAllByTestId('v2l-search-row');
    expect(row).toHaveLength(1);
    expect(row[0]!.textContent).toContain(L.searchOutside);
    fireEvent.change(input, { target: { value: '단지 1' } });
    const hit = screen.getAllByTestId('v2l-search-row').find((r) => r.getAttribute('data-cx') === 'fx-1')!;
    expect(hit.textContent).toContain('2/2');
    expect(hit.textContent).toContain('16억 5천 ~ 17억 8천');
    fireEvent.click(hit);
    expect(seen.loc).toBe('?c=fx-1&d=1');
    expect(seen.loc).not.toContain(encodeURIComponent('단지'));
  });
  it('찾지 못하면 한 줄 안내', () => {
    show();
    fireEvent.change(screen.getByTestId('v2l-search-input'), { target: { value: '없는이름' } });
    expect(screen.getByRole('listbox').textContent).toContain(L.searchNone);
  });
});
