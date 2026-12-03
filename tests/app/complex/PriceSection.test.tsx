/** A07-1 B-5 가격: 평형대 선택, 예산 띠(있음/없음), 실거래·가격 모름 문장, 표로 보기, 공시가격 5호 미만, 등급 상한 주의 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import path from 'node:path';
import { openList, seed } from '../listup/listHarness';
import PriceSection from '../../../src/app/complex/sections/PriceSection';
import { loadListupData } from '../../../scripts/listup/loadData';
import { COMPLEX_COPY as C } from '../../../src/app/complex/complexCopy';
import { LIST_COPY } from '../../../src/app/listup/listCopy';
import type { Fact } from '../../../src/engine/facts/types';
import { SAMPLE } from './samples';

vi.setConfig({ testTimeout: 30_000 });
afterEach(() => cleanup());
const ROOT = path.resolve(__dirname, '..', '..', '..');
const data = loadListupData(ROOT);
const row = data.master.complexes.find((r) => r.cx_id === 'kapt:A13583507')!;
const today = data.master.built_at;
const fact = (id: string, value: Fact['value'], extra: Partial<Fact> = {}): Fact => ({ id, value, unit: '', source: 's', as_of: '2026-11', status: 'ok', ...extra });

const draw = (over: Partial<Parameters<typeof PriceSection>[0]> = {}) =>
  render(
    <MemoryRouter>
      <PriceSection row={row} facts={[]} bands={['20', '30']} fitAreas={['30']} area="30" onArea={() => {}} money={null} today={today} gradeCap={false} proHref="/pro" {...over} />
    </MemoryRouter>,
  );

describe('A07-1 PriceSection', () => {
  it('예산 띠: 돈 구간이 있을 때만(범례 "확인 전 규칙으로 계산")', () => {
    draw();
    expect(screen.queryByTestId('price-budget-band')).toBeNull();
    cleanup();
    draw({ money: { lowMan: 300_000, highMan: 360_000, ownMoneyMan: 100_000, loan: true, unverified: true } });
    expect(screen.getByTestId('price-budget-band')).toBeTruthy();
    expect(screen.getByTestId('price-budget-legend').textContent).toContain(C.budgetBand);
  });
  it('가격 모름 평형대는 그림 대신 문장(리스트 카드와 같은 priceLine)', () => {
    draw({ area: '10', bands: ['10', '20', '30'] });
    expect(screen.queryByTestId('price-range')).toBeNull();
    expect(screen.getByTestId('price-basis').textContent).toMatch(/확인 불가 \?/);
  });
  it('공시가격: 5호 미만은 값 대신 안내, 고른 평형대 강조 · 등급 상한 주의', () => {
    draw({ facts: [fact('pub_price.20', 2_358_000_000, { n: 2674 }), fact('pub_price.30', 2_702_000_000, { n: 3 }), fact('pub_price.year', 2026)], gradeCap: true });
    const rows = screen.getAllByTestId('price-pub-row');
    expect(rows[0]!.textContent).toContain('약 23.6억');
    expect(rows[1]!.textContent).toContain(C.pubFew);
    expect(rows[1]!.className).toContain('font-semibold');
    expect(screen.getByTestId('price-grade-cap').textContent).toBe(LIST_COPY.gradeCap);
  });
  it('실거래: 그림 ↔ 표로 보기(같은 자료), 최근 5건', async () => {
    const sales = [['2026-10-31', 350000], ['2026-10-20', 343000], ['2026-09-02', 340000], ['2026-08-01', 335000], ['2026-07-01', 330000], ['2026-06-01', 320000]];
    draw({ facts: [fact('trade.30.sales_36m', sales), fact('trade.30.recent.1', { contract_date: '2026-10-31', area_m2: 84.43, floor: 14, price_man: 350000 })] });
    const wrap = await screen.findByTestId('price-chart');
    // A07-3 지도 밖(상세)에서도 중앙선이 그려짐: 차트를 감싼 곳에 지도 화면 색 변수를 두고(차트 부품은 그대로), 중앙선 path가 하나 있음
    expect(wrap.style.getPropertyValue('--color-ink')).not.toBe('');
    expect(wrap.style.getPropertyValue('--color-ink-muted')).not.toBe('');
    expect(wrap.style.getPropertyValue('--color-layer-apartment')).not.toBe('');
    await waitFor(() => expect(wrap.querySelectorAll('[data-testid="median-line"]')).toHaveLength(1));
    expect(wrap.querySelector('[data-testid="median-line"]')!.getAttribute('stroke')).toBe('var(--color-ink)');
    fireEvent.click(screen.getByTestId('price-table-toggle'));
    const t = await screen.findByTestId('price-month-table');
    expect(t.querySelectorAll('tbody tr')).toHaveLength(5);
    const recent = screen.getByTestId('price-recent').querySelectorAll('tbody tr');
    expect(recent).toHaveLength(5);
    expect(recent[0]!.textContent).toBe('2026-1014층35억 원');
    expect(recent[1]!.textContent).toContain(C.unknownMark);
  });
});

describe('A07-1 가격 섹션 실제 자료', () => {
  it('은마: 평형대 칩 2개, 추정 범위 그림, 기존 투자 지도 링크(개인 값 없음)', async () => {
    seed('N2c');
    openList(`/complex/${SAMPLE.eunma}`);
    await waitFor(() => expect(screen.getAllByTestId('price-area-chip')).toHaveLength(2), { timeout: 20_000 });
    expect(screen.getByTestId('price-range')).toBeTruthy();
    expect(screen.getByTestId('price-to-pro').getAttribute('href')).toBe('/pro?d=1168010600&sel=cx:kapt:A13583507');
  });
});
