/**
 * P51S D164 파랑 무늬 = 굵은 가로 줄무늬: 정의(선 0°·굵기 ≥ 빨강·간격 ≥ 빨강 사선 간격 × 1.5), 화소(행마다 같은 값 — 가로선만),
 * 다른 네 무늬 정의는 P51R(f68caec) 그대로, 범례 견본(PatternSwatch)도 같은 정의(fitPatterns.ts·patternSwatchUrl)를 쓴다.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { FIT_PATTERNS } from '../src/config/fitPatterns';
import { patternDistance, patternSwatchUrl, patternTile, tileDataUrl } from '../src/features/map/areas/patternImages';

const ROOT = process.cwd();

describe('P51S 파랑 굵은 가로 줄무늬', () => {
  it('이름·모양', () => {
    expect(FIT_PATTERNS.blue).toEqual({ kind: 'stripes', name: '굵은 가로 줄무늬', tile: 10, line: 2.5 });
  });
  it('굵기 ≥ 빨강 사선, 간격 ≥ 빨강 사선 간격 × 1.5', () => {
    const red = FIT_PATTERNS.red;
    expect(FIT_PATTERNS.blue.line).toBeGreaterThanOrEqual(red.line);
    const redGap = red.tile / Math.SQRT2; // 사선의 선 사이 수직 거리
    expect(FIT_PATTERNS.blue.tile).toBeGreaterThanOrEqual(redGap * 1.5);
  });
  it('선 0°: 거리는 y로만 정해지고, 타일 화소는 행마다 같다', () => {
    const p = FIT_PATTERNS.blue;
    for (const y of [0, 1.5, 3, 7]) expect(patternDistance(p, 0, y)).toBe(patternDistance(p, 6.3, y));
    for (const r of [1, 2, 3]) {
      const t = patternTile('blue', r);
      for (let y = 0; y < t.height; y++) {
        const row = new Set<number>();
        for (let x = 0; x < t.width; x++) row.add(t.data[(y * t.width + x) * 4 + 3]!);
        expect(row.size, `배율 ${r} 행 ${y}`).toBe(1);
      }
      // 불투명한 줄이 있고 투명한 줄이 있다(줄무늬)
      const alphas = Array.from({ length: t.height }, (_, y) => t.data[y * t.width * 4 + 3]!);
      expect(alphas.some((a) => a === 255)).toBe(true);
      expect(alphas.some((a) => a === 0)).toBe(true);
    }
  });
  // P52 D173: 회색은 점 무늬 → 옅은 채움 + 점선 테두리(tests/p52-gray-dashed). 나머지 셋은 P51R 그대로
  it('다른 세 무늬(초록·노랑·빨강) 정의는 P51R 그대로', () => {
    const before = execFileSync('git', ['show', 'f68caec:src/config/fitPatterns.ts'], { cwd: ROOT, encoding: 'utf8' });
    for (const s of ['green', 'yellow', 'red'] as const) {
      const p = FIT_PATTERNS[s];
      expect(before, s).toContain(`${s}: { kind: '${p.kind}', name: '${p.name}', tile: ${p.tile}, line: ${p.line} }`);
    }
  });
  it('범례 견본은 같은 정의의 타일 그림(PatternSwatch → patternSwatchUrl)', () => {
    expect(patternSwatchUrl('blue')).toBe(tileDataUrl(patternTile('blue', 1)));
    const sw = fs.readFileSync(path.join(ROOT, 'src/features/map/areas/PatternSwatch.tsx'), 'utf8');
    expect(sw).toContain('patternSwatchUrl(status)');
    expect(sw).toContain('FIT_PATTERNS[status]');
  });
});
