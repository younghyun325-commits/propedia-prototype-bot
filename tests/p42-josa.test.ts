/**
 * P42 A-5 조사 자동 붙이기(lib/josa): 받침·따옴표·괄호·숫자(읽는 소리)·영문, 선호 조건 설명 문장 전수.
 */
import { describe, expect, it } from 'vitest';
import { josa, withJosa } from '../src/lib/josa';
import { CONDITION_DEFS } from '../src/domain/conditionForm';
import { PREFERENCES } from '../src/config/preferences';
import { buildAiGuide } from '../src/lib/aiFillGuide';

describe('P42 A-5 을/를', () => {
  it.each([
    ["'초품아'", "'초품아'를"],
    ['역세권', '역세권을'],
    ['학원가', '학원가를'],
    ['평형대', '평형대를'],
    ['30평대', '30평대를'],
    ['1979년', '1979년을'],
    ["'신축(5년 이내)'", "'신축(5년 이내)'을"],
    ["'대단지(1,000세대 이상)'", "'대단지(1,000세대 이상)'를"],
    ['보유 자산(합계)', '보유 자산(합계)을'],
    ['GTX', 'GTX를'],
    ['10', '10을'],
    ['2', '2를'],
    ['100', '100을'],
    ['1979', '1979를'],
    ['50%', '50%를'],
    ['40평대+', '40평대+를'],
  ])('%s → %s', (w, out) => expect(withJosa(w, '을/를')).toBe(out));
});

describe('P42 A-5 이/가·은/는·와/과·으로/로', () => {
  it('받침 있음·없음·ㄹ 받침', () => {
    expect(josa('도서관', '이/가')).toBe('이');
    expect(josa('중학교', '이/가')).toBe('가');
    expect(josa('서초구', '은/는')).toBe('는');
    expect(josa('역삼동', '은/는')).toBe('은');
    expect(josa('학원', '와/과')).toBe('과');
    expect(josa('도서관 가까움', '와/과')).toBe('과');
    expect(josa('초품아', '와/과')).toBe('와');
    expect(josa('역삼동', '으로/로')).toBe('으로');
    expect(josa('서울', '으로/로')).toBe('로');
    expect(josa('대치', '으로/로')).toBe('로');
    expect(josa('1', '으로/로')).toBe('로');
    expect(josa('3', '으로/로')).toBe('으로');
    expect(josa('GTX', '이/가')).toBe('가');
  });
});

describe('P42 A-5 선호 조건 설명 전수', () => {
  it('선호 조건 18개 설명의 조사가 이름 받침과 맞는다', () => {
    const prefs = CONDITION_DEFS.filter((d) => d.key.startsWith('pref.'));
    expect(prefs.length).toBe(PREFERENCES.length);
    for (const d of prefs) {
      const expected = `'${d.label}'${josa(`'${d.label}'`, '을/를')} 꼭 원하는지`;
      expect(d.llmHint, d.key).toContain(expected);
    }
    // 고친 예: 받침 없는 이름
    expect(CONDITION_DEFS.find((d) => d.key === 'pref.elementary')!.llmHint).toContain("'초품아'를 꼭");
    expect(CONDITION_DEFS.find((d) => d.key === 'pref.academy')!.llmHint).toContain("'학원가 가까움'을 꼭");
  });
  it('안내문에 "\'초품아\'을" 같은 틀린 조사가 없다', () => {
    const g = buildAiGuide();
    for (const p of PREFERENCES) {
      const wrong = josa(`'${p.label}'`, '을/를') === '을' ? `'${p.label}'를` : `'${p.label}'을`;
      expect(g, p.label).not.toContain(wrong);
    }
    expect(g).toContain("'초품아'를");
  });
});
