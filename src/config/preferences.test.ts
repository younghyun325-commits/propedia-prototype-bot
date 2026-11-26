import { describe, expect, it } from 'vitest';
import * as prefModule from './preferences';
import { EDUCATION_IDS, PREFERENCES, PREFERENCE_CATEGORIES } from './preferences';

describe('선호 조건 설정', () => {
  it('P17·P47·P55: 판정 가능 12개(P47 역 조건 두 개 → 역 가까움 하나, P55 유형 칩 3개), 판정 준비 중 5개(어린이집·유치원은 자료 확보 전)', () => {
    expect(PREFERENCES.filter((p) => p.judgeable)).toHaveLength(12);
    expect(PREFERENCES.filter((p) => !p.judgeable).map((p) => p.label)).toEqual([
      'GTX 인접',
      '광역버스 정류장',
      '직주근접',
      'IC·고속도로 인접',
      '어린이집·유치원 가까움',
    ]);
  });

  it('P12 C-1 교육 항목: 초품아 + 5개, 모두 education 카테고리(저장 키 preferences.education)', () => {
    expect(EDUCATION_IDS).toEqual([
      'elementary',
      'elementary_walk',
      'middle_walk',
      'academy',
      'library',
      'childcare',
    ]);
    // P17: '지역 목록 반영 준비 중' 표시를 없앴다
    expect('EDUCATION_NOT_READY_NOTE' in prefModule).toBe(false);
    expect(PREFERENCES.filter((p) => p.category === 'education').map((p) => p.label)).toEqual([
      '초품아',
      '초등학교 가까움',
      '중학교 가까움',
      '학원가 가까움',
      '도서관 가까움',
      '어린이집·유치원 가까움',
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
