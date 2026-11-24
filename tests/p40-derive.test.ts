// @vitest-environment jsdom
/**
 * P40 C-3 자동 채움 규칙표(domain/deriveConditions): 규칙마다 정하는 값('해당 없음')·이유 문장, 사용자 값(user·said·llm)은 안 덮음,
 * 근거가 바뀌면 다시 계산·근거가 사라지면 빈 칸, 2바퀴 안에 멈춤, 두 규칙이 같은 칸을 정하지 않음(P31 파생 계산 칸과도 겹치지 않음),
 * 새 숫자 없음(규칙 문장·값에 숫자가 없다). 판정 결과를 보지 않는다(fit을 import하지 않음).
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  DERIVE_EXTERNAL_KEYS,
  DERIVE_RULES,
  MAX_PASSES,
  NOT_APPLICABLE,
  NO_LOAN_KEYS,
  applyDerive,
  dependentsByRule,
  derive,
  derivedReason,
  isEmptyField,
  ruleOf,
} from '../src/domain/deriveConditions';
import { profileFromSections } from '../src/engine/conditions/profile';
import { emptySections, useAnalysisStore, type AnalysisSections } from '../src/store/analysis';
import { applyConditionChanges, ensureProfile, setCondition } from '../src/lib/conditionProfileStore';
import { FIELD_KEYS } from '../src/engine/conditions/fields';
import { forbiddenIn } from '../src/lib/wording';
import type { ConditionProfile } from '../src/engine/conditions/types';

const NOW = '2026-11-21T00:00:00.000Z';
const fresh = (s: AnalysisSections = emptySections()) => profileFromSections(s, { now: NOW, batchId: 'd' });
const withF = (p: ConditionProfile, key: string, value: unknown, source: 'user' | 'said' | 'llm' | 'derived' | 'default') => ({
  ...p,
  fields: { ...p.fields, [key]: { value, source, locked: source === 'user', confirmed: false, updatedAt: NOW } },
});

describe('P40 C-3 규칙표', () => {
  it('규칙 2개(P46 D112: no-loan 끔), 칸 키는 모두 프로필 키, 이유는 한 문장(쉬운 말·금지어 없음·숫자 없음)', () => {
    expect(DERIVE_RULES.map((r) => r.id)).toEqual(['no-apartment', 'no-officetel']);
    for (const r of DERIVE_RULES) {
      for (const k of [...r.from, ...r.to]) expect(FIELD_KEYS, k).toContain(k);
      expect(r.value).toBe(NOT_APPLICABLE);
      expect(r.reason.endsWith('요.')).toBe(true);
      expect(r.reason.split(/[.?!]\s/).length).toBe(1);
      expect(forbiddenIn(r.reason)).toEqual([]);
      expect(/\d/.test(r.reason), r.reason).toBe(false);
    }
  });
  it('같은 칸을 두 규칙이 정하지 않고, P31 파생 계산 칸(보유 자산 합계·가격 기준)과 겹치지 않는다', () => {
    const to = DERIVE_RULES.flatMap((r) => r.to);
    expect(new Set(to).size).toBe(to.length);
    for (const k of DERIVE_EXTERNAL_KEYS) expect(to).not.toContain(k);
    // 근거 칸은 어느 규칙의 대상도 아니다(돌고 도는 일 없음)
    for (const r of DERIVE_RULES) for (const k of r.from) expect(to).not.toContain(k);
  });
  it('판정 결과를 보지 않는다(fit·matchCount를 import하지 않음)', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'src', 'domain', 'deriveConditions.ts'), 'utf8');
    expect(src).not.toMatch(/from '\.\.\/engine\/(fit|matchCount)'/);
  });
});

describe('P40 C-3 규칙마다', () => {
  it('처음 상태(모두 기본값)에서는 규칙이 돌지 않는다(기본값은 답이 아님)', () => {
    const r = applyDerive(fresh(), { now: NOW });
    expect(r.patches).toEqual([]);
    expect(r.profile.fields['regions.officetelBand']!.na).toBeUndefined();
  });
  it('집 종류 = 아파트만(답함) → 오피스텔 면적 해당 없음', () => {
    const r = applyDerive(withF(fresh(), 'listing.assetTypes', ['apartment'], 'user'), { now: NOW });
    const f = r.profile.fields['regions.officetelBand']!;
    expect(f).toMatchObject({ value: null, na: true, source: 'derived' });
    expect(ruleOf(f)).toBe('no-officetel');
    expect(derivedReason(f)).toBe(DERIVE_RULES[1]!.reason);
    expect(isEmptyField(f)).toBe(false);
    expect(r.profile.fields['regions.band']!.na).toBeUndefined();
  });
  it('집 종류 = 오피스텔만 → 아파트 평형대 해당 없음', () => {
    const p = withF(fresh(), 'listing.assetTypes', ['officetel'], 'user');
    const r = applyDerive(p, { now: NOW });
    expect(r.profile.fields['regions.band']).toMatchObject({ na: true, source: 'derived' });
    expect(ruleOf(r.profile.fields['regions.band'])).toBe('no-apartment');
  });
  it("P46 D112: 대출 없이 봄이어도 대출 칸은 '해당 없음'이 아니다(연소득을 넣을 수 있어야 함)", () => {
    const p = withF(fresh(), 'funding.loanChoice', 'none', 'user');
    const r = applyDerive(p, { now: NOW });
    for (const k of NO_LOAN_KEYS) expect(r.profile.fields[k]?.na, k).toBeUndefined();
  });
  it('사용자·AI 값(user·said·llm)은 바꾸지 않는다', () => {
    for (const src of ['user', 'said', 'llm'] as const) {
      let p = withF(fresh(), 'funding.loanChoice', 'none', 'user');
      p = withF(p, 'loanCommon.annualIncomeMan', 9000, src);
      const r = applyDerive(p, { now: NOW });
      expect(r.profile.fields['loanCommon.annualIncomeMan'], src).toMatchObject({ value: 9000, source: src });
      expect(r.profile.fields['loanCommon.annualIncomeMan']!.na).toBeUndefined();
    }
  });
  it('근거가 바뀌면 다시 정하고, 근거가 사라지면 빈 칸(앱 기본값이 있는 칸은 기본값)', () => {
    let p = applyDerive(withF(fresh(), 'listing.assetTypes', ['officetel'], 'user'), { now: NOW }).profile;
    expect(p.fields['regions.band']!.na).toBe(true);
    // 아파트를 다시 고름 → 아파트 평형대는 기본값으로, 오피스텔 면적은 해당 없음
    p = withF(p, 'listing.assetTypes', ['apartment'], 'user');
    const r = applyDerive(p, { now: NOW, blank: (k) => (k === 'regions.band' ? ['30'] : null) });
    expect(r.profile.fields['regions.band']).toMatchObject({ value: ['30'], source: 'default' });
    expect(r.profile.fields['regions.band']!.na).toBeUndefined();
    expect(r.profile.fields['regions.officetelBand']!.na).toBe(true);
    // 대출 없이 → 대출도 봄: 해당 없음이던 칸이 빈 칸으로
    let q = applyDerive(withF(fresh(), 'funding.loanChoice', 'none', 'user'), { now: NOW }).profile;
    q = withF(q, 'funding.loanChoice', 'use', 'user');
    const r2 = applyDerive(q, { now: NOW });
    for (const k of NO_LOAN_KEYS) expect(isEmptyField(r2.profile.fields[k]), k).toBe(true);
    expect(r2.patches.every((x) => x.clear)).toBe(true);
  });
  it(`${MAX_PASSES}바퀴 안에 멈추고, 같은 입력이면 같은 객체(다시 돌려도 바뀌지 않음)`, () => {
    for (const p of [fresh(), withF(fresh(), 'listing.assetTypes', ['officetel'], 'user'), withF(fresh(), 'funding.loanChoice', 'none', 'user')]) {
      const r = applyDerive(p, { now: NOW });
      expect(r.stable).toBe(true);
      expect(r.passes).toBeLessThanOrEqual(MAX_PASSES);
      expect(applyDerive(r.profile, { now: NOW }).profile).toBe(r.profile);
      expect(derive(r.profile)).toEqual([]);
    }
  });
  it('근거 칸에 기댄 답에서 정함 칸 목록(패널 "다시 정해져요" 안내)', () => {
    const p = applyDerive(withF(fresh(), 'funding.loanChoice', 'none', 'user'), { now: NOW }).profile;
    // P46 D112: 대출 칸을 정하는 규칙이 없어 기댄 칸 없음
    expect(dependentsByRule(p, 'funding.loanChoice')).toEqual([]);
    // 집 종류는 기본값이라 근거가 아니다
    expect(dependentsByRule(p, 'listing.assetTypes')).toEqual([]);
    const q = applyDerive(withF(p, 'listing.assetTypes', ['apartment'], 'user'), { now: NOW }).profile;
    expect(dependentsByRule(q, 'listing.assetTypes')).toEqual(['regions.officetelBand']);
  });
});

describe('P40 C-3 store에서 도는 때(setCondition·붙여넣기·마이그레이션·팝업 답)', () => {
  beforeEach(() => {
    localStorage.clear();
    useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
  });
  it('처음 만들 때(마이그레이션·옮기기 뒤) 돈다: 옮긴 답(내가 고름)이 근거면 정한다', () => {
    expect(ensureProfile().fields['regions.officetelBand']!.na).toBeUndefined();
    localStorage.clear();
    useAnalysisStore.setState({ ...emptySections(), funding: { loanChoice: 'none' }, conditionProfile: null });
    // P46 D112: 'no-loan' 규칙을 꺼서 대출 칸은 정하지 않는다(옛 loanChoice 값은 그대로)
    expect(ensureProfile().fields['loanCommon.annualIncomeMan']!.na).toBeUndefined();
  });
  it('setCondition 뒤 돌고, 섹션 계산 숫자는 바뀌지 않는다', () => {
    const before = JSON.stringify({ ...useAnalysisStore.getState().loanCommon, ...useAnalysisStore.getState().funding });
    setCondition('funding.loanChoice', 'none', 'user');
    const p = useAnalysisStore.getState().conditionProfile!;
    // P46 D112: 대출 칸은 해당 없음이 되지 않는다(옛 loanChoice 값은 그대로 저장)
    for (const k of NO_LOAN_KEYS) expect(p.fields[k]?.na, k).toBeUndefined();
    expect(useAnalysisStore.getState().funding.loanChoice).toBe('none');
    expect(JSON.stringify({ ...useAnalysisStore.getState().loanCommon, ...useAnalysisStore.getState().funding, loanChoice: undefined })).toBe(
      JSON.stringify({ ...JSON.parse(before), loanChoice: undefined }),
    );
    // 다시 그려도(화면 맞추기) 연소득은 넣을 수 있는 빈 칸
    expect(ensureProfile().fields['loanCommon.annualIncomeMan']!.na).toBeUndefined();
  });
  it('묶음 바꾸기(applyConditionChanges)의 결과에 규칙표가 정한 칸이 담긴다', () => {
    const out = applyConditionChanges([{ key: 'listing.assetTypes', value: ['officetel'], source: 'user' }], 'chip');
    // 아파트 평형대는 해당 없음(새로 정함)
    expect(out.derived.map((x) => [x.key, x.ruleId, !!x.clear])).toEqual([['regions.band', 'no-apartment', false]]);
    expect(useAnalysisStore.getState().conditionProfile!.fields['regions.band']!.na).toBe(true);
    // 아파트만으로 바꾸면 아파트 평형대는 기본값으로 돌아가고 오피스텔 면적이 해당 없음
    const back = applyConditionChanges([{ key: 'listing.assetTypes', value: ['apartment'], source: 'user' }], 'chip');
    expect(back.derived.map((x) => [x.key, x.ruleId, !!x.clear]).sort()).toEqual([
      ['regions.band', 'no-apartment', true],
      ['regions.officetelBand', 'no-officetel', false],
    ]);
    expect(useAnalysisStore.getState().conditionProfile!.fields['regions.band']).toMatchObject({ source: 'default', value: ['30'] });
  });
});
