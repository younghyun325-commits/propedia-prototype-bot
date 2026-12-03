/** P37 E-3 범례: 계획 보기에서만 '미래(계획)'·'철거 예정' 두 줄, 견본 색 = 지도 상수, 층고는 규칙 값 + "확인 전" */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { FutureLegendRows } from '../src/features/map/future/FutureLayer';
import { futureLayers } from '../src/features/map/future/model';
import { demolishLayer } from '../src/features/map/three/layers';
import { LEGEND_DEMOLISH, LEGEND_FUTURE } from '../src/features/map/future/ids';

afterEach(cleanup);
const paint = (l: unknown) => (l as { paint: Record<string, unknown> }).paint;

describe('P37 E-3 범례 두 줄', () => {
  it('미래(계획): 색·투명도·점선 = 지도 레이어 값', () => {
    render(<FutureLegendRows floorRule={{ m: 3, verified: false }} />);
    const row = screen.getByTestId('legend-future-plan');
    const [fill, outline] = futureLayers();
    expect(row.textContent).toContain(LEGEND_FUTURE);
    expect(row.dataset.fill).toBe(paint(fill)['fill-extrusion-color']);
    expect(Number(row.dataset.opacity)).toBe(paint(fill)['fill-extrusion-opacity']);
    expect(row.dataset.line).toBe(paint(outline)['line-color']);
    expect(row.querySelector('rect')!.getAttribute('stroke-dasharray')).toBeTruthy();
  });
  it('철거 예정(확인된 것만): 색·투명도 = bld-demolish 값', () => {
    render(<FutureLegendRows floorRule={{ m: 3, verified: false }} />);
    const row = screen.getByTestId('legend-future-demolish');
    expect(row.textContent).toContain(LEGEND_DEMOLISH);
    expect(row.dataset.fill).toBe(paint(demolishLayer(['x']))['fill-extrusion-color']);
    expect(Number(row.dataset.opacity)).toBe(paint(demolishLayer(['x']))['fill-extrusion-opacity']);
  });
  it('안내: 층고는 빌드 결과의 규칙 값(코드에 숫자 없음) + "확인 전" 배지', () => {
    render(<FutureLegendRows floorRule={{ m: 3, verified: false }} />);
    const note = screen.getByTestId('legend-future-note');
    expect(note.textContent).toContain('계획 숫자는 고시 기준이에요. 층수만 있으면 층고 3m로 높이를 정했어요(확인 전).');
    expect(screen.getByTestId('legend-future-rule').getAttribute('data-calc-rules')).toBe('future.floor_height_m');
    expect(note.querySelector('[data-rule-mark="unverified"]')).not.toBeNull();
  });
  it('계획 보기에서만 그린다(MapView 조건)', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'src', 'features', 'map', 'map', 'MapView.tsx'), 'utf8');
    expect(src).toMatch(/\{planOn && future\.file && \(\s*<Suspense fallback=\{null\}>\s*<FutureLegendRows/);
  });
});
