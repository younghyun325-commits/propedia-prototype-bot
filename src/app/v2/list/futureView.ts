/**
 * DS10 S8(D536) 새 지도 "미래 모습" — [지금 | 미래 모습]에서 미래 모습을 처음 고를 때만 받는 묶음(ListMap이 import()로 부름).
 * - 자료·받기는 /pro 미래 건물과 같음(features/map/future/loader·massing — 같은 출처 정적 파일, 세션 메모리).
 * - 계획 모형(동별, massing)이 있는 사업은 모형, 없으면 사업 덩어리(future-buildings). 권리 보류 사업은 그리지 않음(drawableProjects).
 * - 3D에서는 높이대로 입체, 2D에서는 같은 도형이 바닥 면으로 보임 + 점선 테두리. 색은 /pro 미래 건물 색(colors building3d.futureA·futurePlan).
 * - 3D 지금 건물 중 사람이 확인한 철거 목록·모형이 숨기는 건물은 hiddenIds로 알려 3D 층에서 뺀다.
 */
import type { Map as MlMap, GeoJSONSource, LayerSpecification } from 'maplibre-gl';
import { building3d, futurePlan } from '../../../config/colors';
import { loadFutureBuildings, loadFutureProjects } from '../../../features/map/future/loader';
import { loadMassingFile, loadMassingIndex } from '../../../features/map/future/massing';
import { demolishIds, drawableProjects, massingHiddenIds } from '../../../features/map/future/model';

export const FUT = { source: 'fut', fill: 'fut-fill', line: 'fut-line' } as const;
export const FUT_LAYERS = [FUT.fill, FUT.line] as const;
const FUT_MIN_ZOOM = 13;

/** 순수: 미래 도형 층(입체 면 + 점선 테두리) */
export function futureLayers(): LayerSpecification[] {
  return [
    { id: FUT.fill, type: 'fill-extrusion', source: FUT.source, minzoom: FUT_MIN_ZOOM, paint: { 'fill-extrusion-color': building3d.futureA.fill, 'fill-extrusion-height': ['coalesce', ['get', 'h'], 0], 'fill-extrusion-base': ['coalesce', ['get', 'b'], 0], 'fill-extrusion-opacity': building3d.futureA.alpha } },
    { id: FUT.line, type: 'line', source: FUT.source, minzoom: FUT_MIN_ZOOM, paint: { 'line-color': futurePlan.line, 'line-width': 1.5, 'line-dasharray': [2, 1.5] } },
  ] as unknown as LayerSpecification[];
}

type Feat = { type: 'Feature'; geometry: unknown; properties: Record<string, unknown> };

/** 순수: 모형 건물(height·base_height) + 모형이 없는 사업 덩어리(height_m)를 한 모양(h·b)으로 */
export function futureFeatures(blocks: readonly Feat[], massing: readonly { project: string; features: readonly Feat[] }[], drawable: ReadonlySet<string>): Feat[] {
  const modeled = new Set(massing.map((m) => m.project));
  const out: Feat[] = [];
  for (const m of massing) {
    if (!drawable.has(m.project)) continue;
    for (const f of m.features) out.push({ ...f, properties: { ...f.properties, project_id: m.project, h: f.properties.height, b: f.properties.base_height ?? 0 } });
  }
  for (const f of blocks) {
    const id = String(f.properties.project_id ?? '');
    if (!drawable.has(id) || modeled.has(id) || f.properties.rights_hold === true) continue;
    out.push({ ...f, properties: { ...f.properties, h: f.properties.height_m, b: 0 } });
  }
  return out;
}

export interface FutureControl {
  remove(): void;
}

/** 미래 도형을 넣고, 3D에서 숨길 지금 건물 id를 onHidden으로 알린다 */
export function startFuture(map: MlMap, opts: { before?: string; onHidden?: (ids: string[]) => void }): FutureControl {
  let alive = true;
  map.addSource(FUT.source, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  const before = opts.before && map.getLayer(opts.before) ? opts.before : undefined;
  for (const l of futureLayers()) map.addLayer(l, before);
  void (async () => {
    const [file, blocks, index] = await Promise.all([loadFutureProjects(), loadFutureBuildings(), loadMassingIndex()]);
    if (!alive || !file) return;
    const projects = drawableProjects(file);
    const drawable = new Set(projects.map((p) => p.id));
    const files = (await Promise.all((index?.projects ?? []).filter((p) => drawable.has(p.project)).map((p) => loadMassingFile(p.project)))).filter((f): f is NonNullable<typeof f> => !!f);
    if (!alive) return;
    const features = futureFeatures((blocks?.features ?? []) as unknown as Feat[], files.map((f) => ({ project: f.project, features: f.features as unknown as Feat[] })), drawable);
    (map.getSource(FUT.source) as GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features } as never);
    opts.onHidden?.([...new Set([...demolishIds(projects), ...massingHiddenIds(files)])]);
  })();
  return {
    remove() {
      alive = false;
      for (const id of FUT_LAYERS) if (map.getLayer(id)) map.removeLayer(id);
      if (map.getSource(FUT.source)) map.removeSource(FUT.source);
      opts.onHidden?.([]);
    },
  };
}
