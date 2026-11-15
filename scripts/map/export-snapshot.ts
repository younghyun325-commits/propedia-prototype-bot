/**
 * P13 지도 정적 스냅샷(npm run map:export).
 *
 * 1) 원본 저장소(MAP_ORIGIN_DIR, 기본 ../propedia-pretotype-main)의 기존 .venv로 API 서버를 127.0.0.1:8000에 띄운다
 *    (PYTHONDONTWRITEBYTECODE=1, 이미 떠 있는 서버는 쓰지 않는다). 원본에는 아무것도 쓰지 않는다.
 * 2) 오늘 기준 응답(manifest·notices·projects·feed·health·feature 3종·단지 실거래)을 받아 public/data/map/에 저장한다.
 *    config(키)·timeline은 저장하지 않는다. 원본 전용 링크(/pages/ 쪽 이미지 등)는 null로 바꾼다.
 * 3) 원본 public/data/base·layers 중 허용한 파일만 복사한다(docs/map-inventory.md 4절).
 * 4) SNAPSHOT.json에 원본 커밋·추출 시각·파일별 sha256·기준일·제외 파일과 사유를 남긴다.
 * 5) 서버를 끄고 원본 git status가 시작과 같은지 확인한다. 다르면 실패.
 * 실패하면 임시 폴더를 지우고 기존 public/data/map은 그대로 둔다.
 */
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
  { path: 'api/v1/map/parcel-at · api/v1/map/parcel · feature/parcel', reason: '실시간 토지 정보(브이월드) 조회, P14' },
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
    env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1', PYTHONUTF8: '1' },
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

async function exportAll() {
  const manifest = await getJson<{ layers: { id: string }[]; db_as_of?: string }>('/api/v1/map/manifest');
  writeJson('manifest.json', adaptManifest(manifest as never, WMS_LAYER_IDS));
  const notices = await getJson<{ as_of: string; regulations: { feature_id: string }[] }>('/api/v1/map/notices');
  writeJson('notices.json', notices);
  const projects = await getJson<{ as_of: string; projects: { id: number; feature_id: string }[] }>('/api/v1/map/projects');
  writeJson('projects.json', projects);
  writeJson('feed.json', await getJson('/api/v1/feed?limit=50'));
  writeJson('health.json', scrubHealth(await getJson('/api/v1/health')));

  const counts = { project: 0, regulation: 0, apartment: 0, apartment_trades: 0, apartment_bands: 0 };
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
