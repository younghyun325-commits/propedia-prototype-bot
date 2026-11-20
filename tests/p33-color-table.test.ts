/**
 * P33 B-5 3D 건물 색 후보 표: docs/plan/P33-color-table.md = colorTableMarkdown() 결과(손으로 고치지 못하게), 계산 검사기 값 고정.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { building3d, fitStatus, relativeLuminance } from '../src/config/colors';
import { colorTableMarkdown, recommendedFuture } from '../src/lib/colorTable';
import { deltaE, deltaECvd, over } from '../src/lib/colorCheck';

describe('P33 B-5 3D 색 표', () => {
  it('문서 = 함수 결과(npm run report:colors)', () => {
    const file = fs.readFileSync(path.resolve(__dirname, '../docs/plan/P33-color-table.md'), 'utf8');
    expect(file).toBe(colorTableMarkdown());
  });
  it('검사기: 계획서 3-5 값(보통 시력 무지개 이웃 최소 ΔE 19.6·15.4, 빨강↔초록 색약 4.0)', () => {
    expect(deltaE('#d03b3b', '#0ca30c')).toBeGreaterThan(30);
    expect(deltaECvd('#d03b3b', '#0ca30c')).toBeCloseTo(4.0, 1);
    expect(deltaE('#e3770e', '#f9cc21')).toBeGreaterThanOrEqual(19.6);
    expect(over('#000000', 0.5, '#ffffff')).toBe('#808080');
  });
  it('일반 건물은 신호등 회색보다 훨씬 밝다, 철거는 일반 건물보다 옅다', () => {
    expect(relativeLuminance(building3d.base.fill)).toBeGreaterThan(relativeLuminance(fitStatus.noData.fill) * 2.5);
    expect(building3d.demolish.alpha).toBeLessThan(building3d.base.alpha);
    expect(building3d.futureA.alpha).toBeLessThan(1);
    expect(building3d.futureB.alpha).toBeLessThan(1);
  });
  it('권장 후보 A(반투명 하늘색) — 흰색 B는 회색 지도 흰 바탕과 같아짐', () => {
    expect(recommendedFuture()).toBe('futureA');
  });
});
