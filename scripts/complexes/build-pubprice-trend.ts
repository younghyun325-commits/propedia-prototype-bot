/**
 * DS14-B B1(D630) `npm run build:pubprice-trend` — git 밖 원본(data-src/raw/pubprice/<연도>/, fetch:pubprice --year)
 * → public/data/gangnam/complex-pubprice-trend.json(커밋, 사이드바 '공시가격' 탭을 처음 열 때만 받음).
 *  - 단지 → 평형 칩(실거래가 탭과 같은 /pro 경계 TRADE_BANDS) → 최근 10년 연도별 **중위값**(원, 만 원 반올림)만.
 *  - 그 해 그 칩의 호가 5개 미만이면 null(PUBPRICE_MIN_UNITS — 소수 호 값이 드러나지 않게), 자료가 없는 해도 null.
 *  - 동·호 이름, 호 단위 값, 최솟값·최댓값, ㎡당·평당 값은 넣지 않는다(H-67 기본값 D630). 같은 호 중복은 build:pubprice와 같은 규칙으로 정리.
 * 네트워크 없음, 실행 시각 없음(같은 원본이면 같은 파일).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../lib/env';
import type { ComplexMasterFile } from '../../src/data/complexMaster';
import { PUBPRICE_MIN_UNITS, PUBPRICE_SOURCE, roundMan } from '../../src/engine/facts/pubprice';
import { bandOfM2, TRADE_BANDS, type TradeBand } from '../../src/app/v2/list/tradeModel';
import type { PubTrendFile } from '../../src/app/v2/list/pubModel';
import { dedupeUnits, rawRowsOf } from './build-pubprice';
import { PUBPRICE_RAW } from './fetch-pubprice';

export const PUBTREND_OUT = (root: string) => path.join(root, 'public', 'data', 'gangnam', 'complex-pubprice-trend.json');
export const PUBTREND_YEARS = 10;

const median = (xs: readonly number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/** 한 해 한 단지의 행 → 칩별 중위값(5호 미만 null) */
export function bandMedians(units: ReadonlyArray<{ areaM2: number; price: number }>): Partial<Record<TradeBand, number | null>> {
  const by = new Map<TradeBand, number[]>();
  for (const u of units) {
    if (!Number.isFinite(u.areaM2) || u.areaM2 <= 0 || !Number.isFinite(u.price) || u.price <= 0) continue;
    const k = bandOfM2(u.areaM2);
    by.set(k, [...(by.get(k) ?? []), u.price]);
  }
  return Object.fromEntries([...by].map(([k, v]) => [k, v.length >= PUBPRICE_MIN_UNITS ? roundMan(median(v)) : null]));
}

export function buildPubTrend(root: string, lastYear: number): { file: PubTrendFile; stats: { complexes: number; withValue: number; years: number[] } } {
  const master = JSON.parse(fs.readFileSync(path.join(root, 'public', 'data', 'gangnam', 'complex-master.json'), 'utf8')) as ComplexMasterFile;
  const years = Array.from({ length: PUBTREND_YEARS }, (_, i) => lastYear - PUBTREND_YEARS + 1 + i);
  const fetched = years.filter((y) => fs.existsSync(PUBPRICE_RAW(root, y)));
  const complexes: PubTrendFile['complexes'] = {};
  for (const c of master.complexes) {
    if (c.type !== 'apt' || c.retired) continue;
    const per: Partial<Record<TradeBand, (number | null)[]>> = {};
    years.forEach((y, i) => {
      // 지은 해보다 앞선 해 = 같은 필지의 옛 건물 값(PNU로 받기 때문) — 이 단지 값이 아니라 뺀다(P49 "같은 자리 옛 단지 기록"과 같은 이유, D630)
      if (c.approved_year && y < c.approved_year) return;
      const raw = rawRowsOf(root, y, c.url_id);
      if (!raw) return;
      const rows = dedupeUnits(raw.filter((r) => String(r.stdrYear) === String(y))).rows;
      const m = bandMedians(rows.map((r) => ({ areaM2: Number(r.prvuseAr), price: Number(r.pblntfPc) })));
      for (const [k, v] of Object.entries(m) as [TradeBand, number | null][]) (per[k] ??= Array(years.length).fill(null))[i] = v;
    });
    const kept = TRADE_BANDS.map((b) => b.key).filter((k) => per[k]?.some((v) => v !== null));
    if (kept.length) complexes[c.cx_id] = Object.fromEntries(kept.map((k) => [k, per[k]!]));
  }
  const sorted = Object.fromEntries(Object.entries(complexes).sort(([a], [b]) => (a < b ? -1 : 1)));
  return {
    file: { version: 1, unit: '원', source: `${PUBPRICE_SOURCE} getApartHousingPriceAttr`, basis: 'median_by_band_min5', years, fetched_years: fetched, complexes: sorted },
    stats: { complexes: Object.keys(sorted).length, withValue: Object.keys(sorted).length, years: fetched },
  };
}

function main(): void {
  const last = 2026;
  if (!fs.existsSync(PUBPRICE_RAW(ROOT, last))) {
    console.log(`build:pubprice-trend: 원본(data-src/raw/pubprice/${last}/)이 없어 아무것도 쓰지 않았어요 — npm run fetch:pubprice -- --year <연도>`);
    return;
  }
  const { file, stats } = buildPubTrend(ROOT, last);
  fs.writeFileSync(PUBTREND_OUT(ROOT), `${JSON.stringify({ _note: 'npm run build:pubprice-trend가 만든 파일(손으로 고치지 않음) — 평형 칩별 연도 중위값만, 호 단위·㎡당 값 없음(D630). 원본은 git 밖 data-src/raw/pubprice/', ...file })}\n`);
  console.log(`build:pubprice-trend: 연도 ${file.years[0]}~${file.years[file.years.length - 1]} · 받은 해 ${stats.years.join(',')} · 값 있는 단지 ${stats.withValue}`);
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) main();
