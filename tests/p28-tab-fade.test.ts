/** P28.2 지도 좌측 탭 줄: 흐린 가장자리 판정(fadeEdges)과 review:screens 탭 기대(tabFitProblems) */
import { describe, expect, it } from 'vitest';
import { TAB_FADE_PX, fadeEdges, fadeMask } from '../src/features/map/panel/tabFade';
import { tabFitProblems, type TabFit } from '../scripts/review/screens';

describe('fadeEdges', () => {
  it('넘침 없음 → 양쪽 false', () => {
    expect(fadeEdges({ scrollLeft: 0, clientWidth: 266, scrollWidth: 266 })).toEqual({ left: false, right: false });
  });
  it('맨 왼쪽 → 오른쪽만', () => {
    expect(fadeEdges({ scrollLeft: 0, clientWidth: 266, scrollWidth: 300 })).toEqual({ left: false, right: true });
  });
  it('가운데 → 양쪽', () => {
    expect(fadeEdges({ scrollLeft: 10, clientWidth: 266, scrollWidth: 300 })).toEqual({ left: true, right: true });
  });
  it('맨 끝 → 왼쪽만', () => {
    expect(fadeEdges({ scrollLeft: 34, clientWidth: 266, scrollWidth: 300 })).toEqual({ left: true, right: false });
  });
  it('1px 오차는 가려지지 않은 것으로', () => {
    expect(fadeEdges({ scrollLeft: 0, clientWidth: 266, scrollWidth: 267 })).toEqual({ left: false, right: false });
    expect(fadeEdges({ scrollLeft: 1, clientWidth: 266, scrollWidth: 268 })).toEqual({ left: false, right: false });
    expect(fadeEdges({ scrollLeft: 0.5, clientWidth: 266, scrollWidth: 266.5 })).toEqual({ left: false, right: false });
  });
  it('마스크는 가려진 쪽에만, 없으면 undefined', () => {
    expect(fadeMask({ left: false, right: false })).toBeUndefined();
    expect(fadeMask({ left: false, right: true })).toBe(`linear-gradient(to right, #000 0, #000 calc(100% - ${TAB_FADE_PX}px), transparent 100%)`);
    expect(fadeMask({ left: true, right: false })).toBe(`linear-gradient(to right, transparent 0, #000 ${TAB_FADE_PX}px, #000 100%)`);
  });
});

const tab = (label: string, over: Partial<TabFit['tabs'][number]> = {}): TabFit['tabs'][number] => ({
  label, width: 50, height: 37, padL: 8, padR: 8, text: 34, fontSize: 15, visible: true, ...over,
});
const fit = (over: Partial<TabFit> = {}): TabFit => ({
  panelWidth: 320, clientWidth: 266, scrollWidth: 266, content: 260, gap: 2, rowPadL: 12, rowPadR: 8, rowGap: 4, collapseWidth: 28, rootFont: 16,
  fadeWidth: 20, fadeLeft: false, fadeRight: false,
  tabs: ['이 동', '즐겨찾기', '레이어', '사업', '고시'].map((l) => tab(l)),
  end: { fadeLeft: false, fadeRight: false, lastRight: 300, listRight: 300, lastHidden: false },
  ...over,
});

describe('tabFitProblems', () => {
  it('320·보통: 넘침 0·여유 2px·가장자리 없음이면 통과', () => {
    expect(tabFitProblems(320, 1, fit(), [])).toEqual([]);
  });
  it('320·보통: 여유가 2px 미만이거나 가려진 탭이 있으면 실패', () => {
    expect(tabFitProblems(320, 1, fit({ content: 265 }), []).join()).toContain('여유 부족');
    const hidden = fit({ content: 268, fadeRight: true, tabs: [tab('이 동'), tab('고시', { visible: false })] });
    const p = tabFitProblems(320, 1, hidden, []).join();
    expect(p).toContain('흐린 가장자리 보임');
    expect(p).toContain('가려진 탭: 고시');
  });
  it('크게·220: 넘침은 허용, 끝까지 스크롤하면 마지막 탭이 보여야 함', () => {
    const over = fit({ content: 283, fadeRight: true, end: { fadeLeft: true, fadeRight: false, lastRight: 300, listRight: 300, lastHidden: false } });
    expect(tabFitProblems(320, 1.25, over, [])).toEqual([]);
    expect(tabFitProblems(220, 1, over, [])).toEqual([]);
    const stuck = fit({ content: 283, fadeRight: true, end: { fadeLeft: true, fadeRight: true, lastRight: 310, listRight: 300, lastHidden: true } });
    expect(tabFitProblems(320, 1.25, stuck, []).length).toBe(2);
  });
  it('두 줄 탭·36px 미만 높이·넘침 없는데 가장자리는 실패', () => {
    expect(tabFitProblems(480, 1, fit(), ['즐겨찾기']).join()).toContain('두 줄 탭');
    expect(tabFitProblems(480, 1, fit({ tabs: [tab('이 동', { height: 31.3 })] }), []).join()).toContain('36px 미만');
    expect(tabFitProblems(480, 1, fit({ fadeRight: true }), []).join()).toContain('넘침 없는데');
  });
});
