import { describe, expect, it } from 'vitest';
import {
  buildPath as buildFlowPath,
  entryBlock,
  s11Cards,
  isNextBlocked,
  nextScreen,
  prevScreen,
  progress,
  skippedScreens,
  undecidedScreens,
  type FlowState,
} from './flow';

const buildPath = (s: FlowState) => buildFlowPath(s).screens;

const TAIL = ['S09', 'S10', 'S11', 'S12'];

describe('flow 경로', () => {
  it('대출 없음', () => {
    expect(buildPath({ loanChoice: 'none' })).toEqual(['S01', 'S02', 'S04', ...TAIL]);
  });
  it('선택 전은 S01·S02까지만 확정하고 pendingAfter S02', () => {
    expect(buildFlowPath({})).toEqual({ screens: ['S01', 'S02'], pendingAfter: 'S02' });
    expect(buildFlowPath({ loanChoice: 'none' }).pendingAfter).toBeNull();
    expect(buildFlowPath({ loanChoice: 'use' }).pendingAfter).toBeNull();
  });
  it('주담대만', () => {
    expect(buildPath({ loanChoice: 'use', loanTypes: ['mortgage'] })).toEqual([
      'S01',
      'S02',
      'S03',
      'S06',
      'S08',
      ...TAIL,
    ]);
  });
  it('신용만', () => {
    expect(buildPath({ loanChoice: 'use', loanTypes: ['credit'] })).toEqual([
      'S01',
      'S02',
      'S03',
      'S05',
      'S07',
      ...TAIL,
    ]);
  });
  const both = ['S01', 'S02', 'S03', 'S05', 'S06', 'S07', 'S08', ...TAIL];
  it('둘 다', () => {
    expect(buildPath({ loanChoice: 'use', loanTypes: ['mortgage', 'credit'] })).toEqual(both);
  });
  it("'아직 모르겠어요'와 미선택은 둘 다", () => {
    expect(buildPath({ loanChoice: 'use', loanTypes: ['unknown'] })).toEqual(both);
    expect(buildPath({ loanChoice: 'use', loanTypes: [] })).toEqual(both);
    expect(buildPath({ loanChoice: 'use' })).toEqual(both);
  });
});

describe('flow 이동', () => {
  it('주담대만: S03 다음은 S06', () => {
    expect(nextScreen({ loanChoice: 'use', loanTypes: ['mortgage'] }, 'S03')).toBe('S06');
  });
  it('신용만: S05 다음은 S07', () => {
    expect(nextScreen({ loanChoice: 'use', loanTypes: ['credit'] }, 'S05')).toBe('S07');
  });
  it('S04에서 다음은 S09', () => {
    expect(nextScreen({ loanChoice: 'none' }, 'S04')).toBe('S09');
  });
  it('경로에 없는 화면: 다음은 표 순서상 뒤의 첫 경로 화면, 이전은 앞의 마지막 경로 화면', () => {
    const s = { loanChoice: 'use', loanTypes: ['mortgage'] } as const;
    expect(nextScreen(s, 'S05')).toBe('S06');
    expect(prevScreen(s, 'S05')).toBe('S03');
    expect(nextScreen(s, 'S04')).toBe('S06');
    expect(nextScreen({ loanChoice: 'none' }, 'S06')).toBe('S09');
  });
  it('이전', () => {
    expect(prevScreen({ loanChoice: 'none' }, 'S09')).toBe('S04');
    expect(prevScreen({ loanChoice: 'use', loanTypes: ['credit'] }, 'S09')).toBe('S07');
    expect(prevScreen({}, 'S01')).toBeUndefined();
  });
  it('마지막 화면 다음은 없다', () => {
    expect(nextScreen({ loanChoice: 'none' }, 'S12')).toBeUndefined();
  });
  it('선택 전: S01 다음은 S02, S02와 그 뒤 화면은 다음이 막힌다', () => {
    expect(nextScreen({}, 'S01')).toBe('S02');
    expect(isNextBlocked({}, 'S01')).toBe(false);
    expect(isNextBlocked({}, 'S02')).toBe(true);
    expect(nextScreen({}, 'S02')).toBeUndefined();
    expect(isNextBlocked({}, 'S04')).toBe(true);
    expect(prevScreen({}, 'S04')).toBe('S02');
    expect(isNextBlocked({ loanChoice: 'none' }, 'S02')).toBe(false);
  });
  it('선택 전: 건너뜀 없이 S03~S12는 선택 전', () => {
    expect(skippedScreens({})).toEqual([]);
    expect(undecidedScreens({})).toEqual([
      'S03',
      'S04',
      'S05',
      'S06',
      'S07',
      'S08',
      'S09',
      'S10',
      'S11',
      'S12',
    ]);
    expect(undecidedScreens({ loanChoice: 'none' })).toEqual([]);
  });
  it('대출 없음이면 S03, S05~S08을 건너뛴다', () => {
    expect(skippedScreens({ loanChoice: 'none' })).toEqual(['S03', 'S05', 'S06', 'S07', 'S08']);
  });
  it('대출을 쓰면 S04를 건너뛴다', () => {
    expect(skippedScreens({ loanChoice: 'use', loanTypes: ['credit'] })).toEqual([
      'S04',
      'S06',
      'S08',
    ]);
  });
  it('진행률 = (경로상 위치 + 1) ÷ 경로 길이', () => {
    expect(progress({ loanChoice: 'none' }, 'S04')).toBeCloseTo(3 / 7);
    expect(progress({ loanChoice: 'none' }, 'S12')).toBe(1);
    expect(progress({ loanChoice: 'use' }, 'S01')).toBeCloseTo(1 / 11);
  });
  it('선택 전 진행률은 S01·S02 구간에서 기존 계산(대출 없음 경로 7칸)을 유지한다', () => {
    expect(progress({}, 'S01')).toBeCloseTo(1 / 7);
    expect(progress({}, 'S02')).toBeCloseTo(2 / 7);
  });
});

describe('P7 기회비용 진입(S10·S11)과 P8 S12 진입', () => {
  it('경로는 그대로 S09 → S10 → S11 → S12', () => {
    expect(buildPath({ loanChoice: 'none' }).slice(-4)).toEqual(['S09', 'S10', 'S11', 'S12']);
    expect(nextScreen({ loanChoice: 'use', loanTypes: ['mortgage'] }, 'S09')).toBe('S10');
    expect(nextScreen({ loanChoice: 'none' }, 'S10')).toBe('S11');
  });
  it('S09 미완료(fundingReady false)면 S10·S11 진입을 막고, 판단 전(undefined)은 막지 않는다', () => {
    expect(entryBlock({ loanChoice: 'none', fundingReady: false }, 'S10')).toBe(
      'funding_incomplete',
    );
    expect(entryBlock({ loanChoice: 'none', fundingReady: false }, 'S11')).toBe(
      'funding_incomplete',
    );
    expect(entryBlock({ loanChoice: 'none', fundingReady: true }, 'S10')).toBeNull();
    expect(entryBlock({ loanChoice: 'none' }, 'S10')).toBeNull();
    expect(entryBlock({ loanChoice: 'none', fundingReady: false }, 'S09')).toBeNull();
  });
  it('S12는 열려 있고, S09 미완료여도 들어간다(화면에서 안내)', () => {
    expect(entryBlock({ loanChoice: 'none', fundingReady: true }, 'S12')).toBeNull();
    expect(entryBlock({ loanChoice: 'none', fundingReady: false }, 'S12')).toBeNull();
    expect(nextScreen({ loanChoice: 'none' }, 'S11')).toBe('S12');
    expect(nextScreen({ loanChoice: 'use', loanTypes: ['credit'] }, 'S11')).toBe('S12');
  });
  it('S12 progress는 끝(1), 어느 경로든 S12는 건너뜀이 아니다', () => {
    expect(progress({ loanChoice: 'none' }, 'S12')).toBe(1);
    expect(progress({ loanChoice: 'use', loanTypes: ['mortgage'] }, 'S12')).toBe(1);
    expect(skippedScreens({ loanChoice: 'none' })).not.toContain('S12');
    expect(skippedScreens({ loanChoice: 'use', loanTypes: ['credit'] })).not.toContain('S12');
    expect(skippedScreens({ loanChoice: 'use', loanTypes: ['credit'] })).toEqual([
      'S04',
      'S06',
      'S08',
    ]);
  });
  it('실거주면 월세 카드를 숨긴다', () => {
    expect(s11Cards('live').rent).toBe(false);
    expect(s11Cards('jeonse').rent).toBe(true);
    expect(s11Cards('wolse').rent).toBe(true);
  });
  it('기존 skipped·progress는 fundingReady와 상관없다', () => {
    const a = { loanChoice: 'use' as const, loanTypes: ['credit' as const] };
    expect(skippedScreens({ ...a, fundingReady: false })).toEqual(skippedScreens(a));
    expect(progress({ ...a, fundingReady: false }, 'S10')).toBe(progress(a, 'S10'));
  });
});
