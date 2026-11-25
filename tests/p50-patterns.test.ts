/**
 * P50 D143 무늬 5개: 정의·색 = colors.ts(fitStyle), 무늬끼리 다름(타일 화소), 회색 = 점, 타일 8~12px·선 1~1.5px, 불투명도 상수 한 곳(0.45~0.6).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { FIT_STATUSES } from '../src/engine/fit';
import { fitStyle } from '../src/lib/fitView';
import { FIT_PATTERNS, patternImageId } from '../src/config/fitPatterns';
import { FIT_AREA } from '../src/config/mapStyles';
import { patternTile, tileDataUrl, ensurePatternImages } from '../src/features/map/areas/patternImages';

const alphaMask = (s: (typeof FIT_STATUSES)[number]) => {
  const t = patternTile(s, 1);
  // 같은 크기로 비교하려고 24×24로 반복해 펼친다
  const out: number[] = [];
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) out.push(t.data[((y % t.height) * t.width + (x % t.width)) * 4 + 3]! > 127 ? 1 : 0);
  return out;
};

describe('P50 무늬 정의', () => {
  // P51S D164: 파랑 격자 → 굵은 가로 줄무늬(stripes, 선 2.5px)
  // P52 D173: 회색 점 무늬 → 무늬 없음(옅은 채움 + 점선 테두리, tests/p52-gray-dashed)
  it('신호등별 무늬: 초록 마름모 망 · 파랑 굵은 가로 줄무늬 · 노랑 벽돌 · 빨강 사선 · 회색 무늬 없음', () => {
    expect(Object.fromEntries(FIT_STATUSES.map((s) => [s, FIT_PATTERNS[s].kind]))).toEqual({ green: 'diamond', blue: 'stripes', yellow: 'brick', red: 'diagonal', gray: 'none' });
  });
  it('타일 8~12px, 선 1~1.5px(파랑 굵은 줄무늬만 2.5px)', () => {
    for (const s of FIT_STATUSES) {
      expect(FIT_PATTERNS[s].tile).toBeGreaterThanOrEqual(8);
      expect(FIT_PATTERNS[s].tile).toBeLessThanOrEqual(12);
      expect(FIT_PATTERNS[s].line).toBeGreaterThanOrEqual(1);
      expect(FIT_PATTERNS[s].line).toBeLessThanOrEqual(s === 'blue' ? 2.5 : 1.5);
    }
  });
  it('색 = colors.ts fitStatus(새 색 없음), 바탕 투명', () => {
    // P52 D173: 회색은 무늬 그림이 없다(채움 색)
    for (const s of FIT_STATUSES.filter((x) => x !== 'gray')) {
      const t = patternTile(s, 1);
      const hex = fitStyle(s).fill.replace('#', '');
      const i = [...Array(t.width * t.height).keys()].find((k) => t.data[k * 4 + 3]! === 255)!;
      expect([t.data[i * 4], t.data[i * 4 + 1], t.data[i * 4 + 2]]).toEqual([0, 2, 4].map((o) => parseInt(hex.slice(o, o + 2), 16)));
      expect([...Array(t.width * t.height).keys()].some((k) => t.data[k * 4 + 3] === 0)).toBe(true);
    }
  });
  it('무늬끼리 서로 다르다(타일 화소 비교)', () => {
    const masks = FIT_STATUSES.map(alphaMask);
    for (let a = 0; a < masks.length; a++)
      for (let b = a + 1; b < masks.length; b++) {
        const diff = masks[a]!.filter((v, i) => v !== masks[b]![i]).length;
        expect(diff, `${FIT_STATUSES[a]} ↔ ${FIT_STATUSES[b]}`).toBeGreaterThan(20);
      }
  });
  it('기기 픽셀 비율만큼 크게(최대 3배)', () => {
    expect(patternTile('red', 2).width).toBe(FIT_PATTERNS.red.tile * 2);
    expect(patternTile('red', 2).pixelRatio).toBe(2);
    expect(patternTile('red', 5).pixelRatio).toBe(3);
  });
  it('범례 견본 data URL(BMP), 지도 그림 이름', () => {
    expect(tileDataUrl(patternTile('green'))).toMatch(/^data:image\/bmp;base64,Qk/);
    expect(patternImageId('gray')).toBe('fit-pat-gray');
    const added: string[] = [];
    ensurePatternImages({ hasImage: (id) => id === 'fit-pat-red', addImage: (id) => void added.push(id) }, 2);
    // P52 D173: 회색 무늬 그림은 넣지 않는다
    expect(added.sort()).toEqual(['fit-pat-blue', 'fit-pat-green', 'fit-pat-yellow']);
  });
  it('채우기 불투명도 상수 한 곳(0.45~0.6)', () => {
    expect(FIT_AREA.fillOpacity).toBeGreaterThanOrEqual(0.45);
    expect(FIT_AREA.fillOpacity).toBeLessThanOrEqual(0.6);
    const src = fs.readFileSync(path.resolve(__dirname, '../src/features/map/areas/model.ts'), 'utf8');
    expect(src).toContain('FIT_AREA.fillOpacity');
    expect(src).not.toMatch(/'fill-opacity':\s*0\.\d/);
  });
});
