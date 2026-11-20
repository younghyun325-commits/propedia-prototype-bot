import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { AGE_RULES, ageSentence, ageThresholds, classOfYears, classifyAge, yearsSince, type AgeResult } from '../src/engine/age';
import type { Rule } from '../src/data/types';
import { isPending, type Calc } from '../src/engine/types';
import { ageBadgeText, ageClusterText, ageLabel, approvedRangeText, builtYearText } from '../src/lib/ageView';
import { forbiddenIn } from '../src/lib/wording';

const RULES = (JSON.parse(fs.readFileSync(path.resolve(__dirname, '../public/data/rules.json'), 'utf8')) as { rules: Rule[] }).rules;
const ruleVal = (k: string) => (RULES.find((r) => r.rule_key === k)!.value as { years: number }).years;
const RE = ruleVal(AGE_RULES.remodel);
const RB = ruleVal(AGE_RULES.rebuild);
const ASOF = '2026-11-09';
const ok = (r: ReturnType<typeof classifyAge>) => {
  if (isPending(r)) throw new Error('pending');
  return r as Calc<AgeResult>;
};

describe('P34 E-1 나이 구분(연한은 규칙에서)', () => {
  it('연한 숫자는 rules.json 값, 두 규칙 모두 확인 전으로 trace에 남는다', () => {
    const r = ok(classifyAge({ approvedDate: '1979-08-01', approvedYear: 1979, asOf: ASOF }, RULES));
    expect(r.value.thresholds).toEqual({ remodel: RE, rebuild: RB });
    expect(r.trace.rules.map((x) => [x.rule_key, x.verified])).toEqual([
      [AGE_RULES.remodel, false],
      [AGE_RULES.rebuild, false],
    ]);
  });
  it('경계값: 연한 정각(기념일 당일)은 위 구간, 하루 전은 아래 구간', () => {
    const y = Number(ASOF.slice(0, 4));
    const on = (n: number) => `${y - n}${ASOF.slice(4)}`;
    const dayAfter = (n: number) => `${y - n}-11-10`;
    expect(ok(classifyAge({ approvedDate: on(RB), approvedYear: null, asOf: ASOF }, RULES)).value).toMatchObject({ years: RB, cls: 'rebuild' });
    expect(ok(classifyAge({ approvedDate: dayAfter(RB), approvedYear: null, asOf: ASOF }, RULES)).value).toMatchObject({ years: RB - 1, cls: 'remodel' });
    expect(ok(classifyAge({ approvedDate: on(RE), approvedYear: null, asOf: ASOF }, RULES)).value.cls).toBe('remodel');
    expect(ok(classifyAge({ approvedDate: dayAfter(RE), approvedYear: null, asOf: ASOF }, RULES)).value.cls).toBe('young');
  });
  it('날짜 없음 → unknown, 연도만 → 연도 차(경고 year_only)', () => {
    expect(ok(classifyAge({ approvedDate: null, approvedYear: null, asOf: ASOF }, RULES)).value).toMatchObject({ cls: 'unknown', years: null });
    const y = ok(classifyAge({ approvedDate: null, approvedYear: 1990, asOf: ASOF }, RULES));
    expect(y.value).toMatchObject({ years: 36, yearOnly: true, cls: 'rebuild' });
    expect(y.trace.warnings.map((w) => w.code)).toEqual(['year_only']);
  });
  it('기준일은 입력 값(오늘 날짜를 쓰지 않음): 같은 입력이면 같은 결과', () => {
    expect(yearsSince('2000-01-01', null, '2026-11-09')).toEqual({ years: 26, yearOnly: false });
    expect(yearsSince('2000-01-01', null, '2030-01-01')).toEqual({ years: 30, yearOnly: false });
    expect(yearsSince('2000-12-31', null, '2026-11-09').years).toBe(25);
    expect(yearsSince('2030-01-01', null, '2026-11-09').years).toBe(0);
  });
  it('classOfYears 순수 구간', () => {
    const t = { remodel: RE, rebuild: RB };
    expect([classOfYears(null, t), classOfYears(0, t), classOfYears(RE, t), classOfYears(RB, t)]).toEqual(['unknown', 'young', 'remodel', 'rebuild']);
  });
  it('연한 규칙이 없거나 값이 null이면 Pending(숫자를 지어내지 않음)', () => {
    expect(isPending(ageThresholds(RULES.filter((r) => r.rule_key !== AGE_RULES.rebuild), ASOF))).toBe(true);
    const nulled = RULES.map((r) => (r.rule_key === AGE_RULES.remodel ? ({ ...r, value: null } as unknown as Rule) : r));
    const p = ageThresholds(nulled, ASOF);
    expect(isPending(p) && p.rule_key).toBe(AGE_RULES.remodel);
  });
});

describe('P34 E-1 문구(사실만, 금지어 없음)', () => {
  const t = { remodel: RE, rebuild: RB };
  it('문장에 연한 숫자는 규칙 값', () => {
    expect(ageSentence({ cls: 'rebuild', years: 32, yearOnly: false, thresholds: t })).toBe(`준공 32년 · 재건축 연한(${RB}년)이 지났어요`);
    expect(ageSentence({ cls: 'remodel', years: RE + 1, yearOnly: false, thresholds: t })).toBe(`준공 ${RE + 1}년 · 리모델링 연한(${RE}년)이 지났어요`);
    expect(ageSentence({ cls: 'young', years: 3, yearOnly: true, thresholds: t })).toContain('(건축연도 기준)');
    expect(ageSentence({ cls: 'unknown', years: null, yearOnly: false, thresholds: t })).toBe('사용승인일 자료가 없어요');
  });
  it('모든 문구에 금지어 없음(재건축 가능·재건축 확정·투자 가치 등)', () => {
    const texts = [
      ...(['young', 'remodel', 'rebuild', 'unknown'] as const).flatMap((c) => [
        ageLabel(c, t),
        ageSentence({ cls: c, years: c === 'unknown' ? null : 20, yearOnly: false, thresholds: t }),
        ageBadgeText(c, t) ?? '',
      ]),
      ageClusterText({ young: 1, remodel: 2, rebuild: 3, unknown: 4 }, t),
      approvedRangeText(['1998-01-01', '2001-05-05']) ?? '',
    ];
    for (const x of texts) expect(forbiddenIn(x), x).toEqual([]);
    expect(forbiddenIn('재건축 가능 단지')).not.toEqual([]);
  });
  it('배지: 연한 지난 단지만 "n년+", 범위·준공 연도 표기', () => {
    expect([ageBadgeText('rebuild', t), ageBadgeText('remodel', t), ageBadgeText('young', t), ageBadgeText('unknown', t)]).toEqual([`${RB}년+`, `${RE}년+`, null, null]);
    expect(approvedRangeText(['1998-03-01', '2001-05-05'])).toBe('1998~2001년 사용승인(동마다 다름)');
    expect(approvedRangeText(null)).toBeNull();
    expect(builtYearText({ approvedYear: 1979 })).toBe('1979년');
    expect(builtYearText(undefined)).toBe('—');
  });
});
