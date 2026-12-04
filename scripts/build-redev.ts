/**
 * DS5-4 A `npm run build:redev` — data-src/raw/redev/redev.xlsx(fetch:redev, git 밖) → data-src/derived/redev-projects.json(커밋) +
 * public/data/gangnam/redev/projects.geojson(지도 '개발 계획' 레이어 — 켤 때만 받음). 네트워크 없음, 실행 시각 없음.
 * 입력: 단지 마스터 PNU(complex-master.json) · 단지 점(complex-points.json + 채운 점) · GIS 건물 중심점(pnu-centroids.json) ·
 *       미래 사업 고시 구역 도형(future-projects.json zone) · 공식 페이지 주소(data-src/manual/renderings.yaml confirmed 기록).
 * 단계 표에 없는 단계 이름이 원자료에 있으면 아무것도 쓰지 않고 실패(이름 출력). 잇기 규칙은 scripts/redev/compute.ts.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import type { MultiPolygon, Polygon } from 'geojson';
import { dongCodeOf } from '../src/domain/dongNames';
import { stageByCode } from '../src/domain/redevelopmentStages';
import { RedevFileSchema, isOfficialUrl, type RedevFile } from '../src/data/redev';
import { readPointsWithFilled } from './lib/pointsWithFilled';
import { linkProjects, projectsOf, readXlsx, sheetAsOf, REDEV_RULE, type ZoneIn } from './redev/compute';
import { plansOf, type FutureIn } from './redev/plans';
import { RedevPlansFileSchema } from '../src/data/redevPlans';
import { futureSourcesFor, type FutureFiles } from '../src/app/v2/list/futureSources';
import { REDEV_DATASET, REDEV_RAW_DIR } from './fetch-redev';

const ROOT = process.cwd();
export const REDEV_DERIVED = (root: string) => path.join(root, 'data-src', 'derived', 'redev-projects.json');
export const REDEV_GEOJSON = (root: string) => path.join(root, 'public', 'data', 'gangnam', 'redev', 'projects.geojson');
export const REDEV_PLANS = (root: string) => path.join(root, 'public', 'data', 'gangnam', 'redev', 'plans.json');
const readJson = <T>(f: string): T => JSON.parse(fs.readFileSync(f, 'utf8')) as T;

/** 지도 파일(구역 경계가 있으면 다각형, 없으면 대표 점) — 화면 카드에 쓸 칸만 */
export function redevGeoJson(file: RedevFile, zones: ReadonlyMap<string, ZoneIn>) {
  return {
    type: 'FeatureCollection' as const,
    features: file.projects.flatMap((p): { type: 'Feature'; properties: Record<string, string | null>; geometry: Polygon | MultiPolygon | { type: 'Point'; coordinates: number[] } }[] => {
      const props = {
        id: p.id,
        name: p.name,
        kind: p.kind,
        stage: p.stage_known && p.stage_code ? (stageByCode(p.stage_code)?.plain ?? null) : null,
        date: p.stage_known ? p.stage_date : null,
        url: isOfficialUrl(p.official_url) ? p.official_url : null,
      };
      const z = p.zone_id ? zones.get(p.zone_id) : undefined;
      if (z) return [{ type: 'Feature' as const, properties: props, geometry: z.geometry }];
      return p.point ? [{ type: 'Feature' as const, properties: props, geometry: { type: 'Point' as const, coordinates: [p.point.lng, p.point.lat] } }] : [];
    }),
  };
}

function main(): void {
  const dir = REDEV_RAW_DIR(ROOT);
  const xlsx = path.join(dir, 'redev.xlsx');
  if (!fs.existsSync(xlsx)) {
    console.log('build:redev: 원자료가 없어요 — npm run fetch:redev를 먼저 돌려 주세요. 결과 파일은 그대로 둡니다.');
    return;
  }
  const meta = readJson<{ title: string; fetched_at: string; sha256: string }>(path.join(dir, 'redev.meta.json'));
  const { sheet, rows } = readXlsx(fs.readFileSync(xlsx));
  const cen = readJson<{ centroids: Record<string, { lon: number; lat: number }> }>(path.join(ROOT, 'data-src', 'derived', 'pnu-centroids.json')).centroids;
  const renderings = (parseYaml(fs.readFileSync(path.join(ROOT, 'data-src', 'manual', 'renderings.yaml'), 'utf8')) ?? []) as { project: string; url: string; confirmed?: boolean }[];
  const future = readJson<{ projects: (FutureIn & { zone?: unknown })[] }>(path.join(ROOT, 'public', 'data', 'gangnam', 'future-projects.json')).projects;
  const zones: ZoneIn[] = future
    .filter((p) => Array.isArray(p.zone))
    .map((p) => {
      const url = renderings.find((r) => r.project === p.id && r.confirmed === true)?.url ?? null;
      return { id: p.id, geometry: { type: 'MultiPolygon', coordinates: p.zone } as MultiPolygon | Polygon, official_url: isOfficialUrl(url) ? url : null };
    });
  const { projects, unknownStages } = projectsOf(rows, {
    dongCode: (n) => dongCodeOf(n),
    gis: (pnu) => (cen[pnu] ? { lng: cen[pnu].lon, lat: cen[pnu].lat } : null),
    zones,
  });
  if (unknownStages.length) {
    console.error(`build:redev 실패: 단계 표(src/domain/redevelopmentStages.ts)에 없는 단계 이름 — ${unknownStages.join(', ')}`);
    process.exit(1);
  }
  const pts = readPointsWithFilled(ROOT);
  const master = readJson<{ complexes: { cx_id: string; pnu_list: string[]; approved_date?: string | null; retired?: boolean }[] }>(path.join(ROOT, 'public', 'data', 'gangnam', 'complex-master.json')).complexes.filter(
    (c) => !c.retired,
  );
  const linked = linkProjects(
    projects,
    master.map((c) => ({ id: c.cx_id, pnus: c.pnu_list, approved: c.approved_date ?? null, point: pts.points[c.cx_id] ? { lng: pts.points[c.cx_id]!.lng, lat: pts.points[c.cx_id]!.lat } : null })),
    zones,
  );
  const file: RedevFile = RedevFileSchema.parse({
    _note: 'npm run build:redev가 만든 파일(손으로 고치지 않음). 원자료 data-src/raw/redev/redev.xlsx(git 제외, npm run fetch:redev).',
    source: {
      title: REDEV_DATASET.title,
      dataset_id: REDEV_DATASET.id,
      page_url: REDEV_DATASET.page_url,
      file: meta.title,
      sha256: meta.sha256,
      fetched_on: meta.fetched_at.slice(0, 10),
      as_of: sheetAsOf(sheet),
      license: REDEV_DATASET.license,
    },
    rule:
      '강남구 줄만 · 단계 = 사업추진단계(단계 표) · 날짜 = 그 단계 최초 날짜(없으면 단계 확인 불가) · 대표점 = 지번 GIS 건물 중심점 → 그 점이 든 고시 구역 경계 → 이어진 단지 점 · ' +
      `이 단지의 사업 = 구역 경계 안(경계 없으면 지번 일치, 둘 이상이면 잇지 않음) · 근처 = 직선 ${REDEV_RULE.nearM}m 안 가까운 순 ${REDEV_RULE.nearMax}개`,
    counts: {
      projects: linked.projects.length,
      stage_unknown: linked.projects.filter((p) => !p.stage_known).length,
      with_point: linked.projects.filter((p) => p.point).length,
      self_linked: Object.keys(linked.self).length,
      near_linked: Object.keys(linked.near).length,
    },
    projects: linked.projects,
    self: linked.self,
    near: linked.near,
    ambiguous: linked.ambiguous,
  });
  const body = JSON.stringify(file, null, 1) + '\n';
  if (!fs.existsSync(REDEV_DERIVED(ROOT)) || fs.readFileSync(REDEV_DERIVED(ROOT), 'utf8') !== body) fs.writeFileSync(REDEV_DERIVED(ROOT), body);
  fs.mkdirSync(path.dirname(REDEV_GEOJSON(ROOT)), { recursive: true });
  const geo = JSON.stringify(redevGeoJson(file, new Map(zones.map((z) => [z.id, z])))) + '\n';
  if (!fs.existsSync(REDEV_GEOJSON(ROOT)) || fs.readFileSync(REDEV_GEOJSON(ROOT), 'utf8') !== geo) fs.writeFileSync(REDEV_GEOJSON(ROOT), geo);
  // DS12-C C1(D598) 개발 계획 패널 자료(열 때만 받음)
  const massingFile = path.join(ROOT, 'public', 'data', 'massing', 'index.json');
  const mediaFiles = { projects: future as unknown as FutureFiles['projects'], massing: fs.existsSync(massingFile) ? (readJson<{ projects?: FutureFiles['massing'] }>(massingFile).projects ?? []) : [] };
  const plans = RedevPlansFileSchema.parse(
    plansOf({ rows, projects: file.projects, future, asOf: file.source.as_of, dataset: { title: '서울시 정비사업 추진현황', page_url: REDEV_DATASET.page_url }, media: (p) => futureSourcesFor(p, mediaFiles) }),
  );
  const plansBody = JSON.stringify(plans) + '\n';
  if (!fs.existsSync(REDEV_PLANS(ROOT)) || fs.readFileSync(REDEV_PLANS(ROOT), 'utf8') !== plansBody) fs.writeFileSync(REDEV_PLANS(ROOT), plansBody);
  console.log(`build:redev: 사업 ${file.counts.projects} · 단계 확인 불가 ${file.counts.stage_unknown} · 대표점 ${file.counts.with_point} · 이 단지의 사업 ${file.counts.self_linked}곳 · 근처 사업 있는 단지 ${file.counts.near_linked}곳 · 겹침 ${file.ambiguous.length}`);
  for (const p of file.projects) console.log(`  ${p.id} ${p.name} · ${p.stage_source}(${p.stage_date ?? '날짜 없음'}) · 점 ${p.point_basis ?? '없음'}${p.zone_id ? ` · 구역 ${p.zone_id}` : ''}`);
  for (const [cx, pid] of Object.entries(file.self)) console.log(`  이 단지의 사업 ${cx} → ${pid}`);
  for (const a of file.ambiguous) console.log(`  겹침 ${a.cx_id} → ${a.projects.join(', ')}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(path.join(ROOT, 'scripts', 'build-redev.ts'))) main();
