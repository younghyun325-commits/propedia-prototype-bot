import { beforeEach, describe, expect, it } from 'vitest';
import { RECENT_MAX, emptySections, useAnalysisStore } from './analysis';
import { EXAMPLE_SECTIONS } from './example';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const st = () => useAnalysisStore.getState();

function fillExample() {
  for (const k of ['conditions', 'funding', 'loanCommon', 'credit', 'mortgage'] as const) {
    st().setSection(k, EXAMPLE_SECTIONS[k]);
  }
}

beforeEach(() => {
  useAnalysisStore.setState({ ...emptySections(), recent: [], updatedAt: null });
  st().reset();
});

describe('최근 분석(analysisId)', () => {
  it('analysisId는 uuid이고 새 분석 시작 때 바뀐다', () => {
    const a = st().analysisId;
    expect(a).toMatch(UUID);
    st().reset();
    expect(st().analysisId).toMatch(UUID);
    expect(st().analysisId).not.toBe(a);
  });

  it('같은 분석으로 S09에 두 번 들어가도 목록은 1개이고 날짜가 갱신된다', () => {
    fillExample();
    st().saveRecent(1000);
    st().setSection('funding', { cashMan: 9999 });
    st().saveRecent(2000);
    expect(st().recent).toHaveLength(1);
    expect(st().recent[0]!.savedAt).toBe(2000);
    expect(st().recent[0]!.sections.funding.cashMan).toBe(9999);
  });

  it('새 분석을 시작하고 S09에 가면 2개가 되고, 새 것이 맨 위', () => {
    fillExample();
    st().saveRecent(1000);
    const first = st().analysisId;
    st().reset();
    fillExample();
    st().saveRecent(2000);
    expect(st().recent).toHaveLength(2);
    expect(st().recent[0]!.id).toBe(st().analysisId);
    expect(st().recent[1]!.id).toBe(first);
  });

  it('복원하면 그 analysisId를 이어 쓰고, 다시 저장하면 그 항목이 맨 위로 간다', () => {
    fillExample();
    st().saveRecent(1000);
    const first = st().analysisId;
    st().reset();
    fillExample();
    st().saveRecent(2000);
    expect(st().restoreRecent(first)).toBe(true);
    expect(st().analysisId).toBe(first);
    st().saveRecent(3000);
    expect(st().recent.map((r) => r.id)).toEqual([first, st().recent[1]!.id]);
    expect(st().recent).toHaveLength(2);
    expect(st().recent[0]!.savedAt).toBe(3000);
  });

  it(`최대 ${RECENT_MAX}개`, () => {
    for (let i = 0; i < RECENT_MAX + 2; i++) {
      st().reset();
      fillExample();
      st().saveRecent(i);
    }
    expect(st().recent).toHaveLength(RECENT_MAX);
  });
});
