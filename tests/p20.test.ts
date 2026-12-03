/**
 * P20 단위 테스트: A-1 규칙 사용 기록·trace 밖 읽기, A-4 검증 필드·source_hint, A-5 민감도 계산, B 시나리오 1 정정.
 * (C·D·E 단위 테스트는 tests/p20-*.test.ts(x))
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import YAML from 'yaml';
import type { Rule } from '../src/data/types';
import { crossCheckRow, missingVerifiedFields } from '../src/data/types';
import { setRuleSpy, type RuleUse } from '../src/engine/ruleSpy';
import { afterTaxPct } from '../src/lib/opportunityModel';
import { acqCostRateFromRules } from '../src/engine/funding';
import { perturb } from '../scripts/review/rules-report';
import { D3_FAVORITE_ID, feasibleComplexes, firstNearBroker, pickFeasibleFavorite } from '../scripts/review/feasible';
import { presetById } from '../src/dev/presets';

const ROOT = path.resolve(__dirname, '..');
const rulesFile = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/rules.json'), 'utf8')) as { rules: Rule[] };
const RULES = rulesFile.rules;
const ruleOf = (k: string) => RULES.find((r) => r.rule_key === k && r.effective_to === null)!;

describe('P20 A-1 trace 밖 규칙 읽기도 기록한다', () => {
  it('afterTaxPct는 규칙 id·검증 여부를 돌려주고(숫자는 그대로) 사용 기록을 남긴다', () => {
    const seen: RuleUse[] = [];
    setRuleSpy((u) => seen.push(u));
    const r = afterTaxPct(3.45, RULES, '2026-11-16')!;
    acqCostRateFromRules(RULES, '2026-11-16');
    setRuleSpy(null);
    expect(r.afterPct).toBeCloseTo(3.45 * (1 - 0.154), 10);
    expect(r.rules).toEqual(['tax.interest_income.rate']);
    expect(r.verified).toBe(false);
    expect(seen.map((u) => u.rule_key)).toEqual(expect.arrayContaining(['tax.interest_income.rate', 'tax.acquisition.rate']));
    expect(seen.find((u) => u.rule_key === 'tax.acquisition.rate')!.valueNull).toBe(true);
  });
  it('spy가 없으면 아무 일도 하지 않는다', () => {
    expect(() => afterTaxPct(3, RULES, '2026-11-16')).not.toThrow();
  });
});

describe('P20 A-4 규칙 검증 필드', () => {
  it('P23 D5: 검증 기록이 없던 8개는 verified: false + verified_note, 값 그대로. verified 규칙은 0개이고 예외 목록이 없다', () => {
    const reverted = RULES.filter((r) => (r as Rule & { verified_note?: string }).verified_note);
    expect(reverted.map((r) => r.rule_key).sort()).toEqual([
      'assumption.credit.dsr_calc',
      'assumption.existing.credit',
      'assumption.existing.mortgage',
      'assumption.existing.other',
      'assumption.mortgage.default',
      'realization.apt.2026',
      'realization.house.2026',
      'realization.land.2026',
    ]);
    for (const r of reverted) {
      expect(r.verified).toBe(false);
      expect((r as Rule & { verified_note?: string }).verified_note).toBe('P23: 검증 기록 없음으로 되돌림');
      expect(r.value).not.toBeNull();
    }
    expect(ruleOf('assumption.mortgage.default').value).toEqual({ term_months: 360, rate: 0.045, repay: 'annuity' });
    expect(ruleOf('realization.apt.2026').value).toEqual({ ratio: 0.69 });
    expect(RULES.filter((r) => r.verified)).toEqual([]);
    // 예외 없이: verified true인데 기록이 없으면 막힌다
    const row = { ...ruleOf('assumption.mortgage.default'), verified: true } as unknown as Record<string, unknown>;
    expect(missingVerifiedFields(row)).toEqual(['verified_on', 'source_url', 'verified_by']);
    expect(crossCheckRow(row).map((i) => i.message).join()).toMatch(/verified_on·source_url·verified_by/);
  });
  it('새로 verified로 바꾸는 규칙은 verified_on·source_url·verified_by가 없으면 build:rules가 막는다', () => {
    const row = { ...ruleOf('dsr.cap.tier1'), verified: true } as unknown as Record<string, unknown>;
    expect(crossCheckRow(row).map((i) => i.message).join()).toMatch(/verified_on·source_url·verified_by/);
    const ok = { ...row, verified_on: '2026-11-20', source_url: 'https://example.org/a', verified_by: '영현' };
    expect(crossCheckRow(ok)).toEqual([]);
  });
  it('숫자를 내는 미검증 14개(P20 10 + P34 3 + P36 1, P23 D5로 되돌린 8개 제외)에 source_hint가 있고, 조문 번호·숫자를 담지 않는다', () => {
    const all = RULES.filter((r) => !r.verified && r.value !== null && r.effective_to === null);
    expect(all).toHaveLength(22); // P34 건물 규칙 3개(층고·리모델링·재건축 연한), P36 미래 층고 1개
    const numeric = all.filter((r) => !(r as Rule & { verified_note?: string }).verified_note);
    expect(numeric).toHaveLength(14);
    for (const r of numeric) {
      const h = (r as Rule & { source_hint?: string }).source_hint;
      expect(h, r.rule_key).toBeTruthy();
      // 규칙 값(비율·금액)·조문 번호를 적지 않는다("1주택"·"제2금융권"·문서 이름 "10·15 대책" 같은 용어는 허용)
      expect(h, r.rule_key).not.toMatch(/\d+(\.\d+)?\s*(%|％|억|만\s*원|원|퍼센트|%p)|제\s*\d+\s*조/);
    }
    const yaml = YAML.parse(fs.readFileSync(path.join(ROOT, 'data-src/rules.yaml'), 'utf8')) as { source_hint?: string }[];
    expect(yaml.filter((r) => r.source_hint).length).toBe(14);
  });
});

describe('P20 A-5 민감도 바꾸기', () => {
  it('비율 ±1%p, %p ±1, 가격 구간 한도 ±10%, 숫자가 아닌 규칙은 null(원본은 그대로)', () => {
    const ltv = ruleOf('ltv.regulated.no_home');
    expect((perturb(ltv, 1)!.value as { ratio: number }).ratio).toBeCloseTo(0.41, 10);
    expect((perturb(ruleOf('dsr.stress.capital_variable'), -1)!.value as { pp: number }).pp).toBe(2);
    const band = perturb(ruleOf('cap.price_band'), 1)!.value as { bands: { cap_man: number }[] };
    expect(band.bands.map((b) => b.cap_man)).toEqual([66000, 44000, 22000]);
    expect(perturb(ruleOf('credit.over_100m'), 1)).toBeNull();
    expect((ltv.value as { ratio: number }).ratio).toBe(0.4);
  });
  it('원문 대조 시트는 민감도 큰 순 카드 22개(P20 10개 + P23 D5로 되돌린 8개 + P34 건물 3개 + P36 미래 층고 1개)와 대조 칸', () => {
    const md = fs.readFileSync(path.join(ROOT, 'docs/RULE_VERIFICATION.md'), 'utf8');
    expect(md.match(/^## /gm)).toHaveLength(22);
    expect(md.match(/\| 원문 값 \| 확인한 날짜 \| 확인한 사람 \| 원문 주소 \| 값이 같은가 \|/g)).toHaveLength(22);
    for (const k of ['building.floor_height_m', 'building.remodel_age_years', 'building.rebuild_age_years', 'future.floor_height_m']) expect(md, k).toContain(`## ${k} — `);
    for (const k of ['assumption.credit.dsr_calc', 'assumption.existing.credit', 'assumption.existing.mortgage', 'assumption.existing.other', 'assumption.mortgage.default', 'realization.apt.2026', 'realization.house.2026', 'realization.land.2026'])
      expect(md, k).toContain(`## ${k} — `);
  });
  it('P23 D5 가정 규칙 민감도: 금리만 ±1%p(만기·상환 방식 그대로)', () => {
    const a = ruleOf('assumption.mortgage.default');
    expect(perturb(a, 1)!.value).toEqual({ term_months: 360, rate: 0.055, repay: 'annuity' });
    expect((perturb(a, -1)!.value as { rate: number }).rate).toBeCloseTo(0.035, 10);
    expect(a.value).toEqual({ term_months: 360, rate: 0.045, repay: 'annuity' });
  });
});

describe('P20 B 시나리오 1 정정', () => {
  const s = presetById('baseline').build();
  const f = feasibleComplexes(s.sections);
  it('입력은 그대로(현금 8억·처분 4억·연소득 1억·시세 16억)', () => {
    expect([s.sections.funding.cashMan, s.sections.funding.disposableAssetsMan, s.sections.loanCommon.annualIncomeMan, s.sections.mortgage.priceMan]).toEqual([
      80000, 40000, 10000, 160000,
    ]);
  });
  it('즐겨찾기 1번 = P23 결정 D3-(b) 단지(강남자곡힐스테이트아파트, 등급 B 이상), 규칙 결과는 참고로 남음, 2곳 중 1곳만 조건 안', () => {
    const p = pickFeasibleFavorite(f.list)!;
    expect(p.step).toBe(2);
    expect(s.favorites[0]!.id).toBe(D3_FAVORITE_ID);
    const d3 = f.list.find((c) => c.complex_id === D3_FAVORITE_ID)!;
    expect(d3.name).toBe('강남자곡힐스테이트아파트');
    expect(['A', 'B']).toContain(d3.grade);
    const inIds = new Set(f.list.map((c) => c.complex_id));
    expect(s.favorites.map((x) => inIds.has(x.id))).toEqual([true, false]);
    expect(s.favorites[1]!.id).toBe('kapt:A13583507');
  });
  it('담은 사무소 2곳(조건 안 단지 1곳·은마 1곳), 지도는 조건 안 단지의 동', () => {
    expect(s.contactPlan.map((c) => c.complexKey)).toEqual([`complex:${s.favorites[0]!.id}`, 'complex:kapt:A13583507']);
    expect(s.sections.map.bjd).toBe(s.favorites[0]!.bjd_code);
  });
  it('P23 D3 조건 안 단지의 사무소 = S15 기본 정렬(단지 안 먼저, 그다음 이름순)의 첫 사무소', () => {
    const first = firstNearBroker(s.favorites[0]!)!;
    expect(s.contactPlan[0]!.brokerId).toBe(first.broker.id);
    expect(first.group).toBe('in_complex');
  });
});
