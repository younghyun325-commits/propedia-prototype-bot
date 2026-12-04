/**
 * DS10 S2(= DS9 R2) 목록 예산 묶음·정렬·카드 세 줄 — 예산에 맞는 단지 → 예산을 넘는 단지(접힘) → 가격을 모르는 단지(접힘), 묶음 안 n/m → 가격 낮은 순,
 * 예산이 없으면 한 목록. 예산(돈 값)은 주소·console에 나가지 않는다.
 */
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { ListV2View } from '../../src/app/v2/list/ListV2';
import { budgetGroups, priceOnlyExcluded, sortItems } from '../../src/app/v2/list/listV2Model';
import { FIXTURE_ITEMS, FIXTURE_ROWS } from '../../src/app/v2/list/listFixture';
import { sortPriceOf } from '../../src/app/v2/list/priceView';
import { plainList as L } from '../../src/copy/plainList';
// DS12-B(D589) 묶음 머리줄 글은 plainGroups
import { plainGroups as G } from '../../src/copy/plainGroups';
import { listupRun } from '../../src/engine/listup/run';
import type { ListupItem } from '../../src/engine/listup/types';
import { clearAllState } from '../../src/dev/presets';
import { loadListupData } from '../../scripts/listup/loadData';
import { listupPresets } from '../../scripts/listup/presets';
import { ROOT, TODAY } from '../listup/helpers';

const priceOf = (rows: ReadonlyMap<string, never>) => (it: ListupItem) => sortPriceOf(rows.get(it.cx_id), it.fitAreas);

describe('budgetGroups(순수)', () => {
  const p = priceOf(FIXTURE_ROWS as never);
  it('예산이 없으면(모두 no_budget · 넘는 단지 없음) 묶지 않고 한 목록', () => {
    const items = FIXTURE_ITEMS.map((x) => ({ ...x, priceGroup: 'no_budget' as const }));
    const g = budgetGroups(items, [], 'match', p);
    expect(g.grouped).toBe(false);
    expect(g.all.map((x) => x.cx_id)).toEqual(sortItems(items, 'match', p).map((x) => x.cx_id));
    expect(g.fit).toEqual([]);
  });
  it('엔진 가격 묶음 그대로: known_fit → 맞음, 그 밖 → 모름, 넘는 단지는 따로 받은 목록', () => {
    const over = [{ ...FIXTURE_ITEMS[0]!, cx_id: 'ov-1' }];
    const g = budgetGroups(FIXTURE_ITEMS, over, 'match', p);
    expect(g.grouped).toBe(true);
    expect(g.fit.every((x) => x.priceGroup === 'known_fit')).toBe(true);
    expect(g.unknown.every((x) => x.priceGroup !== 'known_fit')).toBe(true);
    expect(g.over.map((x) => x.cx_id)).toEqual(['ov-1']);
    expect(g.fit.length + g.unknown.length).toBe(FIXTURE_ITEMS.length);
  });
  it('묶음 안 순서 = 맞은 수 많은 순 → 가격 낮은 순(가격 모름 뒤) → 이름', () => {
    const g = budgetGroups(FIXTURE_ITEMS, [], 'match', p);
    for (let i = 1; i < g.fit.length; i++) {
      const a = g.fit[i - 1]!;
      const b = g.fit[i]!;
      expect(a.metCount).toBeGreaterThanOrEqual(b.metCount);
      if (a.metCount === b.metCount) {
        const pa = p(a);
        const pb = p(b);
        if (pa !== null && pb !== null) expect(pa).toBeLessThanOrEqual(pb);
        if (pa === null) expect(pb).toBeNull();
      }
    }
  });
  it('가격 때문에만 빠진 단지 = 이유가 PRICE 하나', () => {
    const ids = priceOnlyExcluded([
      { cx_id: 'a', url_id: 'a', name: 'a', dong_name: 'd', type: 'apt', reasons: [{ code: 'PRICE' } as never] },
      { cx_id: 'b', url_id: 'b', name: 'b', dong_name: 'd', type: 'apt', reasons: [{ code: 'PRICE' } as never, { code: 'TYPE' } as never] },
      { cx_id: 'c', url_id: 'c', name: 'c', dong_name: 'd', type: 'apt', reasons: [] },
    ]);
    expect([...ids]).toEqual(['a']);
  });
});

// ── 실제 자료(프리셋) ──
const seen = { loc: '' };
function Loc() {
  const l = useLocation();
  useEffect(() => {
    seen.loc = l.search + l.hash;
  }, [l.search, l.hash]);
  return null;
}
beforeEach(() => {
  clearAllState();
  localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(() => new Promise<never>(() => {})));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('DS10 S2 실제 자료(N2c)', () => {
  const data = loadListupData(ROOT);
  const rows = new Map(data.master.complexes.map((r) => [r.cx_id, r]));
  const preset = listupPresets(ROOT).find((x) => x.id === 'N2c')!;
  const r = listupRun(preset.profile, data, { today: TODAY });
  const apt = (xs: readonly { type: string }[]) => xs.filter((x) => x.type === 'apt').length;

  it('예산이 있으면 세 묶음, 예산을 넘는 단지 = 가격 때문에만 빠진 단지(같은 엔진을 예산 없이 돌린 결과로 n/m)', () => {
    const logs: string[] = [];
    for (const k of ['log', 'info', 'warn', 'error', 'debug'] as const) vi.spyOn(console, k).mockImplementation((...a: unknown[]) => void logs.push(a.map(String).join(' ')));
    render(
      <MemoryRouter initialEntries={['/list?type=apt']}>
        <div data-ui="v2">
          <ListV2View items={r.items} excluded={r.excluded} relax={r.relax} rows={rows} today={TODAY} fields={preset.profile.fields} money={preset.profile.money} data={data} noMap viewport="desktop" />
        </div>
        <Loc />
      </MemoryRouter>,
    );
    const fit = r.items.filter((x) => x.type === 'apt' && x.priceGroup === 'known_fit').length;
    const unk = r.items.filter((x) => x.type === 'apt' && x.priceGroup !== 'known_fit').length;
    const overIds = priceOnlyExcluded(r.excluded.filter((x) => x.type === 'apt'));
    expect(screen.getByTestId('v2l-good').textContent).toContain(G.fitTitle(fit));
    expect(screen.getByTestId('v2l-over').textContent).toContain(G.overTitle(overIds.size));
    if (unk > 0) expect(screen.getByTestId('v2l-unknown').textContent).toContain(G.unknownTitle(unk));
    expect(fit + unk).toBe(apt(r.items));
    // 접힌 묶음을 펼치면 카드(빨강 점 — 지도와 같은 뜻)와 n/m 배지
    fireEvent.click(screen.getByTestId('v2l-over-toggle'));
    const first = within(screen.getByTestId('v2l-over')).getAllByTestId('v2l-card')[0]!;
    expect(overIds.has(first.getAttribute('data-cx')!)).toBe(true);
    expect(within(first).getByTestId('v2-fit-dot').getAttribute('data-color')).toBe('red');
    expect(within(first).getByTestId('v2-match').textContent).toMatch(/^\d+\/\d+$/);
    // 예산 안내 한 줄은 예산이 있으면 없음
    expect(screen.queryByTestId('v2l-budget-hint')).toBeNull();
    // 정렬 바꿔도 주소에는 보기 설정만 — 돈 값 없음
    fireEvent.change(screen.getByTestId('v2l-sort'), { target: { value: 'price_asc' } });
    const m = preset.profile.money!;
    for (const v of [m.lowMan, m.highMan, m.ownMoneyMan]) {
      expect(seen.loc).not.toContain(String(v));
      for (const l of logs) expect(l).not.toContain(String(v));
    }
    expect(seen.loc).not.toMatch(/억|만|money|budget|cash/);
  });

  it('카드 세 줄: ● 이름 n/m · 최근 실거래가 · 면적·거래 달(작은 회색) — 추정 시세·태그는 목록 카드에 없음', () => {
    render(
      <MemoryRouter initialEntries={['/list?type=apt']}>
        <div data-ui="v2">
          <ListV2View items={r.items} excluded={r.excluded} relax={r.relax} rows={rows} today={TODAY} fields={preset.profile.fields} money={preset.profile.money} data={data} noMap viewport="desktop" />
        </div>
      </MemoryRouter>,
    );
    const card = screen.getAllByTestId('v2l-card')[0]!;
    expect(within(card).getByTestId('v2-fit-dot')).toBeTruthy();
    expect(within(card).queryByTestId('v2-price-est')).toBeNull();
    expect(card.querySelector('.v2pc__tags')).toBeNull();
    expect(card.querySelector('[data-compact="1"]')).toBeTruthy();
  });

  it('예산이 없으면 묶지 않고 한 목록 + 예산 안내 한 줄', () => {
    const noMoney = listupRun({ ...preset.profile, money: null }, data, { today: TODAY });
    render(
      <MemoryRouter initialEntries={['/list?type=apt']}>
        <div data-ui="v2">
          <ListV2View items={noMoney.items} excluded={noMoney.excluded} relax={noMoney.relax} rows={rows} today={TODAY} fields={preset.profile.fields} money={null} data={data} noMap viewport="desktop" />
        </div>
      </MemoryRouter>,
    );
    expect(screen.getByTestId('v2l-good').getAttribute('data-grouped')).toBeNull();
    expect(screen.getByTestId('v2l-good').textContent).toContain(G.allTitle(apt(noMoney.items)));
    expect(screen.queryByTestId('v2l-over')).toBeNull();
    expect(screen.queryByTestId('v2l-unknown')).toBeNull();
    expect(screen.getByTestId('v2l-budget-hint').textContent).toContain(L.budgetHint);
  });
});
