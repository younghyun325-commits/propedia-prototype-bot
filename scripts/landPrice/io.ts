/**
 * P58 공시지가 경로·읽기(fetch·build·check·gaps 공용). 네트워크 없음.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { ComplexPnuInput } from './compute';

export function landPricePaths(root = process.cwd()) {
  return {
    /** 서울 전체 원본 zip(git 제외 — .gitignore data-src/raw/) */
    raw: path.join(root, 'data-src', 'raw', 'land-price'),
    source: path.join(root, 'data-src', 'land-price', 'SOURCE.json'),
    parcels: path.join(root, 'data-src', 'land-price', 'parcels.json'),
    out: path.join(root, 'public', 'data', 'gangnam', 'complex-land-price.json'),
    todo: path.join(root, 'docs', 'review', 'LAND_PRICE_TODO.md'),
    complexes: path.join(root, 'public', 'data', 'gangnam', 'complexes.json'),
    officetels: path.join(root, 'public', 'data', 'gangnam', 'officetels-complexes.json'),
    complexParcels: path.join(root, 'public', 'data', 'gangnam', 'complex-parcels.json'),
  };
}

const readJson = (f: string): unknown => JSON.parse(fs.readFileSync(f, 'utf8'));
export const readJsonOrNull = (f: string): unknown => (fs.existsSync(f) ? readJson(f) : null);
export const readTextOrNull = (f: string): string | null => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null);

/** 단지 자료에서 단지 id·PNU만 읽는다(새 주소 매칭 없음) */
export function readComplexPnuInput(root = process.cwd()): ComplexPnuInput {
  const p = landPricePaths(root);
  const apt = readJson(p.complexes) as { complexes: { complex_id: string; pnu: string | null }[] };
  const oft = readJson(p.officetels) as { complexes: { officetel_id: string; pnu: string | null }[] };
  const par = readJson(p.complexParcels) as { features: { properties: { id: string; pnus?: string[] } }[] };
  return {
    apartments: apt.complexes.map((c) => ({ complex_id: c.complex_id, pnu: c.pnu })),
    officetels: oft.complexes.map((c) => ({ officetel_id: c.officetel_id, pnu: c.pnu })),
    parcels: par.features.map((f) => ({ id: f.properties.id, pnus: f.properties.pnus ?? [] })),
  };
}

/** 서울 날짜(YYYY-MM-DD) */
export function todaySeoul(now = new Date()): string {
  return new Date(now.getTime() + 9 * 3600_000).toISOString().slice(0, 10);
}
