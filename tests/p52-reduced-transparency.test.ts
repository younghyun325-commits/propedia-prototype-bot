// @vitest-environment jsdom
/**
 * P52 D167 "투명도 줄이기": 설정이 참이면 불투명 바탕(1.0)·빛 반사 없음, 설정이 바뀌면 알림 → 바탕 종류가 바뀌어 그림 이름이 달라진다(새 그림을 다시 넣음).
 * 캔버스는 jsdom에 없어 2D 컨텍스트를 기록용 가짜로 바꿔 그리기 호출을 본다.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GLASS, glassVariant, pillIconExpr, pillSlots } from '../src/features/map/map/fitPills';
import { addPillImage, drawPill, onReducedTransparencyChange, reducedTransparency } from '../src/features/map/map/pillImage';

type Listener = () => void;
function mockMedia(initial: boolean) {
  const ls = new Set<Listener>();
  const mq = {
    matches: initial,
    addEventListener: (_: string, f: Listener) => ls.add(f),
    removeEventListener: (_: string, f: Listener) => ls.delete(f),
  };
  vi.stubGlobal('matchMedia', vi.fn(() => mq));
  window.matchMedia = globalThis.matchMedia as typeof window.matchMedia;
  return {
    set(v: boolean) {
      mq.matches = v;
      for (const f of ls) f();
    },
    count: () => ls.size,
  };
}

function fakeCanvas() {
  const rec = { gradients: 0, fills: [] as string[], texts: [] as string[] };
  const ctx = {
    font: '',
    fillStyle: '' as unknown,
    strokeStyle: '' as unknown,
    lineWidth: 1,
    textBaseline: '',
    shadowColor: '',
    shadowBlur: 0,
    shadowOffsetY: 0,
    globalCompositeOperation: '',
    scale() {},
    save() {},
    restore() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    closePath() {},
    clip() {},
    stroke() {},
    fill() {
      rec.fills.push(String(ctx.fillStyle))
    },
    fillRect() {
      rec.fills.push('rect')
    },
    fillText(t: string) {
      rec.texts.push(t)
    },
    measureText: (t: string) => ({ width: t.length * 7 }),
    createLinearGradient() {
      rec.gradients++
      return { addColorStop() {} }
    },
    getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ctx as never);
  return rec;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('P52 투명도 줄이기', () => {
  it('설정 참 → 불투명 바탕·빛 반사 없음(solid)', () => {
    mockMedia(true);
    expect(reducedTransparency()).toBe(true);
    expect(glassVariant('base', reducedTransparency())).toBe('solid');
    expect(GLASS.solid).toMatchObject({ bgOpacity: 1, highlight: null });
  });
  it('그리기: 기본 바탕은 빛 반사(그라데이션)를 그리고, 투명도 줄이기는 그리지 않는다', () => {
    const rec = fakeCanvas();
    const slots = pillSlots({ green: 2, blue: 0, yellow: 5 }, true);
    expect(drawPill(slots, 'normal', 1, 1)).not.toBeNull();
    expect(rec.gradients).toBe(1);
    expect(rec.fills).toContain('rgba(255,255,255,0.72)');
    rec.gradients = 0;
    rec.fills.length = 0;
    expect(drawPill(slots, 'solid', 1, 2)!.pixelRatio).toBe(2);
    expect(rec.gradients).toBe(0);
    expect(rec.fills).toContain('rgba(255,255,255,1)');
    expect(rec.texts).toEqual(['2', '0', '5', '2', '0', '5']);
  });
  it('설정이 바뀌면 알림 → 바탕 종류·그림 이름이 바뀌어 새 그림을 넣는다', () => {
    const media = mockMedia(false);
    const seen: boolean[] = [];
    const off = onReducedTransparencyChange(() => seen.push(reducedTransparency()));
    expect(media.count()).toBe(1);
    const before = JSON.stringify(pillIconExpr(false, glassVariant('base', reducedTransparency()), 1));
    media.set(true);
    expect(seen).toEqual([true]);
    const after = JSON.stringify(pillIconExpr(false, glassVariant('base', reducedTransparency()), 1));
    expect(after).not.toBe(before);
    expect(after).toContain('solid');
    off();
    expect(media.count()).toBe(0);
  });
  it('그림 넣기: 유리 상자 이름만 그려 넣고, 이미 있으면 다시 넣지 않는다', () => {
    fakeCanvas();
    const added: string[] = [];
    const map = { hasImage: (id: string) => added.includes(id), addImage: (id: string) => void added.push(id) };
    expect(addPillImage(map, 'fit-pill|2|0|5|0|solid|1')).toBe(true);
    expect(addPillImage(map, 'fit-pill|2|0|5|0|solid|1')).toBe(true);
    expect(addPillImage(map, 'fit-pill|2|0|5|0|normal|1')).toBe(true);
    expect(addPillImage(map, 'fit-pat-red')).toBe(false);
    expect(added).toEqual(['fit-pill|2|0|5|0|solid|1', 'fit-pill|2|0|5|0|normal|1']);
  });
});
