/**
 * P50 C-1 `npm run build:footprints` — 단지별 건물 윤곽 2D 파일 → public/data/gangnam/complex-footprints.json.
 * 입력: 동별 건물 파일(public/data/gangnam/buildings/, 건물 complex_id) + 신호등 대상 단지 목록(complex-buildings.json). 네트워크 없음.
 * 건물끼리 합치지 않고 그대로 모은다(새 도형 없음), 철거 전 건물(stale)은 뺀다. 실행 시각 없음(같은 입력이면 같은 sha256).
 * 건물 파일이 바뀔 때만 손으로 돌린다(predev·prebuild에 넣지 않음). `-- --survey`면 단순화 허용 오차 실험 표만 출력.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { AREA_GEOM, footprintFeatures, type BuildingIn, type ComplexKind } from './areas/compute';
import { areaM2 } from './future/geo';

const ROOT = process.cwd();
const G = path.join(ROOT, 'public', 'data', 'gangnam');
const OUT = path.join(G, 'complex-footprints.json');
export const FOOTPRINTS_GZIP_MAX = 400 * 1024;
const readJson = <T>(f: string): T => JSON.parse(fs.readFileSync(f, 'utf8')) as T;

export function loadFootprintInputs(root = ROOT) {
  const g = path.join(root, 'public', 'data', 'gangnam');
  const man = readJson<{ as_of: string; source: { title: string; url: string }; dongs: Record<string, { file: string }> }>(path.join(g, 'buildings', 'manifest.json'));
  const buildings: BuildingIn[] = [];
  for (const code of Object.keys(man.dongs).sort()) {
    const fc = readJson<{ features: { properties: { id: string; complex_id?: string; stale?: boolean }; geometry: { type: string; coordinates: unknown } }[] }>(
      path.join(g, 'buildings', man.dongs[code]!.file),
    );
    for (const f of fc.features)
      if (f.properties.complex_id) buildings.push({ id: f.properties.id, complexId: f.properties.complex_id, stale: f.properties.stale === true, geometry: f.geometry });
  }
  const cb = readJson<{ complexes: { complexId: string; assetType: 'apartment' | 'officetel' }[] }>(path.join(g, 'complex-buildings.json'));
  const kinds: ComplexKind[] = cb.complexes.map((c) => ({ complexId: c.complexId, assetType: c.assetType }));
  return { manifest: man, buildings, kinds };
}

export function footprintsFile(inp: ReturnType<typeof loadFootprintInputs>, tolM: number = AREA_GEOM.SIMPLIFY_M, decimals: number = AREA_GEOM.DECIMALS) {
  const features = footprintFeatures(inp.buildings, inp.kinds, tolM, decimals);
  return {
    type: 'FeatureCollection' as const,
    basis: 'building_footprints' as const,
    source: { title: inp.manifest.source.title, url: inp.manifest.source.url, as_of: inp.manifest.as_of, file: 'public/data/gangnam/buildings/' },
    simplify_m: tolM,
    decimals,
    counts: {
      complexes: features.length,
      apt: features.filter((f) => f.properties.kind === 'apt').length,
      officetel: features.filter((f) => f.properties.kind === 'officetel').length,
      buildings: features.reduce((s, f) => s + f.properties.buildings, 0),
    },
    features,
  };
}

function main() {
  const inp = loadFootprintInputs();
  if (process.argv.includes('--survey')) {
    const base = footprintsFile(inp, 0, 6);
    const a0 = base.features.reduce((s, f) => s + areaM2(f.geometry.coordinates), 0);
    console.log('| 허용 오차(m) | 자릿수 | 원본 KB | gzip KB | 면적 변화 |\n|---:|---:|---:|---:|---:|');
    for (const [t, d] of [[0, 6], [0.5, 6], [1, 6], [2, 6], [0, 5]] as const) {
      const f = footprintsFile(inp, t, d);
      const s = JSON.stringify(f);
      const a = f.features.reduce((x, q) => x + areaM2(q.geometry.coordinates), 0);
      console.log(`| ${t} | ${d} | ${(s.length / 1024).toFixed(1)} | ${(zlib.gzipSync(s, { level: 9 }).length / 1024).toFixed(1)} | ${(((a - a0) / a0) * 100).toFixed(2)}% |`);
    }
    return;
  }
  const f = footprintsFile(inp);
  const body = JSON.stringify(f) + '\n';
  const gz = zlib.gzipSync(body, { level: 9 }).length;
  if (gz > FOOTPRINTS_GZIP_MAX) console.warn(`[footprints] gzip ${(gz / 1024).toFixed(1)}KB > 400KB — 자릿수·허용 오차를 한 단계 줄여야 해요`);
  fs.writeFileSync(OUT, body);
  console.log(
    `[footprints] 단지 ${f.counts.complexes}(아파트 ${f.counts.apt} · 오피스텔 ${f.counts.officetel}) · 건물 ${f.counts.buildings} · 원본 ${(body.length / 1024).toFixed(1)}KB · gzip -9 ${(gz / 1024).toFixed(1)}KB · 단순화 ${f.simplify_m}m`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(path.join(ROOT, 'scripts', 'build-footprints.ts'))) main();
