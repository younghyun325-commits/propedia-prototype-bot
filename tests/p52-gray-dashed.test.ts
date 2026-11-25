/**
 * P52 D173 회색 영역: 무늬 없음 · 아주 옅은 회색 채움(0.18) · 같은 굵기 점선 테두리([2, 1.5]) · 흰 받침선 그대로. 다른 네 무늬 정의는 P51S(922400d) 그대로.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { FIT_PATTERNS, GRAY_AREA, hasPattern, patternImageId } from '../src/config/fitPatterns';
import { areaFillLayer, areaHaloLayer, areaLayers, areaLineLayer } from '../src/features/map/areas/model';
import { patternTile } from '../src/features/map/areas/patternImages';
import { fitStyle } from '../src/lib/fitView';
import { fitAreaWidthExpr } from '../src/config/mapStyles';

const ROOT = path.resolve(__dirname, '..');
const ls = areaLayers('#5d34a9') as unknown as { id: string; paint: Record<string, unknown> }[];
const layer = (id: string) => ls.find((l) => l.id === id)!;

describe('P52 회색 영역 옅은 채움 + 점선', () => {
  it('회색 무늬 정의: 무늬 없음, 채움 0.18, 점선 [2, 1.5]', () => {
    expect(FIT_PATTERNS.gray.kind).toBe('none');
    expect(FIT_PATTERNS.gray.name).toBe('옅은 채움 + 점선 테두리');
    expect(hasPattern('gray')).toBe(false);
    expect(GRAY_AREA).toEqual({ fillOpacity: 0.18, dash: [2, 1.5] });
    // 무늬 타일은 모두 투명
    const t = patternTile('gray', 1);
    expect([...Array(t.width * t.height).keys()].every((k) => t.data[k * 4 + 3] === 0)).toBe(true);
  });
  it('지도 층: 회색 채움은 무늬 그림 없이 회색 0.18, 테두리는 같은 굵기 점선', () => {
    for (const s of ['parcel', 'building'] as const) {
      const fill = layer(areaFillLayer(s, 'gray')).paint;
      expect(fill['fill-pattern']).toBeUndefined();
      expect(fill['fill-color']).toBe(fitStyle('gray').fill);
      expect(fill['fill-opacity']).toBe(0.18);
      const line = layer(areaLineLayer(s, 'gray')).paint;
      expect(line['line-dasharray']).toEqual([2, 1.5]);
      expect(line['line-width']).toEqual(fitAreaWidthExpr());
      // 흰 받침선 그대로
      expect(layer(areaHaloLayer(s)).paint['line-color']).toBe('#ffffff');
    }
  });
  it('다른 네 상태는 무늬 그림 그대로·점선 없음', () => {
    for (const st of ['green', 'blue', 'yellow', 'red'] as const) {
      expect(layer(areaFillLayer('parcel', st)).paint['fill-pattern']).toBe(patternImageId(st));
      expect(layer(areaLineLayer('parcel', st)).paint['line-dasharray']).toBeUndefined();
    }
  });
  it('다른 네 무늬 정의는 P51S(922400d) 그대로', () => {
    let before: string;
    try {
      before = execFileSync('git', ['show', '922400d:src/config/fitPatterns.ts'], { cwd: ROOT, encoding: 'utf8' });
    } catch {
      return;
    }
    for (const s of ['green', 'blue', 'yellow', 'red'] as const) {
      const p = FIT_PATTERNS[s];
      expect(before, s).toContain(`${s}: { kind: '${p.kind}', name: '${p.name}', tile: ${p.tile}, line: ${p.line} }`);
    }
  });
  it('범례 견본도 같은 모양(회색 = 점선 테두리 + 옅은 채움)', () => {
    const sw = fs.readFileSync(path.join(ROOT, 'src/features/map/areas/PatternSwatch.tsx'), 'utf8');
    expect(sw).toContain('dashed');
    expect(sw).toContain('GRAY_AREA.fillOpacity');
    expect(sw).toContain('hasPattern(status)');
  });
});
