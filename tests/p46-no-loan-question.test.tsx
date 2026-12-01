/**
 * P46 B(D112) 대출 질문 없애기: 첫 방문 팝업·수동·붙여넣기·질문 3개 어디에도 대출 문항이 없다. 옛 loanChoice 값은 지우지 않는다.
 * 규칙표 'no-loan'을 꺼 연소득 칸을 넣을 수 있다. persist v12 → v13은 이 규칙이 정한 '해당 없음'(derived) 칸만 빈 칸으로 푼다(사람이 정한 칸은 그대로).
 */
import { describe, expect, it, beforeEach } from 'vitest';
import { pickQuestions } from '../src/domain/pickQuestions';
import { CONDITION_DEFS } from '../src/domain/conditionForm';
import { DERIVE_RULES, NO_LOAN_KEYS, RETIRED_RULE_IDS } from '../src/domain/deriveConditions';
import { quick3Changes } from '../src/lib/quickStart';
import { profileFromSections } from '../src/engine/conditions/profile';
import { emptySections, migrateAnalysisState, migrateProfileV13, useAnalysisStore, V13_RETIRED_RULE_IDS, ANALYSIS_STORE_VERSION } from '../src/store/analysis';
import { ensureProfile, setCondition } from '../src/lib/conditionProfileStore';

const NOW = '2026-11-24T00:00:00.000Z';

beforeEach(() => {
  localStorage.clear();
  useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
});

describe('P46 B 대출 문항 없음', () => {
  it('어느 길에도 대출 문항이 없다(첫 방문·자동·수동, 대출 칸 전부)', () => {
    const p = profileFromSections(emptySections(), { now: NOW, batchId: 'b' });
    for (const opts of [{}, { auto: true }, { auto: true, firstVisit: true }, { firstVisit: true }])
      expect(pickQuestions(p, 3, opts).map((d) => d.key).filter((k) => k.startsWith('funding.loan') || k.startsWith('loanCommon.'))).toEqual([]);
    expect(CONDITION_DEFS.filter((d) => d.group === 'loan' && d.ask)).toEqual([]);
    expect(pickQuestions(p, 3, { auto: true, firstVisit: true }).map((d) => d.key)).toEqual(['funding.totalAssetsMan', 'listing.use']);
  });
  it('질문 3개 답은 대출 칸을 쓰지 않는다', () => {
    expect(quick3Changes({ use: 'live', assets: { rangeId: 'r2' } }).map((c) => c.key)).toEqual(['listing.use', 'funding.totalAssetsMan']);
  });
  it("규칙표에 'no-loan'이 없고(꺼 둔 규칙 목록 = store v13 목록), 대출 없이 봄이어도 연소득을 넣을 수 있다", () => {
    expect(DERIVE_RULES.map((r) => r.id)).not.toContain('no-loan');
    expect([...V13_RETIRED_RULE_IDS]).toEqual([...RETIRED_RULE_IDS]);
    useAnalysisStore.setState({ ...emptySections(), funding: { loanChoice: 'none' }, conditionProfile: null });
    expect(setCondition('loanCommon.annualIncomeMan', 7000, 'user')).toBe(true);
    expect(useAnalysisStore.getState().loanCommon.annualIncomeMan).toBe(7000);
    // 옛 loanChoice는 그대로
    expect(useAnalysisStore.getState().funding.loanChoice).toBe('none');
    expect(ensureProfile().fields['loanCommon.annualIncomeMan']).toMatchObject({ value: 7000, source: 'user' });
  });
});

describe('P46 B persist v12 → v13', () => {
  const v12Profile = () => {
    const p = profileFromSections({ ...emptySections(), funding: { loanChoice: 'none' } }, { now: NOW, batchId: 'm' });
    const fields = { ...p.fields };
    for (const k of NO_LOAN_KEYS)
      fields[k] = { value: null, na: true, source: 'derived', locked: false, confirmed: false, updatedAt: NOW, calcRef: 'rule:no-loan', derivedFrom: ['funding.loanChoice'], basis: 'x' };
    // 사람이 정한 칸(연소득을 사람이 넣음)은 그대로여야 한다
    fields['loanCommon.annualIncomeMan'] = { value: 9000, source: 'user', locked: true, confirmed: true, updatedAt: NOW };
    fields['regions.officetelBand'] = { value: null, na: true, source: 'derived', locked: false, confirmed: false, updatedAt: NOW, calcRef: 'rule:no-officetel' };
    return { ...p, fields };
  };
  it('버전 19(A09a-2 확인 요청 임시 저장)', () => expect(ANALYSIS_STORE_VERSION).toBe(19));
  it("'no-loan'이 정한 derived 칸만 빈 칸으로(표본 저장값: 대출 칸 5개 풀림), 사람 값·다른 규칙 칸·loanChoice는 그대로", () => {
    const p = v12Profile();
    const out = migrateProfileV13(p, 12) as typeof p;
    const freed = NO_LOAN_KEYS.filter((k) => k !== 'loanCommon.annualIncomeMan');
    for (const k of freed) {
      expect(out.fields[k], k).toMatchObject({ value: null, source: 'default' });
      expect(out.fields[k]!.na, k).toBeUndefined();
      expect(out.fields[k]!.calcRef, k).toBeUndefined();
    }
    expect(out.fields['loanCommon.annualIncomeMan']).toMatchObject({ value: 9000, source: 'user', locked: true });
    expect(out.fields['regions.officetelBand']).toMatchObject({ na: true, calcRef: 'rule:no-officetel' });
    expect(out.fields['funding.loanChoice']!.value).toBe('none');
    const st = migrateAnalysisState({ ...emptySections(), funding: { loanChoice: 'none' }, conditionProfile: p }, 12);
    expect((st.funding as { loanChoice?: string }).loanChoice).toBe('none');
    expect(freed).toHaveLength(5);
  });
  it('v13 저장값은 다시 옮기지 않는다(같은 객체)', () => {
    const p = v12Profile();
    expect(migrateProfileV13(p, 13)).toBe(p);
    const clean = profileFromSections(emptySections(), { now: NOW, batchId: 'm' });
    expect(migrateProfileV13(clean, 12)).toBe(clean);
  });
});
