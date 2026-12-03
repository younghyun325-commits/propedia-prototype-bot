/**
 * P32 C 지도 신호등 핀·묶음·범례: 핀 색·아이콘 = 상태(colors.ts fitStatus), 크기(28·44·36px), 묶음 색별 합계 글자,
 * 범례 필터(여러 개·해제·키보드·aria-pressed), 범례 = 지도 같은 상수, 예산 없음 안내 [넣기], 판정 기준 창(Esc·포커스 복귀).
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  FIT_PIN,
  appCxFeatures,
  appCxLayers,
  fitClusterProperties,
  fitClusterText,
  fitColorExpr,
} from '../src/features/map/map/fitPins';
import { FitLegend } from '../src/features/map/panel/FitLegend';
import { fitCountsOf, toggleFitFilter } from '../src/features/map/panel/fitLegendModel';
import { useAppLayer, type AppPoint } from '../src/features/map/state/appLayer';
import { fitStatus } from '../src/config/colors';
import { FIT_COLOR_KEY, FIT_STATUSES, FIT_TEXT, fitStyle } from '../src/lib/fitView';
import { useChipEditorRequest } from '../src/lib/chipEditorRequest';
import { forbiddenIn } from '../src/lib/wording';

const pt = (i: number, status: AppPoint['status'], bjd = '1168010100'): AppPoint => ({
  complexId: `kapt:T${i}`,
  assetType: 'apartment',
  name: `단지${i}`,
  bjd,
  lon: 127.03 + i * 0.001,
  lat: 37.5,
  coord: 'gis_building',
  originId: null,
  status,
});
const POINTS: AppPoint[] = [
  pt(1, 'green'),
  pt(2, 'green'),
  pt(3, 'yellow'),
  pt(4, 'red'),
  pt(5, 'gray'),
  pt(6, 'red', '1168010600'),
];
const INSETS = { top: 0, left: 0, right: 0, bottom: 0 };

beforeEach(() => {
  useAppLayer.setState({
    points: POINTS,
    bjd: '1168010100',
    fitFilter: [],
    noBudget: false,
    conditionLine: '실거주 · 아파트 · 30평대',
  });
});
afterEach(() => cleanup());

describe('P32 핀', () => {
  it('크기: 지름 28px(반지름 12 + 테두리 2) · 바깥 진한 선 1px · 누르는 영역 44px · 고른 단지 36px', () => {
    expect((FIT_PIN.radius + FIT_PIN.border) * 2).toBe(FIT_PIN.diameter);
    expect(FIT_PIN.diameter).toBe(28);
    expect(FIT_PIN.hit).toBe(44);
    expect(FIT_PIN.selectedDiameter).toBe(36);
    const ls = appCxLayers('#123456', ['==', ['get', 'id'], 'cx:x']);
    const by = Object.fromEntries(ls.map((l) => [l.id, l as { paint: Record<string, unknown> }]));
    expect(by['app-cx-circle']!.paint['circle-radius']).toBe(12);
    expect(by['app-cx-circle']!.paint['circle-stroke-width']).toBe(2);
    expect(by['app-cx-circle']!.paint['circle-stroke-color']).toBe('#ffffff');
    expect(by['app-cx-outline']!.paint['circle-radius']).toBe(15);
    expect(by['app-cx-hit']!.paint['circle-radius']).toBe(22);
    expect(by['app-cx-hit']!.paint['circle-opacity']).toBe(0);
    expect((by['app-cx-selected']!.paint['circle-radius'] as number) + 2).toBe(18);
  });

  it('핀 색·아이콘 = 상태(colors.ts fitStatus만), 노랑은 검정 아이콘', () => {
    const expr = fitColorExpr();
    for (const s of FIT_STATUSES) {
      const c = fitStatus[FIT_COLOR_KEY[s]];
      const i = expr.indexOf(s);
      const fill = s === 'gray' ? expr[expr.length - 1] : expr[i + 1];
      expect(fill).toBe(c.fill);
      expect(fitStyle(s).icon).toBe(c.icon);
      expect(fitStyle(s).label).toBe(FIT_TEXT[s]);
    }
    expect(fitStyle('yellow').ink).toBe('#0b0b0b');
    for (const s of ['green', 'blue', 'red', 'gray'] as const) expect(fitStyle(s).ink).toBe('#ffffff');
    // P46 D113 5색(초록 이름 바뀜 + 파랑)
    expect(Object.values(FIT_TEXT)).toEqual([
      '내 돈으로 맞아요',
      '대출을 더하면 맞아요',
      '확인이 필요해요',
      '조건 밖이에요',
      '판단할 자료가 없어요',
    ]);
  });

  it('지도 점: 고른 동만, 범례 필터가 있으면 그 상태만', () => {
    expect(appCxFeatures(POINTS, '1168010100', []).features).toHaveLength(5);
    const red = appCxFeatures(POINTS, '1168010100', ['red']).features;
    expect(red.map((f) => f.properties!.status)).toEqual(['red']);
    expect(appCxFeatures(POINTS, '1168010100', ['green', 'gray']).features).toHaveLength(3);
  });
});

describe('P32 묶음', () => {
  it('색별 합계 속성 4개(P34: + 나이 구분 4개) + 글자 "초록 3 · 노랑 5"(0인 색은 생략)', () => {
    const cp = fitClusterProperties();
    expect(Object.keys(cp)).toEqual(['green', 'blue', 'yellow', 'red', 'gray', 'young', 'remodel', 'rebuild', 'unknown']);
    expect(fitClusterText({ green: 3, blue: 2, yellow: 5 })).toBe('초록 3 · 파랑 2 · 노랑 5');
    expect(cp.rebuild).toEqual(['+', ['case', ['==', ['get', 'age'], 'rebuild'], 1, 0]]);
    expect(cp.green).toEqual(['+', ['case', ['==', ['get', 'status'], 'green'], 1, 0]]);
    expect(fitClusterText({ green: 3, yellow: 5, red: 0, gray: 0 })).toBe('초록 3 · 노랑 5');
    expect(fitClusterText({ red: 2 })).toBe('빨강 2');
  });

  it('묶음 개수 합계 = 묶인 점 수(속성 식을 그대로 적용)', () => {
    const feats = appCxFeatures(POINTS, null, []).features;
    const sum = (k: string) => feats.reduce((a, f) => a + (f.properties!.status === k ? 1 : 0), 0);
    const totals = Object.fromEntries(FIT_STATUSES.map((s) => [s, sum(s)]));
    expect(Object.values(totals).reduce((a, b) => a + b, 0)).toBe(feats.length);
    expect(fitClusterText(totals)).toBe('초록 2 · 노랑 1 · 빨강 2 · 회색 1');
  });
});

describe('P32 범례', () => {
  it('네 줄(색·아이콘·말·개수) = 지도와 같은 상수, 고른 동 개수', () => {
    const r = render(<FitLegend insets={INSETS} />);
    const lg = r.getByTestId('fit-legend');
    expect(lg.textContent).toContain('이 색은 지금 조건 기준이에요');
    expect(r.getByTestId('fit-legend-line').textContent).toBe('실거주 · 아파트 · 30평대');
    const counts = fitCountsOf(POINTS, '1168010100');
    for (const s of FIT_STATUSES) {
      const row = r.getByTestId(`fit-legend-${s}`);
      expect(row.textContent).toContain(FIT_TEXT[s]);
      expect(row.dataset.count).toBe(String(counts[s]));
      const dot = within(row).getByTestId('fit-dot');
      expect(dot.textContent).toBe(fitStyle(s).icon);
      expect(dot.style.background).toBe(hexToRgb(fitStyle(s).fill));
    }
    expect(counts).toEqual({ green: 2, blue: 0, yellow: 1, red: 1, gray: 1 });
    expect(forbiddenIn(lg.textContent ?? '')).toEqual([]);
  });

  it('필터: 누르면 그 상태만, 여러 개, 다시 누르면 해제(aria-pressed), 키보드', async () => {
    const user = userEvent.setup();
    const r = render(<FitLegend insets={INSETS} />);
    const red = r.getByTestId('fit-legend-red');
    expect(red.tagName).toBe('BUTTON');
    expect(red.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(red);
    expect(useAppLayer.getState().fitFilter).toEqual(['red']);
    expect(r.getByTestId('fit-legend-red').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(r.getByTestId('fit-legend-green'));
    expect(useAppLayer.getState().fitFilter).toEqual(['green', 'red']);
    fireEvent.click(r.getByTestId('fit-legend-red'));
    expect(useAppLayer.getState().fitFilter).toEqual(['green']);
    // 키보드: Enter·Space
    r.getByTestId('fit-legend-gray').focus();
    await user.keyboard('{Enter}');
    expect(useAppLayer.getState().fitFilter).toEqual(['green', 'gray']);
    await user.keyboard(' ');
    expect(useAppLayer.getState().fitFilter).toEqual(['green']);
    expect(toggleFitFilter(['yellow'], 'green')).toEqual(['green', 'yellow']);
  });

  it('예산 없음: 맨 위 안내 + [넣기] → 보유 자산 칩 편집 창 요청', () => {
    useAppLayer.setState({ noBudget: true });
    const r = render(<FitLegend insets={INSETS} />);
    expect(r.getByTestId('fit-legend-no-budget').textContent).toContain(
      '예산을 넣으면 가격도 비교해요',
    );
    fireEvent.click(r.getByTestId('fit-legend-budget'));
    expect(useChipEditorRequest.getState().key).toBe('funding.totalAssetsMan');
    useChipEditorRequest.setState({ key: null });
  });

  it('판정 기준 창: dialog, 순서(빨강 → 회색 → 노랑 → 초록), Esc로 닫으면 버튼으로 포커스', async () => {
    const user = userEvent.setup();
    const r = render(<FitLegend insets={INSETS} />);
    const open = r.getByTestId('fit-criteria-open');
    await user.click(open);
    const dlg = document.querySelector<HTMLElement>('[data-testid="fit-criteria-dialog"]')!;
    expect(dlg.getAttribute('role')).toBe('dialog');
    expect(dlg.getAttribute('aria-modal')).toBe('true');
    const order = [...dlg.querySelectorAll<HTMLElement>('[data-testid^="fit-criteria-"]')]
      .map((e) => e.dataset.testid!.replace('fit-criteria-', ''))
      .filter((x) => FIT_STATUSES.includes(x as never));
    expect(order).toEqual(['red', 'gray', 'yellow', 'green', 'blue']);
    expect(forbiddenIn(dlg.textContent ?? '')).toEqual([]);
    await user.keyboard('{Escape}');
    expect(document.querySelector('[data-testid="fit-criteria-dialog"]')).toBeNull();
    expect(document.activeElement).toBe(open);
  });
});

function hexToRgb(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
}
