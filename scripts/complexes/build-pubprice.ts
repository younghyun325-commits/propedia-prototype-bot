/**
 * A03b K-4 `npm run build:pubprice` — git 밖 원본(data-src/raw/pubprice/<연도>/, fetch:pubprice) → data-src/derived/pubprice.json(커밋, **평형대 중앙값·호 수만**).
 * 네트워크 없음, 실행 시각 없음. 같은 호가 여러 번 오면(응답 totalCount가 호 수의 두 배 등) PNU·동·호·기준연월로 하나만 남긴다(가장 늦은 lastUpdtDt).
 * 계산은 src/engine/facts/pubprice.ts summarizePubPrice(사실 묶음과 같은 규칙 — 5호 미만 값 없음, 만 원 반올림).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { argValue } from '../lib/fetchKit';
import { ROOT } from '../lib/env';
import type { ComplexMasterFile } from '../../src/data/complexMaster';
import type { PubPriceFile } from '../../src/engine/facts/build';
import { PUBPRICE_SOURCE, summarizePubPrice } from '../../src/engine/facts/pubprice';
import { PUBPRICE_RAW, rowsOf, type PubPriceRow } from './fetch-pubprice';

export const PUBPRICE_OUT = (root: string) => path.join(root, 'data-src', 'derived', 'pubprice.json');

/** 같은 호 중복 정리 — 키 PNU|동|호|기준연월, 가장 늦게 고친 행 */
export function dedupeUnits(rows: readonly PubPriceRow[]): { rows: PubPriceRow[]; dropped: number } {
  const m = new Map<string, PubPriceRow>();
  for (const r of rows) {
    const k = `${r.pnu}|${r.dongNm ?? ''}|${r.hoNm ?? ''}|${r.stdrYear}${r.stdrMt ?? ''}`;
    const prev = m.get(k);
    if (!prev || String(r.lastUpdtDt ?? '') > String(prev.lastUpdtDt ?? '')) m.set(k, r);
  }
  return { rows: [...m.values()], dropped: rows.length - m.size };
}

/** 단지 하나의 원본 행(PNU 쪽 파일 모두) */
export function rawRowsOf(root: string, year: number, urlId: string): PubPriceRow[] | null {
  const d = path.join(PUBPRICE_RAW(root, year), urlId);
  if (!fs.existsSync(d)) return null;
  const out: PubPriceRow[] = [];
  for (const f of fs.readdirSync(d).filter((x) => /^\d{19}-p\d+\.json$/.test(x)).sort()) out.push(...rowsOf(JSON.parse(fs.readFileSync(path.join(d, f), 'utf8'))));
  return out;
}

export function buildPubPrice(root: string, year: number): { file: PubPriceFile; stats: { complexes: number; units: number; dropped: number; withValue: number } } {
  const master = JSON.parse(fs.readFileSync(path.join(root, 'public', 'data', 'gangnam', 'complex-master.json'), 'utf8')) as ComplexMasterFile;
  const complexes: PubPriceFile['complexes'] = {};
  let units = 0;
  let dropped = 0;
  for (const c of master.complexes) {
    if (c.type !== 'apt' || c.retired) continue;
    const raw = rawRowsOf(root, year, c.url_id);
    if (!raw) continue;
    const d = dedupeUnits(raw.filter((r) => String(r.stdrYear) === String(year)));
    units += d.rows.length;
    dropped += d.dropped;
    const s = summarizePubPrice(d.rows.map((r) => ({ areaM2: Number(r.prvuseAr), price: Number(r.pblntfPc) })));
    if (Object.keys(s).length) complexes[c.cx_id] = s;
  }
  const sorted = Object.fromEntries(Object.entries(complexes).sort(([a], [b]) => (a < b ? -1 : 1)));
  return {
    file: { base_year: year, source: `${PUBPRICE_SOURCE} getApartHousingPriceAttr`, as_of: `${year}-01-01`, complexes: sorted },
    stats: { complexes: Object.keys(sorted).length, units, dropped, withValue: Object.values(sorted).filter((s) => Object.values(s).some((v) => v.median_won !== null)).length },
  };
}

function main(): void {
  const year = Number(argValue(process.argv, '--year') ?? 2026);
  if (!fs.existsSync(PUBPRICE_RAW(ROOT, year))) {
    console.log(`build:pubprice: 원본(data-src/raw/pubprice/${year}/)이 없어 아무것도 쓰지 않았어요 — npm run fetch:pubprice`);
    return;
  }
  const { file, stats } = buildPubPrice(ROOT, year);
  fs.writeFileSync(PUBPRICE_OUT(ROOT), `${JSON.stringify({ _note: 'npm run build:pubprice가 만든 파일(손으로 고치지 않음) — 평형대 중앙값·호 수만, 호 단위 값 없음(D289). 원본은 git 밖 data-src/raw/pubprice/', ...file }, null, 1)}\n`);
  console.log(`build:pubprice: ${year}년 · 받은 단지 ${stats.complexes} · 값 있는 단지(5호 이상 평형대 1개 이상) ${stats.withValue} · 호 ${stats.units} · 중복 정리 ${stats.dropped}행`);
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) main();
