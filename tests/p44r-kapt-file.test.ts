/**
 * P44R D104 실제 complex-areas.json: K-apt 단지마다 check, stats.kapt_check 합 = K-apt 단지 수, 기대값 표(205·3·7·12)와 대표 단지,
 * 원자료 네 칸 값은 P44 파일과 같음(합계 고정), gzip ≤ 40KB.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { ComplexAreasFileSchema } from '../src/data/complexAreas';
import { kaptCheck } from '../src/engine/areaInfo';

const raw = fs.readFileSync('public/data/gangnam/complex-areas.json', 'utf8');
const file = ComplexAreasFileSchema.parse(JSON.parse(raw));
const kaptEntries = Object.entries(file.complexes).filter(([, e]) => !!e.kapt);

describe('P44R complex-areas.json K-apt 맞춰 보기', () => {
  it('K-apt 단지마다 check, mismatch에만 reason, 다시 계산해도 같음', () => {
    for (const [, e] of kaptEntries) {
      const r = kaptCheck(e.kapt!, e.areas);
      expect(e.kapt!.check).toBe(r.check);
      expect(e.kapt!.reason).toBe(r.reason);
    }
  });
  it('stats.kapt_check 합 = K-apt 단지 수, 네 상태 수 = 205·3·7·12', () => {
    const s = file.stats.kapt_check;
    expect(s.match + s.mismatch + s.unchecked + s.empty).toBe(kaptEntries.length);
    expect(s).toEqual({ match: 205, mismatch: 3, unchecked: 7, empty: 12 });
    expect(s.empty).toBe(file.stats.kapt_all_zero);
  });
  it('대표 단지: 은마·압구정 현대(10,13,14차)·역삼동월드메르디앙 = mismatch, 역삼자이 = match, 래미안 레벤투스 = unchecked', () => {
    const c = (id: string) => file.complexes[id]!.kapt!;
    expect(c('kapt:A13583507')).toMatchObject({ check: 'mismatch', reason: 'largest_bucket_untraded' });
    expect(c('kapt:A13511101')).toMatchObject({ check: 'mismatch', reason: 'largest_bucket_untraded' });
    expect(c('kapt:A10019883')).toMatchObject({ check: 'mismatch', reason: 'zero_bucket' });
    expect(c('kapt:A10027474').check).toBe('match');
    expect(c('kapt:A10019854').check).toBe('unchecked');
  });
  it('원자료 네 칸 값은 P44 파일과 같음(숫자 안 바뀜)', () => {
    const t = { le60: 0, le85: 0, le135: 0, gt135: 0, households: 0 };
    for (const [, e] of kaptEntries) for (const key of Object.keys(t) as (keyof typeof t)[]) t[key] += e.kapt![key];
    // P44 파일(sha256 e2c0ce6f…8825)에서 잰 합계
    expect({ ...t, n: kaptEntries.length }).toEqual({ le60: 41733, le85: 35254, le135: 31170, gt135: 13580, households: 121737, n: 227 });
    expect(file.complexes['kapt:A13583507']!.kapt).toMatchObject({ le60: 0, le85: 24, le135: 4400, gt135: 0, households: 4424 });
  });
  it('gzip -9 ≤ 40KB', () => {
    expect(zlib.gzipSync(Buffer.from(raw), { level: 9 }).length).toBeLessThanOrEqual(40_000);
  });
});
