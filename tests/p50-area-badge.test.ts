/**
 * P50 D144 기호 배지: 신호등 5 × 관심 유무 = 10가지(기호는 핀과 같은 fitStyle icon), 줌 17 이상 이름(MapView 라벨 배치), 읽기 이름 = 핀 꼴.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { FIT_STATUSES } from '../src/engine/fit';
import { fitStyle } from '../src/lib/fitView';
import { AREA_BADGE_VARIANTS, areaBadgeLabel } from '../src/features/map/areas/model';
import { FIT_AREA } from '../src/config/mapStyles';

describe('P50 기호 배지', () => {
  it('10가지(5색 × ★), 기호 = 핀 기호', () => {
    expect(AREA_BADGE_VARIANTS).toHaveLength(10);
    for (const s of FIT_STATUSES) {
      expect(AREA_BADGE_VARIANTS.find((v) => v.status === s && !v.fav)!.icon).toBe(fitStyle(s).icon);
      expect(AREA_BADGE_VARIANTS.find((v) => v.status === s && v.fav)!.icon).toBe(`${fitStyle(s).icon}★`);
    }
    expect(new Set(FIT_STATUSES.map((s) => fitStyle(s).icon))).toEqual(new Set(['✓', '₩', '!', '✕', '?']));
  });
  it('읽기 이름 "○○아파트, 조건 밖이에요"(관심 단지면 덧붙임)', () => {
    expect(areaBadgeLabel('은마', 'red', false)).toBe(`은마, ${fitStyle('red').label}`);
    expect(areaBadgeLabel('은마', 'red', false)).toBe('은마, 조건 밖이에요');
    expect(areaBadgeLabel('은마', 'green', true)).toBe('은마, 내 돈으로 맞아요, 관심 단지');
  });
  it('지름 16px, 이름은 줌 17 이상(라벨 배치 규칙 안), 배지는 겹쳐도 숨기지 않음(장애물)', () => {
    expect(FIT_AREA.badgeSize).toBe(16);
    expect(FIT_AREA.nameZoom).toBe(17);
    const mv = fs.readFileSync(path.resolve(__dirname, '../src/features/map/map/MapView.tsx'), 'utf8');
    expect(mv).toContain('zoom >= FIT_AREA.nameZoom');
    expect(mv).toContain("data-testid=\"area-badge\"");
    expect(mv).toContain('aria-label={areaBadgeLabel(p.name, p.status, fav)}');
    const css = fs.readFileSync(path.resolve(__dirname, '../src/features/map/map.css'), 'utf8');
    expect(css).toMatch(/\.map-area-badge \{[^}]*width: calc\(16px \* var\(--font-scale, 1\)\)/);
  });
});
