/**
 * A03 F-2 `npm run build:commute` — 통근 시간 행렬 뼈대 → public/data/gangnam/commute.json. **경로 API를 부르지 않는다**(호출 코드 없음, H-66).
 *
 * 입력: data-src/commute-hubs.yaml(목적지 20곳) · data-src/derived/commute-hub-coords.json(목적지 좌표) · 단지 마스터 대표점(complex-master.json)
 *     · data-src/raw/commute/*.json(경로 결과를 저장해 둔 파일 — 있으면 읽음, 없으면 모든 칸 unknown).
 * 직선거리로 시간을 짐작하는 대체값은 만들지 않는다(원칙 2). 값이 없는 단지는 파일에 줄을 넣지 않는다(사실 묶음은 그 칸을 unknown으로).
 *
 * 나중에 경로 API를 붙일 자리: `RouteFetcher`(입력 RouteQuery → 분 또는 null)를 받아 `routeMatrix`가 결과 파일 모양(RouteResultFile)을 만든다.
 * 이용 조건(호출 한도·결과 보관 허용)을 확인하기 전(H-66)에는 이 저장소에 실제 fetcher를 두지 않는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import YAML from 'yaml';
import { ROOT } from '../lib/env';
import type { CommuteFile } from '../../src/engine/facts/build';
import type { ComplexMasterFile } from '../../src/data/complexMaster';

export const COMMUTE_FILE = (root: string) => path.join(root, 'public', 'data', 'gangnam', 'commute.json');
export const COMMUTE_RAW_DIR = (root: string) => path.join(root, 'data-src', 'raw', 'commute');

/** 경로 한 건 질문(대표점 → 목적지 역 좌표, 출발 시각) */
export interface RouteQuery {
  cxId: string;
  hubId: string;
  from: { lat: number; lng: number };
  to: { lat: number; lng: number };
  /** 예: 평일 오전 8시 출발(ISO). 정하지 않음 — H-66에서 */
  departAt: string;
}
/** 경로 API 한 건(구현은 H-66 확인 뒤에) */
export type RouteFetcher = (q: RouteQuery) => Promise<number | null>;
/** data-src/raw/commute/<이름>.json 모양 — 경로 결과를 저장해 둔 파일 */
export interface RouteResultFile {
  source: string;
  as_of: string;
  /** 목적지 id → 단지 id → 분 */
  minutes: Record<string, Record<string, number | null>>;
}

/** 단지 × 목적지 질문 목록(좌표 없는 단지·목적지는 뺌) */
export function routeQueries(master: ComplexMasterFile, hubs: { id: string; lat: number | null; lon: number | null }[], departAt: string): RouteQuery[] {
  const out: RouteQuery[] = [];
  for (const r of master.complexes) {
    if (r.retired || !r.center) continue;
    for (const h of hubs) if (h.lat !== null && h.lon !== null) out.push({ cxId: r.cx_id, hubId: h.id, from: { lat: r.center.lat, lng: r.center.lng }, to: { lat: h.lat, lng: h.lon }, departAt });
  }
  return out;
}

/** 붙일 자리: fetcher로 결과 파일 모양을 만든다(이 저장소에서는 부르는 곳 없음 — H-66) */
export async function routeMatrix(queries: readonly RouteQuery[], fetcher: RouteFetcher, source: string, asOf: string): Promise<RouteResultFile> {
  const minutes: RouteResultFile['minutes'] = {};
  for (const q of queries) {
    const m = await fetcher(q);
    (minutes[q.hubId] ??= {})[q.cxId] = m;
  }
  return { source, as_of: asOf, minutes };
}

/** 저장된 결과 파일들 → commute.json(값이 있는 단지만 줄). 결과가 없으면 complexes가 빈 객체 */
export function commuteFileOf(hubs: { id: string; name: string }[], results: readonly RouteResultFile[]): CommuteFile {
  const complexes: CommuteFile['complexes'] = {};
  for (const res of results)
    for (const [hub, byCx] of Object.entries(res.minutes))
      for (const [cx, m] of Object.entries(byCx)) if (typeof m === 'number' && Number.isFinite(m) && m >= 0) (complexes[cx] ??= {})[hub] = Math.round(m);
  const sorted = Object.fromEntries(Object.entries(complexes).sort(([a], [b]) => (a < b ? -1 : 1)));
  const last = results.map((r) => r.as_of).sort().at(-1) ?? null;
  return {
    version: 1,
    method: results.length ? 'route_api_saved' : 'none',
    source: results.length ? [...new Set(results.map((r) => r.source))].join(' · ') : null,
    as_of: last,
    hubs: hubs.map((h) => ({ id: h.id, name: h.name })),
    complexes: sorted,
  };
}

export function buildCommute(root: string): string {
  const hubs = (YAML.parse(fs.readFileSync(path.join(root, 'data-src', 'commute-hubs.yaml'), 'utf8')) as { hubs: { id: string; name: string }[] }).hubs;
  const dir = COMMUTE_RAW_DIR(root);
  const results: RouteResultFile[] = fs.existsSync(dir)
    ? fs
        .readdirSync(dir)
        .filter((f) => f.endsWith('.json'))
        .sort()
        .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as RouteResultFile)
    : [];
  return `${JSON.stringify(commuteFileOf(hubs, results), null, 1)}\n`;
}

function main(): void {
  const text = buildCommute(ROOT);
  const out = COMMUTE_FILE(ROOT);
  if (process.argv.includes('--check')) {
    if (!fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== text) {
      console.error('build:commute --check: commute.json이 입력과 달라요 — npm run build:commute');
      process.exit(1);
    }
    console.log('build:commute --check 통과');
    return;
  }
  fs.writeFileSync(out, text);
  const f = JSON.parse(text) as CommuteFile;
  console.log(`build:commute: 목적지 ${f.hubs.length}곳 · 값 있는 단지 ${Object.keys(f.complexes).length}곳(경로 결과 ${f.method === 'none' ? '없음 — 모든 칸 unknown, H-66' : f.source})`);
}

const isMain = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) main();
