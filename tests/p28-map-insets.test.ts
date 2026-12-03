/**
 * P28 지도 패널 너비·접힘 → 그릴 너비와 지도 여백(insets). 패널은 지도 위에 겹쳐 있어 지도 캔버스는 그대로이고
 * 가려진 영역만 insets로 알린다(src/features/map/map/insets.ts mapLayout, src/lib/panelLayout.ts fitPanels).
 */
import { describe, expect, it } from 'vitest';
import { mapLayout, type MapLayoutInput } from '../src/features/map/map/insets';
import { fitPanels } from '../src/lib/panelLayout';

const base: MapLayoutInput = {
  boxW: 1168,
  vp: 'wide',
  leftOpen: true,
  leftW: 320,
  rightW: 400,
  inspectorShown: true,
  inspectorCollapsed: false,
  sideTop: 64,
  sideBottom: 12,
};
const open = (r: ReturnType<typeof mapLayout>, boxW: number) => boxW - r.insets.left - r.insets.right;

describe('P28 mapLayout', () => {
  it('기본(1440 창 = 지도 1168px, wide): P27까지와 같은 여백', () => {
    const r = mapLayout(base);
    expect(r.insets).toEqual({ top: 64, bottom: 48, left: 12 + 320 + 12, right: 12 + 400 + 12 });
    expect(r.leftW).toBe(320);
    expect(r.rightW).toBe(400);
  });

  it('너비를 바꾸면 여백도 바뀐다', () => {
    const r = mapLayout({ ...base, boxW: 1600, leftW: 400, rightW: 560 });
    expect(r.insets.left).toBe(424);
    expect(r.insets.right).toBe(584);
  });

  it('인스펙터를 접으면 40px 막대만 여백', () => {
    const r = mapLayout({ ...base, inspectorCollapsed: true });
    expect(r.insets.right).toBe(12 + 40 + 12);
    expect(r.rightW).toBe(400); // 펼칠 때 너비는 그대로
  });

  it('좌측 패널을 접으면 아이콘 줄(52px) 여백, wide에서도', () => {
    expect(mapLayout({ ...base, leftOpen: false }).insets.left).toBe(12 + 52 + 12);
    expect(mapLayout({ ...base, vp: 'mid', leftOpen: false }).insets.left).toBe(12 + 52 + 12);
  });

  it('가려지지 않은 영역이 400px보다 좁아지면 인스펙터부터 줄인다', () => {
    const r = mapLayout({ ...base, boxW: 1400, leftW: 480, rightW: 640 });
    expect(open(r, 1400)).toBe(400);
    expect(r.leftW).toBe(480);
    expect(r.rightW).toBe(1400 - 400 - 480 - 48);
    // 인스펙터를 최소(300)까지 줄여도 모자라면 좌측 패널을 줄인다
    const s = mapLayout({ ...base, boxW: 1100, leftW: 480, rightW: 640 });
    expect(s.rightW).toBe(300);
    expect(s.leftW).toBe(1100 - 400 - 300 - 48);
    expect(open(s, 1100)).toBe(400);
  });

  it('mid: 인스펙터는 고를 때만 겹쳐 떠서 여백에 넣지 않는다', () => {
    const r = mapLayout({ ...base, boxW: 1008, vp: 'mid' });
    expect(r.insets.right).toBe(12);
    expect(r.insets.left).toBe(344);
  });

  it('narrow: 하단 시트(패널 여백 없음)', () => {
    const r = mapLayout({ ...base, boxW: 700, vp: 'narrow', sideBottom: 300 });
    expect(r.insets).toEqual({ top: 64, bottom: 312, left: 12, right: 12 });
  });
});

describe('P28 fitPanels(분석 화면)', () => {
  it('본문이 400px보다 좁아지면 오른쪽부터 최소까지, 그다음 왼쪽', () => {
    expect(fitPanels({ available: 1440, left: 272, right: 380, leftMin: 220, rightMin: 300 })).toEqual({ left: 272, right: 380, content: 788 });
    const r = fitPanels({ available: 1024, left: 480, right: 640, leftMin: 220, rightMin: 300 });
    expect(r).toEqual({ left: 324, right: 300, content: 400 });
    // 오른쪽이 없거나 접혀 줄일 수 없으면 왼쪽만
    expect(fitPanels({ available: 900, left: 480, right: 40, leftMin: 220, rightMin: 40, rightResizable: false }).left).toBe(460);
  });
});
