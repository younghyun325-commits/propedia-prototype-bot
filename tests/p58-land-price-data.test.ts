/**
 * P58 공시지가 자료: 순수 함수(CSV 읽기·거르기·같은 해 두 줄·단지 → 필지) + 커밋된 자료(SOURCE.json·parcels.json·결과 파일)가 검사를 통과하는지.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { LandPriceFileSchema, LandPriceSourceSchema, type LandPriceSource } from '../src/data/landPrice';
import { buildLandPriceFile, complexPnus, mergeYears, parseYearCsv, splitCsvLine, targetPnus, type ComplexPnuInput } from '../scripts/landPrice/compute';
import { readComplexPnuInput } from '../scripts/landPrice/io';
import { runCheckLandPrice } from '../scripts/check-land-price';
import { LAND_PRICE_VERIFIED } from '../src/config/landPrice';
import { complexCounts } from './helpers/dataCounts';

const ROOT = path.resolve(__dirname, '..');
const HEAD = '"시도명","시군구명","법정동명","토지코드","공시지가(원/㎡)","시군구코드","법정동코드","필지구분코드","필지구분명","본번","부번","기준년도","기준년월"';
const row = (pnu: string, price: string, sgg = '11680', year = '2026', base = '2026-01-01') => `"서울특별시","강남구","대치동","${pnu}","${price}","${sgg}","10600","1","토지","0316","0000","${year}","${base}"`;
const A = '1168010600103160000';
const B = '1168010600103170000';

const input: ComplexPnuInput = {
  apartments: [
    { complex_id: 'apt:1', pnu: A },
    { complex_id: 'apt:none', pnu: null },
  ],
  officetels: [{ officetel_id: 'OF-1', pnu: B }],
  parcels: [{ id: 'apt:1', pnus: [A, B] }],
};

describe('P58 CSV 읽기', () => {
  it('따옴표 안 공백도 지운다(2020년 파일 토지코드 뒤 공백)', () => {
    expect(splitCsvLine(`"1168010100107250080          ","9879000"`)).toEqual(['1168010100107250080', '9879000']);
  });
  it('강남구 · 거를 필지만, 머리 열이 없으면 문제', () => {
    const text = [HEAD, row(A, '24420000'), row(A, '1', '11290'), row('1168010600109990000', '5')].join('\r\n');
    const r = parseYearCsv(text, 2026, new Set([A]));
    expect(r.problems).toEqual([]);
    expect(r.rowsRaw).toBe(3);
    expect(r.kept).toEqual([{ pnu: A, point: { year: 2026, price_per_m2: 24420000, base_date: '2026-01-01' } }]);
    expect(parseYearCsv('"a","b"\n', 2026, new Set()).problems.length).toBeGreaterThan(0);
  });
  it('값이 양의 정수가 아니거나 연도가 다르면 문제(0으로 채우지 않음)', () => {
    const r = parseYearCsv([HEAD, row(A, '0'), row(A, '12', '11680', '2025', '2025-01-01')].join('\n'), 2026, new Set([A]));
    expect(r.kept).toEqual([]);
    expect(r.problems.length).toBe(2);
  });
  it('같은 필지·같은 해 두 줄 → 1월 1일 기준, 없으면 가장 이른 기준일', () => {
    const y = (pnu: string, base: string, price: number) => ({ pnu, point: { year: 2000, price_per_m2: price, base_date: base } });
    const m = mergeYears([{ year: 2000, rowsRaw: 3, problems: [], kept: [y(A, '2000-09-01', 2), y(A, '2000-01-01', 1), y(B, '2000-09-01', 4), y(B, '2000-05-01', 3)] }]);
    expect(m.dropped).toBe(2);
    expect(m.parcels[A]).toEqual([{ year: 2000, price_per_m2: 1, base_date: '2000-01-01' }]);
    expect(m.parcels[B]).toEqual([{ year: 2000, price_per_m2: 3, base_date: '2000-05-01' }]);
  });
});

describe('P58 단지 → 필지', () => {
  it('대표 필지 먼저, 단지 필지 목록은 P50 필지를 더함(새 매칭 없음)', () => {
    const m = complexPnus(input);
    expect(m.get('apt:1')).toEqual({ rep: A, pnus: [A, B] });
    expect(m.get('apt:none')).toEqual({ rep: null, pnus: [] });
    expect([...targetPnus(input)].sort()).toEqual([A, B]);
  });
  it('결과 파일: 대표 필지에 값이 없으면 자료 없음(0이 아님), 필지는 한 번만', () => {
    const src = { title: 't', publisher: 'p', page_url: 'https://x.test/', license: '이용허락범위 제한 없음', fetched_at: '2026-11-27T03:14:09Z', year_from: 2026, year_to: 2026, verified: false } as LandPriceSource;
    const f = buildLandPriceFile(src, { dataset_id: 'OA-1180', fetched_at: '', parcels: { [B]: [{ year: 2026, price_per_m2: 5, base_date: '2026-01-01' }] } }, input);
    expect(f.counts).toEqual({ complexes: 3, with_data: 1, no_rep_pnu: 1, rep_no_data: 1, multi_parcel: 1 });
    expect(Object.keys(f.parcels)).toEqual([B]);
    expect(f.source.fetched_on).toBe('2026-11-27');
    expect(JSON.stringify(f)).not.toContain('"price_per_m2":0');
  });
});

describe('P58 커밋된 자료', () => {
  const src = JSON.parse(fs.readFileSync(path.join(ROOT, 'data-src/land-price/SOURCE.json'), 'utf8'));
  const out = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/gangnam/complex-land-price.json'), 'utf8'));
  it('check:land-price 통과', () => {
    // P63-2d: SOURCE.json checked_on 2026-11-30(영현 일괄 승인) — 그보다 앞선 "오늘"이면 미래 날짜로 실패
    const r = runCheckLandPrice(ROOT, '2026-11-30');
    expect(r.problems).toEqual([]);
  });
  it('SOURCE.json: OA-1180·원문 주소·이용 조건·1990~2026·확인(H-60, P63-2d 일괄 승인), 화면 상수와 같음', () => {
    const s = LandPriceSourceSchema.parse(src);
    expect(s.dataset_id).toBe('OA-1180');
    expect(s.page_url).toBe('https://data.seoul.go.kr/dataList/OA-1180/S/1/datasetView.do');
    expect(s.license).toBe('이용허락범위 제한 없음');
    expect([s.year_from, s.year_to]).toEqual([1990, 2026]);
    expect(s.files.length).toBe(37);
    expect(s.files.every((f) => f.rows_kept > 0)).toBe(true);
    expect(s.verified).toBe(true);
    expect(s.checked_by).toBe('영현');
    expect(LAND_PRICE_VERIFIED).toBe(s.verified);
  });
  it('결과 파일: 형식·gzip 200KB 이하·자료 없는 단지 2곳·필지 여러 개 23곳', () => {
    const f = LandPriceFileSchema.parse(out);
    expect(zlib.gzipSync(fs.readFileSync(path.join(ROOT, 'public/data/gangnam/complex-land-price.json')), { level: 9 }).length).toBeLessThanOrEqual(200 * 1024);
    // 단지 수는 자료에서(P63-1 §8-6), 나머지는 공시지가 수집 결과를 일부러 고정한 회귀 값
    expect(f.counts).toEqual({ complexes: complexCounts().total, with_data: 929, no_rep_pnu: 1, rep_no_data: 1, multi_parcel: 23 });
    expect(f.complexes['kapt:A10023132']!.rep_pnu).toBeNull();
    expect(f.parcels['1168010600103160000']!.at(-1)).toEqual({ year: 2026, price_per_m2: 24420000, base_date: '2026-01-01' });
  });
  it('서울 전체 원본은 커밋하지 않음: 필지는 이 앱 단지 필지만, 원본 폴더는 git 제외', () => {
    const t = targetPnus(readComplexPnuInput(ROOT));
    const parcels = JSON.parse(fs.readFileSync(path.join(ROOT, 'data-src/land-price/parcels.json'), 'utf8')).parcels as Record<string, unknown>;
    expect(Object.keys(parcels).every((p) => t.has(p) && p.startsWith('11680'))).toBe(true);
    expect(fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8')).toMatch(/^data-src\/raw\/$/m);
  });
});
