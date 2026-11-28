/**
 * P63-1 결정 H: H-60 '확인 전' 배지는 SOURCE.json `verified` 한 곳에서 풀린다(src/config/landPrice.ts가 빌드 때 읽음 — D215 "두 곳"을 바꿈).
 * check:land-price는 verified: true면 checked_on(오늘 이후 불가)·checked_by "영현"을 요구한다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { LAND_PRICE_VERIFIED } from '../src/config/landPrice';
import { LandPriceParcelsSchema, LandPriceSourceSchema } from '../src/data/landPrice';
import { checkLandPrice } from '../scripts/landPrice/compute';
import { readComplexPnuInput } from '../scripts/landPrice/io';

const ROOT = path.resolve(__dirname, '..');
const source = JSON.parse(fs.readFileSync(path.join(ROOT, 'data-src/land-price/SOURCE.json'), 'utf8')) as Record<string, unknown>;
const parcels = JSON.parse(fs.readFileSync(path.join(ROOT, 'data-src/land-price/parcels.json'), 'utf8'));
const input = readComplexPnuInput(ROOT);

const problemsFor = (src: Record<string, unknown>, today = '2026-11-28') =>
  checkLandPrice({
    source: src,
    parcels,
    publicFile: null,
    publicText: 'x',
    input,
    today,
    sourceSchema: LandPriceSourceSchema,
    parcelsSchema: LandPriceParcelsSchema,
    rebuild: () => 'x',
    appVerified: src.verified === true,
  }).filter((p) => p.startsWith('SOURCE.json:'));

describe('H-60 한 곳', () => {
  it('화면 상수 = SOURCE.json verified(코드에 따로 적지 않음)', () => {
    expect(LAND_PRICE_VERIFIED).toBe(source.verified === true);
    const code = fs.readFileSync(path.join(ROOT, 'src/config/landPrice.ts'), 'utf8');
    expect(code).toContain("from '../../data-src/land-price/SOURCE.json'");
    expect(code).not.toMatch(/LAND_PRICE_VERIFIED\s*=\s*(true|false)\s*;/);
  });
  it('verified true면 확인한 날·사람 검사', () => {
    expect(problemsFor({ ...source, verified: true, checked_on: null, checked_by: null }).join(' ')).toMatch(/checked_on/);
    expect(problemsFor({ ...source, verified: true, checked_on: '2026-12-01', checked_by: '영현' }).join(' ')).toMatch(/오늘\(2026-11-28\)보다 뒤/);
    expect(problemsFor({ ...source, verified: true, checked_on: '2026-11-28', checked_by: 'younghyun' }).join(' ')).toMatch(/영현/);
    expect(problemsFor({ ...source, verified: true, checked_on: '2026-11-28', checked_by: '영현' })).toEqual([]);
    expect(problemsFor({ ...source, verified: false, checked_on: null, checked_by: null })).toEqual([]);
  });
});
