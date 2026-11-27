/**
 * P58 `npm run build:land-price` — data-src/land-price/SOURCE.json + parcels.json + 단지 자료(complexes·officetels-complexes·complex-parcels)
 * → public/data/gangnam/complex-land-price.json(predev·prebuild에서 자동). 네트워크 없음, 실행 시각 없음(같은 입력이면 같은 파일).
 * 자료(SOURCE.json·parcels.json)가 아직 없으면(fetch:land-price 전) 아무것도 쓰지 않고 통과한다 — check:land-price가 따로 막는다.
 * 결과가 gzip 200KB를 넘으면 최근 10년만 남긴다(지시 3-2, 결과 counts·source.year_from에 그대로 보임).
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { LandPriceFileSchema, LandPriceParcelsSchema, LandPriceSourceSchema, type LandPriceParcels, type LandPriceSource } from '../src/data/landPrice';
import { buildLandPriceFile, jsonText, type ComplexPnuInput } from './landPrice/compute';
import { landPricePaths, readComplexPnuInput, readJsonOrNull } from './landPrice/io';

export const LAND_PRICE_GZIP_MAX_KB = 200;
export const LAND_PRICE_FALLBACK_YEARS = 10;

/** 결과 글(크기 상한을 넘으면 최근 10년만) */
export function landPriceText(src: LandPriceSource, data: LandPriceParcels, input: ComplexPnuInput): string {
  const full = jsonText(buildLandPriceFile(src, data, input));
  if (zlib.gzipSync(full, { level: 9 }).length <= LAND_PRICE_GZIP_MAX_KB * 1024) return full;
  const from = src.year_to - LAND_PRICE_FALLBACK_YEARS + 1;
  const cut: LandPriceParcels = { ...data, parcels: Object.fromEntries(Object.entries(data.parcels).map(([k, v]) => [k, v.filter((x) => x.year >= from)])) };
  return jsonText(buildLandPriceFile({ ...src, year_from: from }, cut, input));
}

export function buildLandPrice(root = process.cwd()): { ok: boolean; skipped?: string; errors: string[]; bytes?: number; gzip?: number } {
  const p = landPricePaths(root);
  const srcRaw = readJsonOrNull(p.source);
  const parRaw = readJsonOrNull(p.parcels);
  if (srcRaw === null || parRaw === null) return { ok: true, skipped: 'data-src/land-price/ 자료가 아직 없어요(npm run fetch:land-price 전)', errors: [] };
  const s = LandPriceSourceSchema.safeParse(srcRaw);
  const d = LandPriceParcelsSchema.safeParse(parRaw);
  if (!s.success || !d.success) return { ok: false, errors: [...(s.success ? [] : ['SOURCE.json 형식']), ...(d.success ? [] : ['parcels.json 형식'])] };
  const text = landPriceText(s.data, d.data, readComplexPnuInput(root));
  if (!LandPriceFileSchema.safeParse(JSON.parse(text)).success) return { ok: false, errors: ['결과 파일 형식'] };
  if (!fs.existsSync(p.out) || fs.readFileSync(p.out, 'utf8') !== text) fs.writeFileSync(p.out, text);
  return { ok: true, errors: [], bytes: Buffer.byteLength(text), gzip: zlib.gzipSync(text, { level: 9 }).length };
}

function main(): void {
  const r = buildLandPrice();
  if (!r.ok) {
    console.error(`build:land-price 실패 — ${r.errors.join(', ')}`);
    process.exit(1);
  }
  if (r.skipped) return void console.log(`build:land-price: 건너뜀 — ${r.skipped}`);
  console.log(`build:land-price: public/data/gangnam/complex-land-price.json · ${(r.bytes! / 1024).toFixed(1)}KB · gzip ${(r.gzip! / 1024).toFixed(1)}KB`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
