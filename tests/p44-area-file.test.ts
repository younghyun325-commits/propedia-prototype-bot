/**
 * P44 실제 public/data/gangnam/complex-areas.json(작은 화면용 파일): C-3 맞춰 볼 숫자 4가지, 형식, generated_at 없음, gzip -9 ≤ 40KB,
 * 역삼자이 K-apt = 104·156·148·0·408, 은마 평형대 ⊇ 20·30, 공급면적 unavailable(complex-units.json 이유 그대로).
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { ComplexAreasFileSchema } from '../src/data/complexAreas';
import { checkComplexAreas } from '../src/engine/areaInfo';
import { areaBand } from '../src/engine/areaBand';

const raw = fs.readFileSync('public/data/gangnam/complex-areas.json', 'utf8');
const file = ComplexAreasFileSchema.parse(JSON.parse(raw));
const cx = JSON.parse(fs.readFileSync('public/data/gangnam/complexes.json', 'utf8')) as {
  period: { from: string; to: string };
  complexes: { complex_id: string; source: string; households: number | null; trade_count_36m: number; area_bands: string[] }[];
};
const units = JSON.parse(fs.readFileSync('public/data/gangnam/complex-units.json', 'utf8')) as { register: { status: string; reason: string } };

describe('P44 complex-areas.json', () => {
  it('C-3 맞춰 볼 숫자 4가지 모두 맞음', () => {
    expect(checkComplexAreas(file, cx.complexes)).toEqual([]);
    for (const e of Object.values(file.complexes)) for (const a of e.areas) expect(areaBand(a.m2)).toBe(a.band);
  });
  it('generated_at 없음, 기간 = complexes.json period, gzip -9 ≤ 40KB', () => {
    expect(raw).not.toContain('generated_at');
    expect(file.period).toEqual(cx.period);
    expect(zlib.gzipSync(Buffer.from(raw), { level: 9 }).length).toBeLessThanOrEqual(40_000);
  });
  it('역삼자이 K-apt 104·156·148·0·408, 은마 평형대 ⊇ 20·30', () => {
    expect(file.complexes['kapt:A10027474']!.kapt).toEqual({ le60: 104, le85: 156, le135: 148, gt135: 0, households: 408, sum_mismatch: false, check: 'match' });
    const eunma = new Set(file.complexes['kapt:A13583507']!.areas.map((a) => a.band));
    expect(eunma.has('20') && eunma.has('30')).toBe(true);
  });
  it('공급면적은 비움(건축물대장 unavailable, 이유 그대로), 가격·층 칸 없음', () => {
    expect(units.register.status).toBe('unavailable');
    expect(file.supply).toEqual({ status: 'unavailable', reason: units.register.reason });
    expect(raw).not.toMatch(/price|floor|deal_type/);
  });
  it('m2 오름차순·K-apt 단지 227곳 모두 세대 구성', () => {
    for (const e of Object.values(file.complexes)) expect(e.areas.map((a) => a.m2)).toEqual([...e.areas.map((a) => a.m2)].sort((a, b) => a - b));
    expect(file.stats.complexes_with_kapt).toBe(cx.complexes.filter((c) => c.source === 'kapt').length);
  });
});
