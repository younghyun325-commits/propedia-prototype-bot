/**
 * P58 `npm run check:land-price` — 공시지가 자료 검사(파일을 고치지 않음, verify 단계, 네트워크 없음).
 * 값이 양의 정수 · 연도 중복 없음·미래 연도 없음 · 단지 id·PNU가 지금 단지 자료에 있음 · SOURCE.json 필수 칸 · 거른 행 수 = SOURCE.json ·
 * 결과 파일 = SOURCE.json·parcels.json으로 다시 만든 글 · 화면 '확인 전' 배지 상수 = SOURCE.json verified. 실패하면 문제 목록 + exit 1.
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { LandPriceParcelsSchema, LandPriceSourceSchema } from '../src/data/landPrice';
import { LAND_PRICE_VERIFIED } from '../src/config/landPrice';
import { checkLandPrice, countPoints } from './landPrice/compute';
import { landPricePaths, readComplexPnuInput, readJsonOrNull, readTextOrNull, todaySeoul } from './landPrice/io';
import { landPriceText } from './build-land-price';

export function runCheckLandPrice(root = process.cwd(), today = todaySeoul()): { ok: boolean; lines: string[]; problems: string[] } {
  const p = landPricePaths(root);
  const source = readJsonOrNull(p.source);
  const parcels = readJsonOrNull(p.parcels);
  if (source === null || parcels === null) return { ok: false, lines: [], problems: ['data-src/land-price/SOURCE.json·parcels.json이 없어요(npm run fetch:land-price)'] };
  const input = readComplexPnuInput(root);
  const publicText = readTextOrNull(p.out);
  const problems = checkLandPrice({
    source,
    parcels,
    publicFile: publicText ? JSON.parse(publicText) : null,
    publicText,
    input,
    today,
    sourceSchema: LandPriceSourceSchema,
    parcelsSchema: LandPriceParcelsSchema,
    rebuild: (s, d) => landPriceText(s, d, input),
    appVerified: LAND_PRICE_VERIFIED,
  });
  const s = source as { year_from?: number; year_to?: number; verified?: boolean };
  const n = countPoints(((parcels as { parcels?: Record<string, unknown[]> }).parcels ?? {}) as Record<string, unknown[]>);
  return { ok: problems.length === 0, lines: [`check:land-price — OA-1180 ${s.year_from}~${s.year_to} · 거른 값 ${n}건 · H-60 ${s.verified ? '확인' : '확인 전'}`], problems };
}

function main(): void {
  const r = runCheckLandPrice();
  for (const l of r.lines) console.log(l);
  if (!r.ok) {
    console.log(`문제 ${r.problems.length}건:\n- ${r.problems.slice(0, 30).join('\n- ')}`);
    process.exit(1);
  }
  console.log('check:land-price 통과');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
