/**
 * P13 지도 정적 스냅샷(npm run map:export).
 *
 * 1) 원본 저장소(MAP_ORIGIN_DIR, 기본 ../propedia-pretotype-main)의 기존 .venv로 API 서버를 127.0.0.1:8000에 띄운다
 *    (PYTHONDONTWRITEBYTECODE=1, 이미 떠 있는 서버는 쓰지 않는다). 원본에는 아무것도 쓰지 않는다.
 * 2) 오늘 기준 응답(manifest·notices·projects·feed·health·feature 3종·단지 실거래)을 받아 public/data/map/에 저장한다.
 *    P14: 필지 조회 조합 자료 parcel-context.json(법정동별 고시 층·사업 필지 판정·사업 중심점·건축물 빌드 캐시)도 만든다.
 *    config(키)·timeline은 저장하지 않는다. 원본 전용 링크(/pages/ 쪽 이미지 등)는 null로 바꾼다.
 * 3) 원본 public/data/base·layers 중 허용한 파일만 복사한다(docs/map-inventory.md 4절).
 * 4) SNAPSHOT.json에 원본 커밋·추출 시각·파일별 sha256·기준일·제외 파일과 사유를 남긴다.
 *    P15: 사이드바용 요약 snapshot-summary.json({origin_commit, exported_at, as_of})을 함께 쓴다.
 * 5) 서버를 끄고 원본 git status가 시작과 같은지 확인한다. 다르면 실패.
 * 실패하면 임시 폴더를 지우고 기존 public/data/map은 그대로 둔다.
 */
import { writeSnapshotSummary } from './snapshot-summary';
import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  adaptManifest,
  findGeocoderTraces,
  scrubHealth,
  scrubLinks,
  snapshotSlug,
  type ScrubStats,
} from './snapshot';

const ROOT = process.cwd();
const ORIGIN = path.resolve(process.env.MAP_ORIGIN_DIR ?? path.join(ROOT, '..', 'propedia-pretotype-main'));
const OUT = path.join(ROOT, 'public', 'data', 'map');
const TMP = `${OUT}.__tmp`;
const PORT = 8000;
const BASE = `http://127.0.0.1:${PORT}`;

/** 서버 프록시가 필요한 참고 WMS(P14) */
const WMS_LAYER_IDS = ['ref-zoning', 'ref-district', 'ref-cadastral'] as const;

/** 복사할 원본 파일(4절 허용). layers/manifest.json은 원본 빌드 기록(레이어 파일 출처·건수), 화면은 API manifest(manifest.json)를 쓴다 */
const BASE_FILES = ['bjd.geojson', 'gangnam.geojson'];
const LAYER_FILES = [
  'manifest.json',
  'apartments.geojson',
  'propedia_projects.geojson',
  'propedia_impact.geojson',
  'propedia_parcels.geojson',
  'propedia_regulations.geojson',
  'ref_seoulplan.geojson',
  'ref_uije.geojson',
  'schools.geojson',
  'stations.geojson',
  'bus_stops.geojson',
  'bus_routes.json',
  'pois_supermarket.geojson',
  'pois_convenience.geojson',
  'pois_medical.geojson',
  'pois_pharmacy.geojson',
  'pois_cafe.geojson',
  'pois_academy.geojson',
];
/** 제외 목록(경로는 앞 '/' 없이 적는다: dist 검사가 '/api/v1/' 문자열을 막는다) */
const EXCLUDED = [
  { path: 'api/v1/map/config', reason: '배경 지도 키. 개발 서버 미들웨어(/api/map-config)가 실행 중에 준다' },
  { path: 'api/v1/timeline', reason: '기준일 타임라인은 이번 단계에서 뺌(D-5)' },
  { path: 'api/v1/map/parcel-at · api/v1/map/parcel · feature/parcel', reason: '실시간 필지·토지 정보(브이월드)는 P14 서버 함수 /api/parcel-at가 맡는다. 그 밖의 조합 자료는 parcel-context.json' },
  { path: 'api/v1/map/wms/*', reason: '참고 WMS 서버 프록시(실시간), P14' },
  { path: 'api/v1/apartments/{id}', reason: 'feature/apartment와 같은 내용' },
  { path: 'public/pages/*', reason: '원문 쪽 이미지는 가져오지 않음(링크는 null)' },
  { path: '.env*·.venv·node_modules·db/*.db·data_raw/', reason: '키·환경·원자료는 복사하지 않음' },
];

function log(s: string) {
  process.stdout.write(`${s}\n`);
}

function gitStatus(): string {
  return execFileSync('git', ['-C', ORIGIN, 'status', '--porcelain'], { encoding: 'utf8' });
}
function gitHead(): string {
  return execFileSync('git', ['-C', ORIGIN, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
}

async function ping(): Promise<boolean> {
  try {
    const r = await fetch(`${BASE}/api/v1/health`, { signal: AbortSignal.timeout(1500) });
    return r.ok;
  } catch {
    return false;
  }
}

function startServer(): ChildProcess {
  const py = path.join(ORIGIN, '.venv', process.platform === 'win32' ? 'Scripts' : 'bin', process.platform === 'win32' ? 'python.exe' : 'python');
  if (!fs.existsSync(py)) throw new Error(`원본 .venv가 없어요: ${py}`);
  return spawn(py, ['-m', 'uvicorn', 'api.index:app', '--host', '127.0.0.1', '--port', String(PORT)], {
    cwd: ORIGIN,
    // P14: PROPEDIA_LIVE=0 — 추출 중 원본 서버가 외부(브이월드 등)를 부르지 않게 한다(필지 조합 자료는 원본 DB·빌드 캐시만)
    env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1', PYTHONUTF8: '1', PROPEDIA_LIVE: '0' },
    stdio: ['ignore', 'ignore', 'pipe'],
    windowsHide: true,
  });
}

function stopServer(child: ChildProcess) {
  if (child.exitCode !== null) return;
  if (process.platform === 'win32' && child.pid) {
    try {
      execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } catch {
      child.kill();
    }
  } else child.kill();
}

async function getJson<T>(p: string): Promise<T> {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(`${BASE}${p}`, { signal: AbortSignal.timeout(20_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return (await r.json()) as T;
    } catch (e) {
      if (i === 2) throw new Error(`${p}: ${e instanceof Error ? e.message : String(e)}`, { cause: e });
      await new Promise((res) => setTimeout(res, 500 * (i + 1)));
    }
  }
  throw new Error('unreachable');
}

async function pool<T>(items: T[], n: number, fn: (t: T) => Promise<void>) {
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < items.length) await fn(items[i++] as T);
    }),
  );
}

type Written = { file: string; bytes: number; gzip: number; sha256: string };
const written: Written[] = [];
const stats: ScrubStats = { nulled: {} };
const geocoderHits: string[] = [];

function writeOut(rel: string, content: string | Buffer) {
  const f = path.join(TMP, ...rel.split('/'));
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, content);
  const buf = typeof content === 'string' ? Buffer.from(content, 'utf8') : content;
  written.push({
    file: rel,
    bytes: buf.length,
    gzip: zlib.gzipSync(buf, { level: 9 }).length,
    sha256: crypto.createHash('sha256').update(buf).digest('hex'),
  });
}

function writeJson(rel: string, data: unknown) {
  const clean = scrubLinks(data, stats);
  for (const h of findGeocoderTraces(clean)) geocoderHits.push(`${rel} ${h}`);
  writeOut(rel, JSON.stringify(clean));
}

type FeatureResp = {
  sections?: { apartment?: { trade_summary?: { bands?: { band: string }[] } } };
};

// ---- P14 B-3 필지 조회 조합용 정적 자료(parcel-context.json) ----
// 원본 /api/v1/map/parcel-at의 응답 중 '외부 실시간'이 아닌 부분(고시 층·사업 필지 판정·사업 중심점·건축물 빌드 캐시)을
// 원본 조회(/api/v1/lookup, 서버는 PROPEDIA_LIVE=0이라 외부 호출 없음)로 미리 받아 둔다. 화면이 이것과 서버 함수 응답을 합친다.
type LookupItem = Record<string, unknown> & { source?: SourceRef | null; evidence?: string | null; title?: string };
type SourceRef = { doc_id: string; short_title: string; published_at?: string | null; pdf_page?: number | null; page_label?: string | null; page_image?: string | null };
type LookupResp = {
  status: string;
  as_of: string | null;
  disclaimer: string;
  normalized: { pnu: string; bjd_code: string; dong_name: string | null };
  layers: {
    city: LookupItem[];
    gu: { items: LookupItem[] };
    dong: { items: LookupItem[]; projects: { project_id: number; name: string; source: SourceRef | null }[] };
    parcel: {
      items: LookupItem[];
      land_use_documented: unknown;
      building: unknown;
      building_note: string | null;
      included_projects: (Record<string, unknown> & { project_id: number; source: SourceRef | null; basis_label: string })[];
    };
  } | null;
};
const ITEM_KEYS = ['item_key', 'title', 'summary', 'scope_label', 'effective_label', 'effective_status_label', 'evidence', 'source'] as const;
const brief = (it: LookupItem) => Object.fromEntries(ITEM_KEYS.map((k) => [k, it[k] ?? null]));

async function exportParcelContext(projectIds: number[]): Promise<number> {
  const bjd = JSON.parse(fs.readFileSync(path.join(ORIGIN, 'public', 'data', 'base', 'bjd.geojson'), 'utf8')) as {
    features: { properties: Record<string, string> }[];
  };
  const dongName = new Map<string, string>();
  for (const f of bjd.features) {
    const p = f.properties;
    const code = String(p.bjd_code ?? p.EMD_CD ?? p.code ?? '');
    const name = String(p.dong_name ?? p.name ?? p.EMD_KOR_NM ?? '');
    if (/^11680\d{5}$/.test(code.padEnd(10, '0').slice(0, 10)) && name) dongName.set(code.padEnd(10, '0').slice(0, 10), name);
  }
  if (dongName.size !== 14) throw new Error(`bjd.geojson 법정동이 14개가 아니에요(${dongName.size})`);
  const jibunOf = (pnu: string) => {
    const dong = dongName.get(pnu.slice(0, 10));
    const main = Number(pnu.slice(11, 15));
    const sub = Number(pnu.slice(15, 19));
    return `서울특별시 강남구 ${dong} ${pnu[10] === '2' ? '산 ' : ''}${main}${sub ? `-${sub}` : ''}`;
  };
  const lookup = (pnu: string) => getJson<LookupResp>(`/api/v1/lookup?address=${encodeURIComponent(jibunOf(pnu))}`);
  const docs = await getJson<{ documents?: Record<string, unknown>[] } | Record<string, unknown>[]>('/api/v1/documents');
  const docList = (Array.isArray(docs) ? docs : (docs.documents ?? [])) as Record<string, unknown>[];
  const docMeta = new Map(docList.map((d) => [String(d.doc_id), { title: (d.title as string) ?? null, gosi_no: (d.gosi_no as string) ?? null }]));

  const ctx: {
    as_of: string | null;
    disclaimer: string | null;
    default_building_note: string | null;
    documents: Record<string, { title: string | null; gosi_no: string | null }>;
    dongs: Record<string, unknown>;
    parcels: Record<string, unknown>;
    projects: unknown[];
  } = { as_of: null, disclaimer: null, default_building_note: null, documents: Object.fromEntries(docMeta), dongs: {}, parcels: {}, projects: [] };

  const projectSource = new Map<number, SourceRef | null>();
  for (const code of [...dongName.keys()].sort()) {
    const r = await lookup(`${code}100010000`);
    if (r.status !== 'ok' || !r.layers) throw new Error(`법정동 ${code} 조회 실패(${r.status})`);
    ctx.as_of = r.as_of;
    ctx.disclaimer = r.disclaimer;
    ctx.default_building_note ??= r.layers.parcel.building ? null : r.layers.parcel.building_note;
    for (const p of r.layers.dong.projects) projectSource.set(p.project_id, p.source);
    ctx.dongs[code] = {
      dong_name: dongName.get(code),
      layer_items: { city: r.layers.city.map(brief), gu: r.layers.gu.items.map(brief), dong: r.layers.dong.items.map(brief) },
      dong_projects: r.layers.dong.projects.map((p) => ({ project_id: p.project_id, name: p.name })),
    };
  }
  // 사업 필지(19) + 건축물 빌드 캐시가 있는 필지(원본 seed/buildings.json, 읽기만)
  const parcelsGeo = JSON.parse(fs.readFileSync(path.join(ORIGIN, 'public', 'data', 'layers', 'propedia_parcels.geojson'), 'utf8')) as {
    features: { properties: { pnu: string } }[];
  };
  const blds = JSON.parse(fs.readFileSync(path.join(ORIGIN, 'seed', 'buildings.json'), 'utf8')) as { pnu: string }[];
  const pnus = [...new Set([...parcelsGeo.features.map((f) => f.properties.pnu), ...blds.map((b) => b.pnu)])].filter((p) => dongName.has(p.slice(0, 10))).sort();
  for (const pnu of pnus) {
    const r = await lookup(pnu);
    if (r.status !== 'ok' || !r.layers) continue;
    if (r.normalized.pnu !== pnu) throw new Error(`필지 ${pnu} 조회가 다른 필지(${r.normalized.pnu})로 갔어요`);
    const pc = r.layers.parcel;
    ctx.parcels[pnu] = {
      included_projects: pc.included_projects,
      land_use_documented: pc.land_use_documented,
      parcel_items: pc.items.map(brief),
      building: pc.building,
      building_note: pc.building_note,
    };
  }
  const projProps = JSON.parse(fs.readFileSync(path.join(ORIGIN, 'public', 'data', 'layers', 'propedia_projects.geojson'), 'utf8')) as {
    features: { properties: { id: string; stage_code: string } }[];
  };
  const list = (await getJson<{ projects: Record<string, unknown>[] }>('/api/v1/map/projects')).projects;
  for (const id of projectIds) {
    const prog = await getJson<{ center: { lat: number; lon: number; coord_source: string } | null; aliases: string[]; name: string }>(`/api/v1/projects/${id}/progress`);
    const p = list.find((x) => x.id === id) ?? {};
    const code = projProps.features.find((f) => f.properties.id === `project:${id}`)?.properties.stage_code ?? null;
    ctx.projects.push({
      project_id: id,
      name: prog.name,
      short_name: prog.aliases?.[0] ?? prog.name,
      bjd_code: (p.representative_pnu as string | undefined)?.slice(0, 10) ?? null,
      center: prog.center,
      stage: { code, title: (p.stage_title as string) ?? null, seq: (p.stage_seq as number) ?? null },
      source: projectSource.get(id) ?? null,
    });
  }
  writeJson('parcel-context.json', ctx);
  log(`  필지 조합 자료: 법정동 ${Object.keys(ctx.dongs).length} · 필지 ${Object.keys(ctx.parcels).length} · 사업 ${ctx.projects.length}`);
  return Object.keys(ctx.parcels).length;
}

async function exportAll() {
  const manifest = await getJson<{ layers: { id: string }[]; db_as_of?: string }>('/api/v1/map/manifest');
  writeJson('manifest.json', adaptManifest(manifest as never, WMS_LAYER_IDS));
  const notices = await getJson<{ as_of: string; regulations: { feature_id: string }[] }>('/api/v1/map/notices');
  writeJson('notices.json', notices);
  const projects = await getJson<{ as_of: string; projects: { id: number; feature_id: string }[] }>('/api/v1/map/projects');
  writeJson('projects.json', projects);
  writeJson('feed.json', await getJson('/api/v1/feed?limit=50'));
  writeJson('health.json', scrubHealth(await getJson('/api/v1/health')));

  const counts = { project: 0, regulation: 0, apartment: 0, apartment_trades: 0, apartment_bands: 0, parcel_context: 0 };
  for (const p of projects.projects) {
    writeJson(`feature/project/${snapshotSlug(String(p.id))}.json`, await getJson(`/api/v1/map/feature/project/${p.id}`));
    counts.project++;
  }
  for (const r of notices.regulations) {
    const id = r.feature_id.replace(/^regulation:/, '');
    try {
      writeJson(`feature/regulation/${snapshotSlug(id)}.json`, await getJson(`/api/v1/map/feature/regulation/${encodeURIComponent(id)}`));
      counts.regulation++;
    } catch (e) {
      log(`  규제 ${id}: 응답 없음(${e instanceof Error ? e.message : e}) — 건너뜀`);
    }
  }
  const apts = JSON.parse(fs.readFileSync(path.join(ORIGIN, 'public', 'data', 'layers', 'apartments.geojson'), 'utf8')) as {
    features: { properties: { id: string } }[];
  };
  const ids = apts.features.map((f) => f.properties.id);
  await pool(ids, 8, async (id) => {
    const q = encodeURIComponent(id);
    const feat = await getJson<FeatureResp>(`/api/v1/map/feature/apartment/${q}`);
    writeJson(`feature/apartment/${snapshotSlug(id)}.json`, feat);
    counts.apartment++;
    const bands = feat.sections?.apartment?.trade_summary?.bands ?? [];
    const byBand: Record<string, unknown> = {};
    for (const b of bands) {
      byBand[b.band] = await getJson(`/api/v1/apartments/${q}/trades?band=${encodeURIComponent(b.band)}`);
      counts.apartment_bands++;
    }
    writeJson(`apartments/${snapshotSlug(id)}.json`, { id, by_band: byBand });
    counts.apartment_trades++;
  });
  log(`  응답: 사업 ${counts.project} · 규제 ${counts.regulation} · 단지 ${counts.apartment} · 실거래 ${counts.apartment_trades}단지(${counts.apartment_bands} 면적대)`);

  counts.parcel_context = await exportParcelContext(projects.projects.map((p) => p.id));

  for (const f of BASE_FILES) {
    const raw = fs.readFileSync(path.join(ORIGIN, 'public', 'data', 'base', f));
    for (const h of findGeocoderTraces(JSON.parse(raw.toString('utf8')))) geocoderHits.push(`base/${f} ${h}`);
    writeOut(`base/${f}`, raw);
  }
  for (const f of LAYER_FILES) {
    const raw = fs.readFileSync(path.join(ORIGIN, 'public', 'data', 'layers', f));
    for (const h of findGeocoderTraces(JSON.parse(raw.toString('utf8')))) geocoderHits.push(`layers/${f} ${h}`);
    writeOut(`layers/${f}`, raw);
  }
  return { asOf: notices.as_of, dbAsOf: manifest.db_as_of ?? null, counts };
}

async function main() {
  if (!fs.existsSync(path.join(ORIGIN, 'api', 'index.py'))) {
    throw new Error(`원본 저장소를 찾지 못했어요: ${ORIGIN} (MAP_ORIGIN_DIR로 지정)`);
  }
  const before = gitStatus();
  const commit = gitHead();
  log(`원본 ${ORIGIN}\n  커밋 ${commit}\n  git status(시작): ${before.trim() === '' ? '깨끗함' : `\n${before}`}`);
  if (await ping()) throw new Error(`포트 ${PORT}에 이미 서버가 떠 있어요. 끄고 다시 실행하세요(떠 있는 서버는 쓰지 않음)`);

  const child = startServer();
  let stderr = '';
  child.stderr?.on('data', (d: Buffer) => (stderr = (stderr + d.toString()).slice(-2000)));
  let result: Awaited<ReturnType<typeof exportAll>> | null = null;
  let failure: unknown = null;
  try {
    let up = false;
    for (let i = 0; i < 40 && !up; i++) {
      await new Promise((r) => setTimeout(r, 500));
      up = await ping();
      if (child.exitCode !== null) break;
    }
    if (!up) throw new Error(`원본 API 서버를 띄우지 못했어요\n${stderr}`);
    fs.rmSync(TMP, { recursive: true, force: true });
    result = await exportAll();
  } catch (e) {
    failure = e;
  } finally {
    stopServer(child);
    await new Promise((r) => setTimeout(r, 500));
  }
  const after = gitStatus();
  log(`  git status(끝): ${after.trim() === '' ? '깨끗함' : `\n${after}`}`);
  if (after !== before) failure ??= new Error('원본 git status가 시작과 달라졌어요. 원인을 찾아 되돌리세요');
  if (!failure && geocoderHits.length) failure = new Error(`지오코더 흔적이 있어요:\n  ${geocoderHits.slice(0, 20).join('\n  ')}`);
  if (failure || !result) {
    fs.rmSync(TMP, { recursive: true, force: true });
    throw failure ?? new Error('추출 실패');
  }

  const now = new Date();
  const snapshot = {
    origin: { repo: path.basename(ORIGIN), commit, commit_short: commit.slice(0, 7) },
    extracted_at: now.toISOString(),
    as_of: result.asOf,
    db_as_of: result.dbAsOf,
    counts: result.counts,
    links_nulled: stats.nulled,
    excluded: EXCLUDED,
    files: [...written].sort((a, b) => a.file.localeCompare(b.file)),
  };
  fs.writeFileSync(path.join(TMP, 'SNAPSHOT.json'), JSON.stringify(snapshot, null, 1));
  // P15 A-3 사이드바는 이 요약만 읽는다
  writeSnapshotSummary(TMP);
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.renameSync(TMP, OUT);

  const total = written.reduce((s, w) => s + w.bytes, 0);
  const gz = written.reduce((s, w) => s + w.gzip, 0);
  log(`저장: ${written.length + 1}개 파일, ${(total / 1e6).toFixed(2)}MB (gzip ${(gz / 1e6).toFixed(2)}MB), 기준일 ${result.asOf}`);
  log(`  링크 null: ${JSON.stringify(stats.nulled)}`);
  const top = [...written].sort((a, b) => b.gzip - a.gzip).slice(0, 5);
  log(`  gzip 큰 파일: ${top.map((t) => `${t.file} ${(t.gzip / 1e3).toFixed(0)}KB`).join(' · ')}`);
  if (gz > 5e6) log('  전체 gzip이 5MB를 넘어요. 위 상위 5개를 줄일 방법을 검토하세요');
}

main().catch((e: unknown) => {
  process.stderr.write(`map:export 실패: ${e instanceof Error ? e.message : String(e)}\n`);
  process.exit(1);
});
