/**
 * P29 F 색 배분 파일(src/config/colors.ts): pickInk 결과·대비, 신호등 그림 색 대비 3:1 이상, 생활 인프라 무지개 이웃 색 OKLab 거리 15 이상.
 * OKLab 공식은 이 테스트 안에 둔다(Björn Ottosson, sRGB → 선형 → LMS → 세제곱근 → Lab), 거리는 ×100.
 */
import { describe, expect, it } from 'vitest';
import { buildingAge, contrastRatio, fitStatus, gosiLink, infraRainbow7, infraRainbow9, pickInk, zones } from '../src/config/colors';

function oklab(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const r = lin((n >> 16) & 255);
  const g = lin((n >> 8) & 255);
  const b = lin(n & 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
const deltaE = (a: string, b: string) => {
  const [x, y] = [oklab(a), oklab(b)];
  return 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};

describe('P29 F colors.ts', () => {
  it('pickInk: 흰색과 #0b0b0b 중 대비가 큰 쪽, 대비 값도 돌려준다', () => {
    expect(pickInk('#ffffff')).toMatchObject({ ink: '#0b0b0b' });
    expect(pickInk('#000000')).toMatchObject({ ink: '#ffffff' });
    expect(pickInk('#000000').contrast).toBeCloseTo(21, 0);
    expect(pickInk('#fab219').ink).toBe('#0b0b0b');
    expect(pickInk('#d03b3b').ink).toBe('#ffffff');
    for (const c of [...infraRainbow7, ...infraRainbow9]) {
      const p = pickInk(c);
      expect(p.contrast).toBeCloseTo(contrastRatio(c, p.ink), 6);
      const other = p.ink === '#ffffff' ? '#0b0b0b' : '#ffffff';
      expect(p.contrast).toBeGreaterThanOrEqual(contrastRatio(c, other));
    }
  });

  it('신호등: 그림 색(ink) 대비 3:1 이상, 아이콘·글자가 모두 있다', () => {
    for (const [k, s] of Object.entries(fitStatus)) {
      expect(contrastRatio(s.fill, s.ink), k).toBeGreaterThanOrEqual(3);
      expect(s.icon.length, k).toBeGreaterThan(0);
      expect(s.label.length, k).toBeGreaterThan(0);
    }
    // P46 D116 파랑(blue) 추가 — 5색
    expect(Object.keys(fitStatus)).toEqual(['match', 'blue', 'check', 'outside', 'noData']);
  });

  it('생활 인프라 무지개: 이웃 색 OKLab 거리 15 이상, 그림 색 대비 3:1 이상', () => {
    for (const pal of [infraRainbow7, infraRainbow9]) {
      for (let i = 1; i < pal.length; i++) expect(deltaE(pal[i - 1]!, pal[i]!), `${pal[i - 1]} → ${pal[i]}`).toBeGreaterThanOrEqual(15);
      for (const c of pal) expect(pickInk(c).contrast, c).toBeGreaterThanOrEqual(3);
    }
    expect(infraRainbow7).toHaveLength(7);
    expect(infraRainbow9).toHaveLength(9);
  });

  it('계획서 3-5 값 그대로(건물 나이 두 안·구역·고시 선)', () => {
    expect(buildingAge.brown).toEqual(['#c9975f', '#9a5f2e', '#5e3415']);
    expect(buildingAge.red).toEqual(['#ee8a84', '#c8382f', '#7c1d17']);
    expect(zones.urbanProject.stroke).toBe('#eb6834');
    expect(zones.deemedZone).toMatchObject({ stroke: '#13865f', fill: '#1baf7a', hatch: 45 });
    expect(zones.districtUnit).toMatchObject({ stroke: '#6250d6', fill: null, line: 'dashed' });
    expect(gosiLink).toEqual({ included: 'solid', maybe: 'dashed', reference: 'dotted-thin' });
    // 건물 나이 단계는 서로 구분된다(연한 → 진한)
    for (const pal of [buildingAge.brown, buildingAge.red]) for (let i = 1; i < pal.length; i++) expect(deltaE(pal[i - 1]!, pal[i]!)).toBeGreaterThanOrEqual(15);
  });
});
