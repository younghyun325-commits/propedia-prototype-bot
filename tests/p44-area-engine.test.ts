/**
 * P44 평형 정보 계산(src/engine/areaInfo.ts, 순수): 같은 ㎡ 합치기(둘째 자리 반올림, D99), 평형대 = areaBand(), 해제 제외, 기간 밖 제외,
 * 마지막 달, m2 오름차순, 거래도 K-apt도 없는 단지 제외, K-apt 네 칸·합 불일치·네 칸 모두 0, C-3 검사·요약 문구·'내 평형대'.
 * 표본 6단지 고정 자료(실제 파일을 읽지 않음).
 */
import { describe, expect, it } from 'vitest';
import { areaStatsTable, buildComplexAreas, checkComplexAreas, kaptAreasOf, roundArea } from '../src/engine/areaInfo';
import { areaBand } from '../src/engine/areaBand';
import { areaRowLast, areaSummary, myAreaBands } from '../src/lib/areaInfoCopy';
import { ComplexAreasFileSchema } from '../src/data/complexAreas';
import { P44_SAMPLE as SAMPLE } from './helpers/p44Sample';

describe('P44 엔진: 평형 자료 만들기', () => {
  const f = buildComplexAreas(SAMPLE);

  it('형식(zod) 통과, generated_at 없음', () => {
    expect(ComplexAreasFileSchema.safeParse(f).success).toBe(true);
    expect(JSON.stringify(f)).not.toContain('generated_at');
  });

  it('둘째 자리 반올림 값이 같은 것끼리 합침(84.993 = 84.99), 평형대 = areaBand(m2), m2 오름차순', () => {
    expect(roundArea(84.993)).toBe(84.99);
    expect(roundArea(59.9818)).toBe(59.98);
    const a = f.complexes['kapt:A']!.areas;
    expect(a.map((r) => r.m2)).toEqual([59.98, 84.99, 114.6]);
    for (const r of a) expect(r.band).toBe(areaBand(r.m2));
    expect(a[1]).toEqual({ m2: 84.99, band: '30', sale: 2, rent: 1, last_sale: '2026-09', last_rent: '2026-10' });
    expect(a[2]).toEqual({ m2: 114.6, band: '30', sale: 0, rent: 1, last_sale: null, last_rent: '2025-04' });
  });

  it('해제·기간 밖·complexes.json 밖 거래는 뺀다(해제는 건수만)', () => {
    expect(f.stats.cancelled_excluded).toEqual({ sale: 694, rent: 0 });
    expect(f.complexes['other']).toBeUndefined();
    expect(f.complexes['kapt:A']!.areas.reduce((s, r) => s + r.sale, 0)).toBe(3);
  });

  it('경계값은 위 구간(49.5 → 20평대, 49.49 → 10평대), 82.5 → 30평대', () => {
    expect(f.complexes['aptseq:C']!.areas.map((r) => [r.m2, r.band])).toEqual([
      [49.49, '10'],
      [49.5, '20'],
    ]);
    expect(f.complexes['kapt:B']!.areas[0]!.band).toBe('30');
  });

  it('K-apt 네 칸 그대로, 합 불일치 표시, 네 칸 모두 0, 칸이 비면 세대 구성 없음', () => {
    // P44R: check 칸이 더해짐(값은 그대로)
    expect(f.complexes['kapt:A']!.kapt).toEqual({ le60: 104, le85: 156, le135: 148, gt135: 0, households: 408, sum_mismatch: false, check: 'match' });
    expect(f.complexes['kapt:B']!.kapt!.sum_mismatch).toBe(true);
    expect(f.complexes['kapt:D']).toEqual({ areas: [], kapt: { le60: 0, le85: 0, le135: 0, gt135: 0, households: 0, sum_mismatch: false, check: 'empty' } });
    expect(f.complexes['kapt:E']).toBeUndefined(); // 거래 없음 + 세대 구성 없음 → 파일에 없음
    expect(kaptAreasOf(undefined)).toBeNull();
    expect(f.stats).toMatchObject({ complexes_with_areas: 3, complexes_with_kapt: 3, kapt_sum_mismatch: 1, kapt_all_zero: 1, rows: 6 });
  });

  it('거래도 K-apt도 없는 단지는 넣지 않음, 단지 키는 id 순', () => {
    expect(f.complexes['aptseq:F']).toBeUndefined();
    expect(Object.keys(f.complexes)).toEqual(['aptseq:C', 'kapt:A', 'kapt:B', 'kapt:D']);
  });

  it('C-3 검사: 맞으면 문제 0, 다르면 문장', () => {
    const cx = [
      { complex_id: 'kapt:A', source: 'kapt', households: 408, trade_count_36m: 3, area_bands: ['20', '30'] },
      { complex_id: 'aptseq:C', source: 'rtms_only', households: null, trade_count_36m: 1, area_bands: ['20'] },
      { complex_id: 'kapt:B', source: 'kapt', households: 31, trade_count_36m: 0, area_bands: [] },
      { complex_id: 'kapt:D', source: 'kapt', households: 0, trade_count_36m: 0, area_bands: [] },
    ];
    expect(checkComplexAreas(f, cx)).toEqual([]);
    const bad = checkComplexAreas(f, [{ ...cx[0]!, trade_count_36m: 4, households: 400, area_bands: ['40+'] }, ...cx.slice(1)]);
    expect(bad.some((s) => s.startsWith('1 '))).toBe(true);
    expect(bad.some((s) => s.startsWith('2 '))).toBe(true);
    expect(bad.some((s) => s.startsWith('3 '))).toBe(true);
    expect(areaStatsTable(f, cx)).toMatchObject({ complexes: 4, withAreas: 3, withKapt: 3, both: 2, neither: 0, rowsMax: 3 });
  });
});

describe('P44 문구: 접힌 요약·마지막 달·내 평형대', () => {
  it('요약 3가지: 평형대 있음(셋 이상은 범위) / K-apt만 / 둘 다 없음', () => {
    expect(areaSummary({ bands: ['30', '20'], kapt: true })).toBe('매매된 평형대 20평대·30평대');
    expect(areaSummary({ bands: ['40+', '20', '30'], kapt: false })).toBe('매매된 평형대 20평대~40평대+');
    expect(areaSummary({ bands: [], kapt: true })).toBe('최근 3년 매매 없음');
    expect(areaSummary({ bands: [], kapt: false })).toBeUndefined();
    expect(areaSummary(null)).toBeUndefined();
  });
  it('마지막 달 = 매매·전월세 중 늦은 달(YYYY.MM)', () => {
    expect(areaRowLast({ m2: 1, band: '10', sale: 1, rent: 1, last_sale: '2026-09', last_rent: '2026-10' })).toBe('마지막 2026.10');
    expect(areaRowLast({ m2: 1, band: '10', sale: 1, rent: 0, last_sale: '2025-01', last_rent: null })).toBe('마지막 2025.01');
  });
  it('내 평형대: 사람·AI가 채운 값 + 아파트일 때만', () => {
    const f = (value: unknown, source: string, na?: boolean) => ({ value, source, na });
    expect(myAreaBands(f(['30'], 'user'), ['apartment'])).toEqual(['30']);
    expect(myAreaBands(f(['40+', '20'], 'llm'), ['apartment', 'officetel'])).toEqual(['20', '40+']);
    expect(myAreaBands(f('30', 'default'), ['apartment'])).toEqual([]);
    expect(myAreaBands(f(['30'], 'derived'), ['apartment'])).toEqual([]);
    expect(myAreaBands(f(null, 'derived', true), ['officetel'])).toEqual([]);
    expect(myAreaBands(f(['30'], 'user'), ['officetel'])).toEqual([]);
    expect(myAreaBands(undefined, ['apartment'])).toEqual([]);
  });
});
