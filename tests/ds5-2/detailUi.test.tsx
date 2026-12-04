/**
 * DS5-2 화면 — 그래프(점 개수 = 거래 수 · 3건 미만이면 목록 · 표 보기 내용 일치 · 평수·기간 칩), 전세·월세·평수 펼친 내용, 상세 구역 순서,
 * 살 수 있나 3상태 + **금액이 주소·fetch·console·분석 이벤트·sendBeacon으로 나가지 않음**(가로채서 확인).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PriceFlowBody from '../../src/app/v2/list/PriceFlowBody';
import { AreaBody, RentBody } from '../../src/app/v2/list/DetailMoreBody';
import ListDetail, { DETAIL_SECTIONS } from '../../src/app/v2/list/ListDetail';
import { resolveDetail } from '../../src/app/v2/list/detailModel';
import { FIXTURE_EXCLUDED, FIXTURE_ITEMS, FIXTURE_ROWS, FIXTURE_TODAY } from '../../src/app/v2/list/listFixture';
import { FLOW_COPY, ymText, type FlowPoint } from '../../src/app/v2/list/priceFlow';
import { wonFull } from '../../src/app/v2/list/priceView';
import type { IntakeFields } from '../../src/domain/intakeStored';

afterEach(cleanup);
const v2 = (el: React.ReactElement) => render(<MemoryRouter>{<div data-ui="v2">{el}</div>}</MemoryRouter>);
const pt = (d: string, p: number, band = '30', direct = false, floor: number | null = 7): FlowPoint => ({ band, d, p, m2: 84.9, floor, direct });

describe('가격 흐름 그래프', () => {
  const byBand = new Map<string, FlowPoint[]>([
    ['30', [pt('2026-10-02', 172000), pt('2026-07-02', 168000, '30', true), pt('2026-03-02', 160000), pt('2025-03-02', 150000)]],
    ['20', [pt('2026-09-02', 120000, '20'), pt('2026-05-02', 118000, '20')]],
  ]);
  it('점 개수 = 고른 기간·평수의 거래 수, 직거래는 회색 + 범례, 한 평수면 중앙값 선', () => {
    v2(<PriceFlowBody byBand={byBand} asOf="2026-11" band="30" />);
    expect(screen.getAllByTestId('v2pf-dot')).toHaveLength(3);
    expect(document.querySelectorAll('circle.v2pf-dot--direct')).toHaveLength(1);
    expect(document.querySelector('.v2pf-legend')?.textContent).toContain(FLOW_COPY.direct);
    expect(screen.getByTestId('v2pf-line')).toBeTruthy();
    fireEvent.click(screen.getByTestId('v2pf-period-y3'));
    expect(screen.getAllByTestId('v2pf-dot')).toHaveLength(4);
  });
  it('점을 누르면 가격 · 면적 · 층 · 달', () => {
    v2(<PriceFlowBody byBand={byBand} asOf="2026-11" band="30" />);
    fireEvent.click(screen.getAllByTestId('v2pf-dot').at(-1)!);
    expect(screen.getByTestId('v2pf-tip').textContent).toBe('17억 2,000만 원 · 85㎡ · 7층 · 2026년 10월');
  });
  it('숨은 표 = 점과 같은 거래, "그래프 대신 표로 보기"', () => {
    v2(<PriceFlowBody byBand={byBand} asOf="2026-11" band="30" />);
    const rows = within(screen.getByTestId('v2pf-sr-table')).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(screen.getAllByTestId('v2pf-dot').length);
    expect(rows[0]!.textContent).toBe(`${ymText('2026-10-02')}${wonFull(172000)}85㎡7층중개`);
    fireEvent.click(screen.getByTestId('v2pf-table-toggle'));
    expect(screen.queryByTestId('v2pf-svg')).toBeNull();
    expect(within(screen.getByTestId('v2pf-table')).getAllByRole('row')).toHaveLength(rows.length + 1);
  });
  it('3건 미만이면 그래프 대신 목록 · 평수 칩으로 바꿈 · 거래 없는 기간', () => {
    v2(<PriceFlowBody byBand={byBand} asOf="2026-11" band="20" />);
    expect(screen.queryByTestId('v2pf-svg')).toBeNull();
    expect(within(screen.getByTestId('v2pf-list')).getAllByRole('listitem')).toHaveLength(2);
    fireEvent.click(screen.getByTestId('v2pf-band-30'));
    expect(screen.getAllByTestId('v2pf-dot')).toHaveLength(3);
    cleanup();
    v2(<PriceFlowBody byBand={new Map([['30', [pt('2024-01-02', 1)]]])} asOf="2026-11" band="30" />);
    expect(screen.getByTestId('v2pf-none')).toBeTruthy();
  });
});

describe('전세·월세 · 평수 펼친 내용', () => {
  const fact = (id: string, value: unknown) => ({ id, value, unit: '', source: 's', as_of: '2026-11', status: 'ok' });
  it('전세(가운데 값 · 건수) · 월세 한 건 · 전세가율 + 무엇인가요', () => {
    const facts = {
      facts: [
        fact('rent.30.jeonse_median', 100000),
        fact('rent.30.jeonse_n', 3),
        fact('rent.30.recent', { contract_date: '2026-09-03', deposit_man: 10000, monthly_man: 250, floor: 3, area_m2: 84.1 }),
        fact('trade.30.points_36m', [
          ['2026-10-01', 200000, 84.9, 3, 0],
          ['2026-08-01', 200000, 84.9, 5, 0],
        ]),
      ],
    } as never;
    v2(<RentBody facts={facts} band="30" />);
    expect(screen.getByTestId('v2d-rent-body').textContent).toContain('10억 (최근 1년 3건 가운데 값)');
    expect(screen.getByTestId('v2d-rent-body').textContent).toContain('보증금 1억 · 월 250만 원 · 2026년 9월');
    expect(screen.getByTestId('v2d-jeonse-ratio').textContent).toBe('매매가의 약 50%가 전세예요');
    fireEvent.click(screen.getByTestId('v2d-ratio-what'));
    expect(screen.getByText('전세 가격을 매매 가격으로 나눈 값이에요')).toBeTruthy();
  });
  it('평수: 고른 평수 강조, 줄이 없으면 확인 불가 ?', () => {
    v2(<AreaBody facts={{ facts: [fact('complex.area_types_m2', [59.96, 84.97])] } as never} type="apt" prefer={['30']} />);
    const lines = screen.getAllByTestId('v2d-area-line');
    expect(lines.map((l) => l.textContent)).toEqual(['전용 59.96㎡ (약 18평)', '전용 84.97㎡ (약 25평)내가 고른 평수']);
    expect(lines[1]!.getAttribute('data-mine')).toBe('1');
    cleanup();
    v2(<AreaBody facts={{ facts: [] } as never} type="apt" prefer={[]} />);
    expect(screen.getByTestId('v2d-area-body').textContent).toBe('확인 불가 ?');
  });
});

describe('상세 구역 순서 · 살 수 있나', () => {
  const noop = () => {};
  const fields = (cash?: string): IntakeFields =>
    ({
      use: { value: 'live', source: 'user', confirmed: true, at: '2026-11-30T00:00:00Z' },
      ...(cash ? { cash_band: { value: cash, source: 'user', confirmed: true, at: '2026-11-30T00:00:00Z' } } : {}),
    }) as IntakeFields;
  const show = (id: string, f: IntakeFields) =>
    v2(<ListDetail target={resolveDetail(id, FIXTURE_ITEMS, FIXTURE_EXCLUDED, FIXTURE_ROWS)!} fields={f} today={FIXTURE_TODAY} desktop checked={false} cartFull={false} onCart={noop} faved={false} onFav={noop} onClose={noop} />);

  it('구역 순서 배열 = 가격 → 비교 → 구역 → 교육 → 생활(DS5-3) → 교통 → 단지 정보 → 중개사무소(DS5-5) → 지도 → 확인 → 내 AI(DS5-5)', async () => {
    // DS10 S9(D537) 'mine' 나에게 중요한 것 — 비교 바로 아래
    // DS10 S12: 공시 가격(D545)은 단지 정보 아래, 위치(D547)는 지도에 같이 보기 위
    expect(DETAIL_SECTIONS).toEqual(['price', 'cmp', 'mine', 'zoning', 'redev', 'edu', 'life', 'transit', 'info', 'official', 'brokers', 'where', 'layers', 'check', 'ai']);
    show('fx-1', fields('c9'));
    // DS5-5 C(D507): 아래쪽 구역은 미리 받는 따로 덩어리
    await screen.findByTestId('v2d-check');
    const ids = [...document.querySelectorAll('[data-testid="v2d-price"], [data-testid="v2d-permit"], [data-testid="v2d-zoning"], [data-testid="v2d-box-info"], [data-testid="v2d-check"]')].map((e) => e.getAttribute('data-testid'));
    expect(ids.indexOf('v2d-price')).toBe(0);
    expect(ids.indexOf('v2d-zoning')).toBeLessThan(ids.indexOf('v2d-box-info'));
    expect(ids.at(-1)).toBe('v2d-check');
    // DS12-B(D591) 살 수 있나는 "내 조건과 비교"의 예산 줄을 펼친 안(예산 줄이 없으면 가격 구역 안 맨 아래)
    expect(screen.getByTestId('v2d-afford').closest('[data-testid="v2d-row-budget-body"]')).not.toBeNull();
  });
  it('3상태: 현금으로 됨 · 더 필요 · 입력 안 함(+ 가진 돈 입력 링크) · 대출은 확인 전 배지만', () => {
    show('fx-1', fields('c10')); // 17억 2,000만 원 vs 10억 이상(아래쪽 10억)
    // DS10 S11(D540) 결과 한 줄만 짧게, 견준 기준·대출 확인 전·참고용은 "?" 안
    expect(screen.getByTestId('v2d-afford-main').textContent).toBe('약 7억 2천 모자라요');
    // DS12-B(D591) 예산 줄을 펼쳐야 "?"를 누를 수 있음
    fireEvent.click(screen.getByTestId('v2d-row-budget'));
    fireEvent.click(within(screen.getByTestId('v2d-afford-help')).getByRole('button'));
    expect(screen.getByTestId('v2d-afford-help').textContent).toContain('확인 전');
    cleanup();
    show('fx-6', fields('c3')); // 오피스텔 3억 1,000만 원 vs 3~4억
    expect(screen.getByTestId('v2d-afford-main').textContent).toBe('약 1천만 모자라요');
    cleanup();
    show('fx-6', fields('c4'));
    expect(screen.getByTestId('v2d-afford-main').textContent).toBe('가진 돈으로 살 수 있는 가격대예요');
    cleanup();
    show('fx-1', fields());
    expect(screen.getByTestId('v2d-afford-main').textContent).toBe('가진 돈을 입력하면 비교해 드려요');
    expect(screen.getByTestId('v2d-afford-link').getAttribute('href')).toBe('/profile?open=cash_band');
    expect(screen.queryByTestId('v2d-afford-loan')).toBeNull();
  });

  describe('금액이 밖으로 나가지 않음', () => {
    let calls: string[] = [];
    const rec = (...a: unknown[]) => calls.push(a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x) ?? String(x))).join(' '));
    beforeEach(() => {
      calls = [];
      vi.spyOn(globalThis, 'fetch').mockImplementation((...a: Parameters<typeof fetch>) => {
        rec(String(a[0]), a[1]?.body ?? '');
        return Promise.reject(new Error('offline'));
      });
      for (const k of ['log', 'info', 'warn', 'error', 'debug'] as const) vi.spyOn(console, k).mockImplementation(rec);
      vi.spyOn(window.history, 'pushState').mockImplementation((...a) => rec(String(a[2] ?? '')));
      vi.spyOn(window.history, 'replaceState').mockImplementation((...a) => rec(String(a[2] ?? '')));
      Object.defineProperty(navigator, 'sendBeacon', { value: vi.fn((u: string, b: unknown) => (rec(u, b), true)), configurable: true });
    });
    afterEach(() => vi.restoreAllMocks());
    it('살 수 있나를 그려도 fetch 주소·본문, console, 주소 바꾸기, sendBeacon에 금액·돈 구간이 없음', () => {
      show('fx-1', fields('c10'));
      expect(screen.getByTestId('v2d-afford-main').textContent).toContain('7억 2천');
      const out = calls.join('\n');
      for (const s of ['7억', '7억 2천', '72000', '10억', 'c10', 'cash', '17억', '172000']) expect(out.includes(s), s).toBe(false);
      expect(window.location.href).not.toMatch(/억|c10|cash/);
    });
  });
});
