/**
 * P50 C-2 `npm run build:parcels` — fetch:parcels 캐시(data-src/raw/parcels/) → public/data/gangnam/complex-parcels.json. 네트워크 없음.
 * 단지마다 필지 다각형을 합치지 않고 모은다. D148 검사(scripts/areas/compute.ts checkParcels)를 하고, check ≠ ok 단지도 파일에 남긴다
 * (그리기는 건물 윤곽 — src/lib/areaSource.ts). 사람이 정한 제외 목록 data-src/manual/parcel-exclude.yaml은 check를 바꾸지 않고 excluded 목록으로 싣는다.
 * 실행 시각 없음(같은 캐시면 같은 sha256). 손으로 돌린다(predev·prebuild 밖). `-- --report`면 검사 분포·비율 표를 함께 출력.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { parse as parseYaml } from 'yaml';
import { readTargets } from './register/targets';
import { parcelTargets } from './parcels/targets';
import type { CachedParcel } from './parcels/fetchCore';
import { AREA_GEOM, checkParcels, polysOfGeom, prepPolys, sharedPnusOf, type ParcelCheck, type ParcelFeature } from './areas/compute';
import { loadFootprintInputs } from './build-footprints';
import type { Poly } from './future/geo';

const ROOT = process.cwd();
const CACHE = path.join(ROOT, 'data-src', 'raw', 'parcels');
const EXCLUDE = path.join(ROOT, 'data-src', 'manual', 'parcel-exclude.yaml');
const OUT = path.join(ROOT, 'public', 'data', 'gangnam', 'complex-parcels.json');
export const PARCELS_GZIP_MAX = 600 * 1024;
/** 받은 날(캐시 파일 수정일 중 가장 늦은 날, 서울 날짜) — 실행 시각이 아니라 자료 기준일 */
const seoulDate = (ms: number) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date(ms));

export interface ExcludeRow {
  id: string;
  reason: string;
}
export function readExclude(file = EXCLUDE): ExcludeRow[] {
  if (!fs.existsSync(file)) return [];
  const y = parseYaml(fs.readFileSync(file, 'utf8')) as { exclude?: ExcludeRow[] | null } | null;
  return (y?.exclude ?? []).filter((r) => r && typeof r.id === 'string').map((r) => ({ id: r.id, reason: String(r.reason ?? '') }));
}

function main() {
  if (!fs.existsSync(CACHE)) {
    console.log('[parcels] 캐시가 없어요(npm run fetch:parcels 먼저) — 쓰지 않음');
    process.exitCode = 2;
    return;
  }
  const targets = parcelTargets(readTargets());
  const cache = new Map<string, CachedParcel>();
  let latest = 0;
  for (const f of fs.readdirSync(CACHE).filter((x) => x.endsWith('.json')).sort()) {
    const full = path.join(CACHE, f);
    cache.set(f.replace(/\.json$/, ''), JSON.parse(fs.readFileSync(full, 'utf8')) as CachedParcel);
    latest = Math.max(latest, fs.statSync(full).mtimeMs);
  }
  const fp = loadFootprintInputs(ROOT);
  const bldBy = new Map<string, Poly[][]>();
  for (const b of fp.buildings) if (!b.stale) bldBy.set(b.complexId, [...(bldBy.get(b.complexId) ?? []), polysOfGeom(b.geometry)]);
  const shared = sharedPnusOf(targets);
  const features: ParcelFeature[] = [];
  const counts: Record<ParcelCheck, number> = { ok: 0, outside_buildings: 0, too_large: 0, shared: 0 };
  const report: string[] = [];
  let noParcel = 0;
  for (const t of [...targets].sort((a, b) => a.complexId.localeCompare(b.complexId))) {
    const parcels = t.pnus.flatMap((p) => {
      const c = cache.get(p);
      return c && c.status === 'ok' ? [{ pnu: p, polys: c.features.flatMap((f) => polysOfGeom(f.geometry)) }] : [];
    });
    if (!parcels.length) {
      noParcel++;
      continue;
    }
    const r = checkParcels({ complexId: t.complexId, pnus: t.pnus, parcels, buildings: bldBy.get(t.complexId) ?? [] }, shared);
    counts[r.check]++;
    report.push(`| ${t.complexId} | ${r.check} | ${r.insideRatio === null ? '-' : (r.insideRatio * 100).toFixed(1) + '%'} | ${r.areaRatio === null ? '-' : r.areaRatio.toFixed(1)} |`);
    features.push({
      type: 'Feature',
      properties: { id: t.complexId, pnus: parcels.map((p) => p.pnu), check: r.check },
      geometry: { type: 'MultiPolygon', coordinates: parcels.flatMap((p) => prepPolys(p.polys)) },
    });
  }
  const exclude = readExclude();
  const file = {
    type: 'FeatureCollection' as const,
    basis: 'cadastral_parcels' as const,
    source: {
      title: '국토교통부 브이월드 연속지적도(LP_PA_CBND_BUBUN)',
      // 요청 주소(2D 데이터 API) — 저장소 기록(docs/map-inventory.md 3·8절)과 같음
      url: 'https://api.vworld.kr/req/data',
      fetched_on: latest ? seoulDate(latest) : null,
      // 이용 조건은 저장소 기록 그대로(src/config/dataSources.ts 'vworld' 카드, docs/map-inventory.md — 원본 지도 기록). 원문 재확인은 H-05 범위
      license: '2D 데이터: 공공누리 1유형(원본 지도 기록) — 출처 표시',
    },
    simplify_m: AREA_GEOM.SIMPLIFY_M,
    decimals: AREA_GEOM.DECIMALS,
    checks: {
      min_building_inside: AREA_GEOM.PARCEL_MIN_BUILDING_INSIDE,
      max_area_ratio: AREA_GEOM.PARCEL_MAX_AREA_RATIO,
    },
    counts: { complexes: features.length, no_parcel: noParcel, ...counts, excluded: exclude.length },
    excluded: exclude,
    features,
  };
  const body = JSON.stringify(file) + '\n';
  const gz = zlib.gzipSync(body, { level: 9 }).length;
  if (gz > PARCELS_GZIP_MAX) console.warn(`[parcels] gzip ${(gz / 1024).toFixed(1)}KB > 600KB`);
  fs.writeFileSync(OUT, body);
  console.log(
    `[parcels] 단지 ${features.length}(필지 없음 ${noParcel}) · ok ${counts.ok} · outside_buildings ${counts.outside_buildings} · too_large ${counts.too_large} · shared ${counts.shared} · 제외 ${exclude.length} · 원본 ${(body.length / 1024).toFixed(1)}KB · gzip -9 ${(gz / 1024).toFixed(1)}KB · 받은 날 ${file.source.fetched_on}`,
  );
  if (process.argv.includes('--report')) console.log(['| 단지 | 검사 | 건물 안 | 면적 배수 |', '|---|---|---:|---:|', ...report.filter((l) => !l.includes('| ok |'))].join('\n'));
}

// 테스트가 readExclude만 가져갈 때는 돌지 않는다
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(path.join(ROOT, 'scripts', 'build-parcels.ts'))) main();
