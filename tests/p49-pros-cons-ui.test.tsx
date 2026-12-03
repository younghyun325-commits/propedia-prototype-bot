/**
 * P49 B-2 단지 카드 "좋은 점·아쉬운 점" 섹션: 자리("왜 이 색이에요?" 바로 위)·기본 접힘·머리 요약, 줄 수 한도·더 보기, 출처 줄·규제 화면 링크,
 * 고정 문구, 조건 없음·예산 없음 안내, 흐름 카드 ①(관심 단지)에도, 섹션 올리기 대상(promote), 글자 예산 pros-cons 160자·inspector-complex 200자.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DashAppCard } from '../src/pages/analyze/S13MapPage';
import { useMapStore } from '../src/features/map/state/useMapStore';
import { useAnalysisStore, emptySections } from '../src/store/analysis';
import { setCondition } from '../src/lib/conditionProfileStore';
import { useConditionUi } from '../src/lib/conditionUiStore';
import { PROS_CONS_COPY as C, PROS_CONS_LIMIT } from '../src/lib/prosConsCopy';
import { measureTextBudget, netChars } from '../scripts/review/text-budget';
import { TEXT_BUDGET_AREA_MAX } from '../src/config/textBudget';
import { installFetch } from './helpers/smokeHarness';
import type { FitItem, FitResult } from '../src/engine/fit';
import type { AppPoint } from '../src/features/map/state/appLayer';

const point: AppPoint = { complexId: 'kapt:A13583507', assetType: 'apartment', name: '은마', bjd: '1168010600', lon: 127.0635, lat: 37.4995, coord: 'origin', originId: null, status: 'red', pnu: null };
const it_ = (key: FitItem['key'], verdict: FitItem['verdict'], fact: string, extra: Partial<FitItem> = {}): FitItem => ({ key, verdict, severity: 'none', fact, ...extra });
const station = (v: 'pass' | 'fail') =>
  it_('pref.station_near', v, `역 가까움(꼭): 역까지 직선 362m(대치역) — 기준 500m ${v === 'pass' ? '안' : '밖'}(걸어서 재는 거리가 아니에요)`, {
    level: 'must',
    source: '출처: 서울시 역사마스터 정보 · 기준일 2026-11-11',
  });
const fit = (items: FitItem[]): FitResult => ({ status: 'red', band: '30', items, priceBasis: 'maxPrice', priceLimitMan: 120000, perBand: [], loan: null, loanNote: null });
const EUNMA_FIT = fit([
  it_('price', 'fail', '추정 범위 아래쪽 31억 9,100만도 내 돈 12억 + 대출 추정 4억 = 16억보다 높아요'),
  it_('band', 'pass', '이 단지에 30평대 거래 기록이 있어요'),
  it_('regulation', 'pass', '직접 살 집으로 산다면, 사기 전에 구청 허가를 받아야 해요(확인 전)'),
  station('pass'),
  it_('grade', 'pass', '추정 A등급'),
]);

const card = (f: FitResult = EUNMA_FIT, extra: Record<string, unknown> = {}) =>
  render(
    <MemoryRouter>
      <div data-text-budget="inspector-complex">
        <DashAppCard p={point} row={undefined} gosi={null} mode="live" band="30" edu={undefined} eduFile={null} fit={f} fitTrace={null} households={4424} dongName="대치동" estimateAsOf="2026-10" {...extra} />
      </div>
    </MemoryRouter>,
  );
const open = () => fireEvent.click(screen.getByTestId('dash-sec-proscons-head'));

beforeEach(() => {
  localStorage.clear();
  installFetch();
  useMapStore.setState({ selected: null, future: { status: 'none', file: null } });
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
  // 사람이 채운 조건 하나(보유 자산 — 예산 있음)
  setCondition('funding.totalAssetsMan', 120000, 'user');
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('P49 좋은 점·아쉬운 점 섹션', () => {
  it('자리: "왜 이 색이에요?" 바로 위, 기본 접힘, 섹션 올리기 대상', () => {
    card();
    const secs = [...screen.getByTestId('dash-card-sections').querySelectorAll(':scope > section')].map((s) => s.getAttribute('data-testid'));
    expect(secs.indexOf('dash-sec-proscons')).toBe(secs.indexOf('dash-sec-fit') - 1);
    expect(screen.getByTestId('dash-sec-proscons')).toHaveAttribute('data-open', '0');
    // 카드 묶음(PromoteScope) 안 promote 섹션이면 머리에 data-promote-head
    expect(screen.getByTestId('dash-sec-proscons-head')).toHaveAttribute('data-promote-head');
  });
  it('머리 요약 "좋은 점 n · 아쉬운 점 m"(P54: 알아 둘 규칙은 "나에게 중요한 것"으로 옮겨 뺌 — 글 그대로, 요약 28자 안)', () => {
    card();
    const h = screen.getByTestId('dash-sec-proscons-summary');
    expect(h.textContent).toBe(`${C.headParts.good} 2 · ${C.headParts.short} 1`);
    expect(h.children.length).toBe(0);
    expect(h.textContent!.replace(/\s/g, '').length).toBeLessThanOrEqual(28);
  });
  it('펼치면 좋은 점 → 아쉬운 점, 줄마다 출처 줄, 고정 문구. 규제 줄(확인 전 배지·규제 화면 열기)은 P54부터 "나에게 중요한 것"에', async () => {
    card();
    open();
    const good = within(screen.getByTestId('proscons-good'));
    expect(good.getAllByTestId('proscons-line').map((l) => l.dataset.key)).toEqual(['pref.station_near', 'band']);
    expect(good.getAllByTestId('proscons-line')[0]!.textContent).toContain(C.must);
    expect(within(screen.getByTestId('proscons-short')).getAllByTestId('proscons-line').map((l) => l.dataset.key)).toEqual(['price']);
    expect(screen.queryByTestId('proscons-rules-list')).toBeNull();
    expect(screen.getAllByTestId('proscons-source').length).toBe(3);
    for (const s of screen.getAllByTestId('proscons-source')) expect(s.textContent!.startsWith(C.sourcePrefix)).toBe(true);
    expect(screen.getByTestId('proscons-footer').textContent).toBe(C.footer);
    // 같은 규제 줄이 "나에게 중요한 것"의 토지거래허가구역 항목에(목적 unset — 기존 순서)
    fireEvent.click(screen.getByTestId('dash-sec-purpose-head'));
    const land = await screen.findByTestId('purpose-rule-fact');
    expect(within(land).getByTestId('proscons-badge').textContent).toBe('확인 전');
    fireEvent.click(within(land).getByTestId('proscons-open'));
    expect(useMapStore.getState().selected).toEqual({ kind: 'regulation', id: 'D6' });
  });
  it('줄 수 한도: 좋은 점 4줄 + [n줄 더 보기]', () => {
    const many = fit([
      it_('band', 'pass', ''),
      station('pass'),
      ...['new_5y', 'semi_new_10y', 'large_complex'].map((id) => it_(`pref.${id}`, 'pass', `x(있으면 좋음): ${id} 본문`, { level: 'nice', source: '출처: a · 기준일 2026-11-09' })),
    ]);
    card(many);
    open();
    expect(within(screen.getByTestId('proscons-good')).getAllByTestId('proscons-line').length).toBe(PROS_CONS_LIMIT.good);
    fireEvent.click(screen.getByTestId('proscons-good-more'));
    expect(within(screen.getByTestId('proscons-good')).getAllByTestId('proscons-line').length).toBe(5);
  });
  it('판정하지 않은 조건 한 줄', () => {
    card(fit([it_('band', 'pass', ''), it_('pref.gtx', 'unknown', 'GTX 인접(꼭): 이 조건은 아직 판정하지 않아요', { level: 'must' }), it_('pref.express_bus', 'unknown', '광역버스 정류장(꼭): …', { level: 'must' })]));
    open();
    expect(screen.getByTestId('proscons-undetermined').textContent).toBe(C.undetermined(['GTX 인접', '광역버스 정류장']));
  });
  it('예산 없음 → 가격 줄 대신 "예산을 넣으면 가격도 비교해요"', () => {
    card(fit([it_('price', 'unknown', '가격 기준이 아직 없어 추정 범위 1억~2억을 비교하지 않았어요'), it_('budget', 'unknown', 'b'), it_('band', 'pass', '')]));
    open();
    expect(screen.getByTestId('proscons-no-budget').textContent).toBe(C.noBudget);
    expect(screen.queryAllByTestId('proscons-line').some((l) => l.dataset.key === 'price')).toBe(false);
  });
  it('조건이 하나도 없으면 "조건을 넣으면 비교해 드려요 [조건 넣기]" → 내 조건 패널', () => {
    useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
    card();
    open();
    expect(screen.getByTestId('proscons-no-conditions').textContent).toContain(C.noConditions);
    fireEvent.click(screen.getByTestId('proscons-add'));
    expect(useConditionUi.getState().panel).not.toBeNull();
  });
  it('흐름 카드 ①(관심 단지)에도 같은 자리', () => {
    card(EUNMA_FIT, { flow: { planned: null, more: null } });
    const secs = [...screen.getByTestId('dash-card-sections').querySelectorAll(':scope > section')].map((s) => s.getAttribute('data-testid'));
    expect(secs.slice(0, 3)).toEqual(['dash-sec-purpose', 'dash-sec-proscons', 'dash-sec-fit']);
  });
  it('글자 예산: 펼친 pros-cons ≤ 160자, 접힌 카드 inspector-complex ≤ 200자, 제목 12자', () => {
    card();
    const closed = measureTextBudget(document).find((m) => m.area === 'inspector-complex')!;
    expect(netChars(closed)).toBeLessThanOrEqual(TEXT_BUDGET_AREA_MAX['inspector-complex']!);
    open();
    const m = measureTextBudget(document).find((x) => x.area === 'pros-cons')!;
    expect(netChars(m)).toBeLessThanOrEqual(TEXT_BUDGET_AREA_MAX['pros-cons']!);
    expect(C.title.replace(/\s/g, '').length).toBeLessThanOrEqual(12);
  });
});
