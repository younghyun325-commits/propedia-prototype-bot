/**
 * P46 D116 파랑 색: 흰 바탕 대비 3:1 이상, 신호등 4색·사업 구역(#5d34a9)·지구단위계획구역(#6250d6)·브랜드 하늘색(#4ab2e6)과 ΔE2000 15 이상,
 * 적색약·녹색약 모의(Machado 2009)에서 초록과 ΔE 10 이상(report:colors와 같은 검사기). 색 값은 colors.ts에만, 아이콘 ₩.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { fitStatus, zones } from '../src/config/colors';
import { contrastRatio, deltaE2000, deltaECvd } from '../src/lib/colorCheck';
import { fitStyle } from '../src/lib/fitView';

const BLUE = fitStatus.blue.fill;
const OTHERS: Record<string, string> = {
  green: fitStatus.match.fill,
  yellow: fitStatus.check.fill,
  red: fitStatus.outside.fill,
  gray: fitStatus.noData.fill,
  project: '#5d34a9',
  districtUnit: zones.districtUnit.stroke,
  brandSky: '#4ab2e6',
};

describe('P46 파랑 색 조건(D116)', () => {
  it('흰 바탕·흰 아이콘 대비 3:1 이상', () => {
    expect(contrastRatio(BLUE, '#ffffff')).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(BLUE, fitStatus.blue.ink)).toBeGreaterThanOrEqual(3);
  });
  it('다른 색과 ΔE2000 15 이상', () => {
    for (const [k, c] of Object.entries(OTHERS)) expect(deltaE2000(BLUE, c), k).toBeGreaterThanOrEqual(15);
  });
  it('적록색약 모의에서 초록과 ΔE 10 이상', () => {
    expect(deltaECvd(BLUE, fitStatus.match.fill)).toBeGreaterThanOrEqual(10);
  });
  it('ΔE2000 검사기: 같은 색 0, Sharma(2005) 표 한 쌍 근사', () => {
    expect(deltaE2000('#123456', '#123456')).toBe(0);
    expect(deltaE2000('#000000', '#ffffff')).toBeGreaterThan(99);
  });
  it('아이콘 ₩·말은 fitView 한 곳, 색 값은 colors.ts에만', () => {
    expect(fitStyle('blue')).toMatchObject({ fill: BLUE, icon: '₩', label: '대출을 더하면 맞아요' });
    const files = ['src/lib/fitView.ts', 'src/components/fit/FitWhy.tsx', 'src/features/map/panel/FitLegend.tsx', 'src/features/map/map/fitPins.ts', 'src/features/map/three/layers.ts'];
    for (const f of files) expect(fs.readFileSync(path.join(process.cwd(), f), 'utf8').toLowerCase(), f).not.toContain(BLUE.toLowerCase());
  });
});
