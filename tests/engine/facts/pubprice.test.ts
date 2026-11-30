// A03b K-5 공시가격 사실(순수, 픽스처만) + 호 단위 값이 공개 쪽에 없는지
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildPubPriceFacts, mainBandMedian, pubPriceFactsFromSummary, summarizePubPrice } from '../../../src/engine/facts/pubprice';
import { classifyVworld, rowsOf, totalCountOf } from '../../../scripts/complexes/fetch-pubprice';
import { dedupeUnits } from '../../../scripts/complexes/build-pubprice';

const u = (areaM2: number, price: number) => ({ areaM2, price });
const ROOT = path.resolve(__dirname, '..', '..', '..');

describe('buildPubPriceFacts', () => {
  it('평형대로 묶고 중앙값(만 원 반올림)·호 수', () => {
    const fs1 = buildPubPriceFacts([u(76.79, 2_358_000_000), u(76.79, 2_302_123_456), u(76.79, 2_400_000_000), u(76.79, 2_200_000_000), u(76.79, 2_330_000_000), u(84.43, 2_500_000_000)], 2026);
    expect(fs1.find((x) => x.id === 'pub_price.20')).toMatchObject({ value: 2_330_000_000, n: 5, status: 'ok', as_of: '2026-01-01' });
    expect(fs1.find((x) => x.id === 'pub_price.30')).toMatchObject({ value: null, n: 1, status: 'unknown', reason: 'too_few_units' });
    expect(fs1.find((x) => x.id === 'pub_price.year')).toMatchObject({ value: 2026, status: 'ok' });
  });
  it('n 4 → null, n 5 → 값', () => {
    expect(summarizePubPrice([1, 2, 3, 4].map(() => u(60, 1e9)))['20']).toEqual({ median_won: null, units: 4 });
    expect(summarizePubPrice([1, 2, 3, 4, 5].map(() => u(60, 1e9)))['20']).toEqual({ median_won: 1e9, units: 5 });
  });
  it('이상치 하나가 중앙값을 흔들지 않음, 만 원 반올림', () => {
    const s = summarizePubPrice([u(60, 1_000_004_999), u(60, 1_000_005_000), u(60, 1_000_005_001), u(60, 1_000_005_002), u(60, 99_000_000_000)]);
    expect(s['20']!.median_won).toBe(1_000_010_000);
    expect(summarizePubPrice([u(60, 1_000_004_999), u(60, 1_000_004_999), u(60, 1_000_004_999), u(60, 1_000_004_999), u(60, 1_000_004_999)])['20']!.median_won).toBe(1_000_000_000);
  });
  it('평형대 경계·40평대 이상 코드 40p, 숫자 아닌 행 뺌', () => {
    const s = summarizePubPrice([u(115.5, 1), u(0, 5), u(NaN, 5)]);
    expect(Object.keys(s)).toEqual(['40p']);
  });
  it('자료 없음이면 pub_price.year unknown, 출처·기준연도 필수', () => {
    expect(pubPriceFactsFromSummary(null, null)).toEqual([expect.objectContaining({ id: 'pub_price.year', value: null, status: 'unknown' })]);
    for (const x of buildPubPriceFacts([u(60, 1e9)], 2026)) expect(x.source).toContain('브이월드');
  });
  it('마스터 요약: 호가 가장 많은 평형대 중앙값', () => {
    expect(mainBandMedian({ '20': { median_won: 1e9, units: 10 }, '30': { median_won: 2e9, units: 30 }, '40p': { median_won: null, units: 50 } })).toBe(2e9);
    expect(mainBandMedian(null)).toBeNull();
  });
});

describe('fetch:pubprice 응답 분류(픽스처)', () => {
  const ok = JSON.stringify({ apartHousingPrices: { field: [{ pnu: 'p', stdrYear: '2026', prvuseAr: '84.9', pblntfPc: '1000', dongNm: '1', hoNm: '101' }], totalCount: '2400' } });
  it('정상·빈 응답·권한 오류', () => {
    expect(classifyVworld(200, ok).cls).toBe('ok');
    expect(totalCountOf(JSON.parse(ok))).toBe(2400);
    const empty = '{"response" : {"pageNo" : "1", "resultCode" : "", "totalCount" : "0", "numOfRows" : "1000", "resultMsg" : ""}}';
    expect(classifyVworld(200, empty).cls).toBe('empty');
    expect(rowsOf(JSON.parse(empty))).toEqual([]);
    expect(classifyVworld(200, '{"response":{"status":"ERROR","error":{"code":"INCORRECT_KEY"}}}').cls).toBe('auth');
    expect(classifyVworld(403, '').cls).toBe('auth');
    expect(classifyVworld(200, '<html>').cls).toBe('transient');
    expect(() => rowsOf({})).toThrow();
  });
  it('같은 호 두 번 → 하나(가장 늦게 고친 행)', () => {
    const r = { pnu: 'p', stdrYear: '2026', stdrMt: '01', prvuseAr: '84', pblntfPc: '1', dongNm: '1', hoNm: '101' };
    const d = dedupeUnits([{ ...r, lastUpdtDt: '2026-04-01' }, { ...r, pblntfPc: '2', lastUpdtDt: '2026-04-30' }, { ...r, hoNm: '102' }]);
    expect(d.dropped).toBe(1);
    expect(d.rows.find((x) => x.hoNm === '101')!.pblntfPc).toBe('2');
  });
});

describe('공개 쪽에 호 단위 값·동호 이름 없음', () => {
  it('pubprice.json·사실 파일·마스터에 동·호 칸 없음', () => {
    const files = [path.join(ROOT, 'data-src', 'derived', 'pubprice.json'), path.join(ROOT, 'public', 'data', 'gangnam', 'complex-master.json')];
    const dir = path.join(ROOT, 'public', 'data', 'gangnam', 'complex-facts');
    for (const f of fs.readdirSync(dir).slice(0, 200)) files.push(path.join(dir, f));
    for (const f of files) {
      if (!fs.existsSync(f)) continue;
      const t = fs.readFileSync(f, 'utf8');
      expect(t).not.toMatch(/"(dongNm|hoNm|floorNm|pblntfPc|prvuseAr|lastUpdtDt)"/);
      expect(t).not.toMatch(/"(min|max)_won"/);
    }
  });
  it('pubprice.json 값은 평형대 요약뿐(5호 미만은 null)', () => {
    const f = path.join(ROOT, 'data-src', 'derived', 'pubprice.json');
    if (!fs.existsSync(f)) return;
    const j = JSON.parse(fs.readFileSync(f, 'utf8')) as { complexes: Record<string, Record<string, { median_won: number | null; units: number }>> };
    for (const s of Object.values(j.complexes))
      for (const [k, v] of Object.entries(s)) {
        expect(k).toMatch(/^(10|20|30|40p)$/);
        expect(Object.keys(v).sort()).toEqual(['median_won', 'units']);
        if (v.units < 5) expect(v.median_won).toBeNull();
        if (v.median_won !== null) expect(v.median_won % 10000).toBe(0);
      }
  });
});
