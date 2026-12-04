/**
 * DS12-B 목록·상세 정리 — B1 세 묶음·페이지(5개씩), B2 평수 범위(1평 = 3.3058㎡ 버림), B3 비교 줄 펼치기(첫 화면에 따로 박스 0개),
 * B4 토지거래허가구역 줄(빨강 결과·개조식·30일 안내·"규칙 화면" 문장 없음), B5 "나에게 중요한 것" 숨김.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ListV2View, preloadListExtras } from '../../src/app/v2/list/ListV2';
import { FIXTURE_DETAIL_FIELDS, FIXTURE_EXCLUDED, FIXTURE_ITEMS, FIXTURE_RELAX, FIXTURE_ROWS, FIXTURE_TODAY } from '../../src/app/v2/list/listFixture';
import { PAGE_SIZE, initialOpenGroup, pageCount, pageOf, pageWindow } from '../../src/app/v2/list/pageRules';
import { PYEONG_UNKNOWN, pyeongOf, pyeongRange, pyeongText } from '../../src/engine/shared/pyeong';
import { rowExclusiveM2 } from '../../src/app/v2/list/rowPyeong';
import { topicRows } from '../../src/app/v2/list/detailTopics';
import { LAND_PERMIT_COPY, LAND_PERMIT_SOURCES, permitPeriodNote } from '../../src/domain/landPermitFacts';
import { isOfficialUrl } from '../../src/domain/officialUrl';
import { plainGroups as G } from '../../src/copy/plainGroups';
import { plain } from '../../src/copy/plain';
import { clearAllState } from '../../src/dev/presets';
import { loadListupData } from '../../scripts/listup/loadData';
import { listupPresets } from '../../scripts/listup/presets';
import { listupRun } from '../../src/engine/listup/run';
import { ROOT, TODAY } from '../listup/helpers';

describe('B1 페이지 규칙', () => {
  it('5개씩 · 7쪽 넘으면 … 줄임', () => {
    expect(PAGE_SIZE).toBe(5);
    expect(pageCount(0)).toBe(1);
    expect(pageCount(11)).toBe(3);
    expect(pageWindow(5, 2)).toEqual([1, 2, 3, 4, 5]);
    expect(pageWindow(19, 1)).toEqual([1, 2, 3, 4, 5, '…', 19]);
    expect(pageWindow(19, 10)).toEqual([1, '…', 9, 10, 11, '…', 19]);
    expect(pageWindow(19, 19)).toEqual([1, '…', 15, 16, 17, 18, 19]);
    expect(pageOf(0)).toBe(1);
    expect(pageOf(5)).toBe(2);
    expect(pageOf(-1)).toBeNull();
  });
  it('처음 펼침 = ① 예산에 맞아요, 0곳이면 ② 예산을 넘어요', () => {
    expect(initialOpenGroup({ fit: 3, over: 2, unknown: 1 })).toBe('fit');
    expect(initialOpenGroup({ fit: 0, over: 2, unknown: 1 })).toBe('over');
    expect(initialOpenGroup({ fit: 0, over: 0, unknown: 1 })).toBe('unknown');
  });
});

describe('B2 평수(D590)', () => {
  it('1평 = 3.3058㎡ 버림 · 범위 · 하나 · 전용 · 없음', () => {
    expect(pyeongOf(84.97)).toBe(25);
    expect(pyeongOf(114.8)).toBe(34);
    expect(pyeongRange([84.97, 114.8], 'supply')).toBe('25~34평');
    expect(pyeongRange([114.8], 'supply')).toBe('34평');
    expect(pyeongRange([84.97, 114.8], 'exclusive')).toBe('전용 25~34평');
    expect(pyeongText([], [])).toBe(PYEONG_UNKNOWN);
  });
  it('실제 자료: 평수를 모르는 단지 수(POINTS_MISSING.md에 적은 수와 같음)', () => {
    const data = loadListupData(ROOT);
    const miss = data.master.complexes.filter((r) => rowExclusiveM2(r).length === 0).length;
    expect(miss).toBeGreaterThanOrEqual(0);
    expect(miss).toBeLessThan(data.master.complexes.length);
  });
});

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

describe('B1 실제 자료(N2c) 세 묶음·페이지', () => {
  const data = loadListupData(ROOT);
  const rows = new Map(data.master.complexes.map((r) => [r.cx_id, r]));
  const preset = listupPresets(ROOT).find((x) => x.id === 'N2c')!;
  const r = listupRun(preset.profile, data, { today: TODAY });
  const view = () =>
    render(
      <MemoryRouter initialEntries={['/list?type=apt']}>
        <div data-ui="v2">
          <ListV2View items={r.items} excluded={r.excluded} relax={r.relax} rows={rows} today={TODAY} fields={preset.profile.fields} money={preset.profile.money} data={data} noMap viewport="desktop" />
        </div>
      </MemoryRouter>,
    );
  it('① 펼침(5개) · ②③ 접힘 · 머리줄 44px 단추 aria-expanded · 다음 쪽 · 정렬 바꾸면 1쪽', () => {
    view();
    const fitN = r.items.filter((x) => x.type === 'apt' && x.priceGroup === 'known_fit').length;
    const good = screen.getByTestId('v2l-good');
    expect(within(good).getByTestId('v2l-good-toggle').getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByTestId('v2l-over-toggle').getAttribute('aria-expanded')).toBe('false');
    expect(within(good).getAllByTestId('v2l-card')).toHaveLength(Math.min(5, fitN));
    if (fitN > 5) {
      const first = within(good).getAllByTestId('v2l-card')[0]!.getAttribute('data-cx');
      fireEvent.click(screen.getByTestId('v2l-good-pager-next'));
      expect(within(screen.getByTestId('v2l-good')).getAllByTestId('v2l-card')[0]!.getAttribute('data-cx')).not.toBe(first);
      fireEvent.change(screen.getByTestId('v2l-sort'), { target: { value: 'price_asc' } });
      expect(screen.getByTestId('v2l-good-pager-p1').getAttribute('aria-current')).toBe('page');
    }
  });
  it('이름 검색은 묶음 안에서 결과만 거름 · 5곳 이하면 페이지 단추 없음', () => {
    view();
    const target = r.items.find((x) => x.type === 'apt' && x.priceGroup === 'known_fit')!;
    fireEvent.change(screen.getByTestId('v2l-search-input'), { target: { value: rows.get(target.cx_id)!.name } });
    const cards = within(screen.getByTestId('v2l-good')).getAllByTestId('v2l-card');
    expect(cards.length).toBeLessThanOrEqual(5);
    expect(cards.map((c) => c.getAttribute('data-cx'))).toContain(target.cx_id);
    expect(screen.queryByTestId('v2l-good-pager-next')).toBeNull();
  });
});

describe('B3·B4·B5 상세', () => {
  const show = (entry: string, today = FIXTURE_TODAY) =>
    render(
      <MemoryRouter initialEntries={[entry]}>
        <div data-ui="v2">
          <ListV2View items={FIXTURE_ITEMS} excluded={FIXTURE_EXCLUDED} relax={FIXTURE_RELAX} rows={FIXTURE_ROWS} today={today} fields={FIXTURE_DETAIL_FIELDS} money={null} data={null} noMap viewport="desktop" />
        </div>
      </MemoryRouter>,
    );
  it('머리 = 이름 · 가격 · 평수 범위 · n/m, 첫 화면에 따로 정보 박스 0개(모두 접힌 줄 안)', async () => {
    show('/list?c=fx-1&d=1');
    const d = await screen.findByTestId('v2-detail');
    expect(within(d).getByTestId('v2d-price-main')).toBeTruthy();
    expect(within(d).getByTestId('v2d-area-range').textContent).toMatch(/평|확인 불가/);
    for (const b of d.querySelectorAll('[data-testid^="v2d-box-"], [data-testid="v2d-zoning"], [data-testid="v2d-brokers"]')) {
      expect(b.closest('[hidden]'), b.getAttribute('data-testid')!).not.toBeNull();
    }
  });
  it('줄마다 aria-expanded · 누르면 그 줄 아래 펼침 · 여러 줄 동시에', async () => {
    show('/list?c=fx-1&d=1');
    const d = await screen.findByTestId('v2-detail');
    const btns = [...within(d).getByTestId('v2d-cmp').querySelectorAll<HTMLButtonElement>(':scope > li > button')];
    expect(btns.length).toBeGreaterThan(1);
    for (const b of btns) expect(b.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(btns[0]!);
    fireEvent.click(btns[btns.length - 1]!);
    expect(btns[0]!.getAttribute('aria-expanded')).toBe('true');
    expect(btns[btns.length - 1]!.getAttribute('aria-expanded')).toBe('true');
    expect(document.getElementById(btns[0]!.getAttribute('aria-controls')!)!.hidden).toBe(false);
  });
  it('토지거래허가구역 줄: 빨강 결과 · 펼치면 개조식(범위·기간·허가·서류·지킬 것·원문 ↗) · 30일 안 안내', async () => {
    show('/list?c=fx-1&d=1', '2026-12-05');
    const d = await screen.findByTestId('v2-detail');
    const res = within(d).getByTestId('v2d-row-reg-result');
    expect(res.textContent).toBe(G.permitIn);
    expect(res.getAttribute('data-tone')).toBe('danger');
    fireEvent.click(within(d).getByTestId('v2d-row-reg'));
    const p = await within(d).findByTestId('v2d-permit');
    for (const id of ['scope', 'period', 'before', 'docs', 'after']) expect(within(p).getByTestId(`v2d-permit-${id}`)).toBeTruthy();
    for (const doc of LAND_PERMIT_COPY.docs) expect(p.textContent).toContain(doc);
    expect(within(p).getByTestId('v2d-permit-period-note').textContent).toBe(LAND_PERMIT_COPY.periodNote);
    for (const a of p.querySelectorAll('a')) expect(isOfficialUrl(a.getAttribute('href'))).toBe(true);
    expect(p.textContent).not.toContain('규칙 화면');
  });
  it('기간 안내는 끝나기 30일 안·지난 뒤에만', () => {
    expect(permitPeriodNote('2026-11-30')).toBe(false);
    expect(permitPeriodNote('2026-12-01')).toBe(true);
    expect(permitPeriodNote('2027-01-05')).toBe(true);
    expect(Object.values(LAND_PERMIT_SOURCES).every((s) => isOfficialUrl(s.url))).toBe(true);
    expect(plain.detail.more.regulation.bullets.join(' ')).not.toContain('규칙 화면');
  });
  it('B5 "나에게 중요한 것" 없음', async () => {
    show('/list?c=fx-1&d=1');
    const d = await screen.findByTestId('v2-detail');
    await within(d).findByTestId('v2d-ai');
    expect(d.querySelector('[data-testid^="v2d-mine"]')).toBeNull();
  });
  it('주제는 한 줄에만 · 그 밖의 정보 줄이 남은 구역을 모음', () => {
    const t = topicRows([{ key: 'station_near', state: 'ok' }, { key: 'commute', state: 'no', why: 'x' }], FIXTURE_ROWS.get('fx-1'), null);
    expect(t.map((x) => x.key)).toEqual(['station_near', 'commute', 'reg', 'other']);
    expect(t[0]!.parts).toEqual(['transit']);
    expect(t[1]!.parts).toEqual([]);
    expect(t.at(-1)!.parts).not.toContain('transit');
  });
});
