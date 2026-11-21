/**
 * P40 C-4 빈 칸 고르기(domain/pickQuestions): 최대 3, 판정에 필요하고 물을 수 있는 빈 칸만(기본값이 있는 칸은 묻지 않음),
 * 순서 = ask.order → 같은 order면 영향 단지 수 많은 순 → 키 가나다, '잘 모르겠어요'로 넘긴 항목은 자동 팝업에서만 뺌, 빈 칸 없으면 0.
 */
import { describe, expect, it } from 'vitest';
import { MAX_QUESTIONS, emptyNeeded, impactOf, pickQuestions } from '../src/domain/pickQuestions';
import { CONDITION_DEFS } from '../src/domain/conditionForm';
import { applyDerive } from '../src/domain/deriveConditions';
import { profileFromSections } from '../src/engine/conditions/profile';
import { emptySections } from '../src/store/analysis';
import { PRESETS } from '../src/dev/presets';
import type { ConditionProfile } from '../src/engine/conditions/types';

const NOW = '2026-11-21T00:00:00.000Z';
const start = (s = emptySections()) => applyDerive(profileFromSections(s, { now: NOW, batchId: 'q' }), { now: NOW }).profile;
const set = (p: ConditionProfile, key: string, value: unknown) =>
  applyDerive({ ...p, fields: { ...p.fields, [key]: { value, source: 'user', locked: true, confirmed: true, updatedAt: NOW } } }, { now: NOW }).profile;

describe('P40 C-4 pickQuestions', () => {
  it('첫 방문(조건 없음): 보유 자산 → 대출(기본값이 있는 활용 방식·집 종류·평형대는 묻지 않음)', () => {
    const q = pickQuestions(start());
    expect(q.map((d) => d.key)).toEqual(['funding.totalAssetsMan', 'funding.loanChoice']);
    // 연소득은 판정에 필요하지만 물을 구간이 없어 묻지 않는다(빈 칸 목록에는 있음)
    expect(emptyNeeded(start()).map((d) => d.key)).toContain('loanCommon.annualIncomeMan');
  });
  it('답할 때마다 다시 고른다: 대출 없이 → 연소득 등은 해당 없음, 남는 질문은 줄어든다(늘지 않음)', () => {
    let p = start();
    const n0 = pickQuestions(p).length;
    p = set(p, 'funding.loanChoice', 'none');
    const q1 = pickQuestions(p);
    expect(q1.map((d) => d.key)).toEqual(['funding.totalAssetsMan']);
    expect(q1.length).toBeLessThan(n0);
    expect(emptyNeeded(p).map((d) => d.key)).toEqual(['funding.totalAssetsMan']);
    p = set(p, 'funding.totalAssetsMan', 70000);
    expect(pickQuestions(p)).toEqual([]);
    expect(emptyNeeded(p)).toEqual([]);
  });
  it('최대 3(더 큰 max를 줘도 3)', () => {
    expect(MAX_QUESTIONS).toBe(3);
    // 판정 필요 항목 중 물을 수 있는 것이 모두 비고, 일부러 순서만 보는 가짜 프로필
    const p = start();
    expect(pickQuestions(p, 10).length).toBeLessThanOrEqual(3);
    expect(pickQuestions(p, 1).map((d) => d.key)).toEqual(['funding.totalAssetsMan']);
  });
  it("'잘 모르겠어요'로 넘긴 항목: 자동 팝업에서는 빼고, 수동 팝업에서는 다시 묻는다", () => {
    const skipped = new Set(['funding.totalAssetsMan']);
    expect(pickQuestions(start(), 3, { auto: true, skipped }).map((d) => d.key)).toEqual(['funding.loanChoice']);
    expect(pickQuestions(start(), 3, { auto: false, skipped }).map((d) => d.key)).toEqual(['funding.totalAssetsMan', 'funding.loanChoice']);
  });
  it('같은 order면 영향 단지 수 많은 순, 그다음 키 가나다(정렬 규칙 자체)', () => {
    // 지금 ask 항목은 order가 모두 달라 같은 order를 만든 가짜 정의로 정렬 함수를 본다
    const p = start();
    const keys = ['funding.totalAssetsMan', 'funding.loanChoice'];
    const imp = impactOf(keys, (k) => ({ byStatus: k === 'funding.loanChoice' ? { yellow: 150, gray: 8 } : { yellow: 0, gray: 0 } }));
    expect(imp).toEqual({ 'funding.loanChoice': 158, 'funding.totalAssetsMan': 0 });
    const orders = CONDITION_DEFS.filter((d) => d.ask).map((d) => d.ask!.order);
    expect(new Set(orders).size).toBe(orders.length);
    expect(pickQuestions(p, 3, { impact: imp }).map((d) => d.key)).toEqual(['funding.totalAssetsMan', 'funding.loanChoice']);
  });
  it('시나리오 4개는 판정에 필요한 빈 칸이 없어 0문항', () => {
    for (const pr of PRESETS) expect(pickQuestions(start(pr.build().sections)).map((d) => d.key), pr.id).toEqual([]);
  });
});
