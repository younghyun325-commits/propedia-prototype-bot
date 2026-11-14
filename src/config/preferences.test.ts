import { describe, expect, it } from 'vitest';
import { PREFERENCES, PREFERENCE_CATEGORIES } from './preferences';

describe('선호 조건 설정', () => {
  it('판정 가능 6개, 판정 준비 중 4개', () => {
    expect(PREFERENCES.filter((p) => p.judgeable)).toHaveLength(6);
    expect(PREFERENCES.filter((p) => !p.judgeable).map((p) => p.label)).toEqual([
      'GTX 인접',
      '광역버스 정류장',
      '직주근접',
      'IC·고속도로 인접',
    ]);
  });

  it('준비 전 카테고리에는 항목을 정의하지 않는다', () => {
    const notReady = PREFERENCE_CATEGORIES.filter((c) => !c.ready).map((c) => c.id);
    expect(notReady).toEqual(['household', 'price']);
    expect(PREFERENCES.some((p) => notReady.includes(p.category))).toBe(false);
  });

  it('id는 겹치지 않는다', () => {
    expect(new Set(PREFERENCES.map((p) => p.id)).size).toBe(PREFERENCES.length);
  });
});
