/**
 * P52 D167 유리 상자 숫자 대비: 바탕(흰색, 불투명도 0.72·0.86·1.0)을 검정·흰색 위에 겹친 색과 숫자 색(#1f2328)의 대비가 둘 다 4.5:1 이상.
 */
import { describe, expect, it } from 'vitest';
import { GLASS, glassVariant, PILL_INK, pillContrast } from '../src/features/map/map/fitPills';
import { contrastRatio, over } from '../src/lib/colorCheck';

describe('P52 유리 상자 숫자 대비', () => {
  it('바탕 불투명도: 기본·회색 지도 0.72 / 위성·하이브리드 0.86 / 투명도 줄이기 1.0', () => {
    expect(GLASS.normal.bgOpacity).toBe(0.72);
    expect(GLASS.photo.bgOpacity).toBe(0.86);
    expect(GLASS.solid.bgOpacity).toBe(1);
    expect(glassVariant('base', false)).toBe('normal');
    expect(glassVariant('gray', false)).toBe('normal');
    expect(glassVariant('satellite', false)).toBe('photo');
    expect(glassVariant('hybrid', false)).toBe('photo');
    expect(glassVariant('satellite', true)).toBe('solid');
  });
  for (const v of ['normal', 'photo', 'solid'] as const)
    it(`${v}(${GLASS[v].bgOpacity}): 검정 위·흰색 위 모두 4.5:1 이상`, () => {
      const c = pillContrast(v);
      expect(c.onBlack).toBeGreaterThanOrEqual(4.5);
      expect(c.onWhite).toBeGreaterThanOrEqual(4.5);
      // 같은 값을 직접 계산해도 같다
      expect(c.onBlack).toBeCloseTo(contrastRatio(over('#ffffff', GLASS[v].bgOpacity, '#000000'), PILL_INK), 6);
    });
  it('가장 나쁜 경우(기본 0.72, 검정 위)도 4.5 이상이고 값은 보고용으로 고정', () => {
    expect(Math.round(pillContrast('normal').onBlack * 100) / 100).toBeGreaterThan(4.5);
  });
  it('테두리·그림자 값(흰 1px 0.9 · 바깥 검정 1px 0.08 · 그림자 아래 2px 흐림 6px 0.14), 빛 반사 위 0.55 → 가운데 0', () => {
    for (const v of ['normal', 'photo'] as const) {
      expect(GLASS[v]).toMatchObject({ highlight: [0.55, 0], border: 0.9, outerBorder: 0.08, shadow: { dy: 2, blur: 6, alpha: 0.14 } });
    }
  });
});
