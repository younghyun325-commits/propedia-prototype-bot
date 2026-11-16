/**
 * P18 C-2 중개사무소 원자료 → public/data/gangnam/brokers.json(+ bjd-adjacency.json)
 *   npm run build:brokers   (네트워크 없음)
 *
 * - 범위: 강남구(11680). 영업중만, 행정처분 기간 중·강남구 밖·주소 없음은 빼고 건수만(parse.ts selectBrokers).
 * - 좌표: 원자료 X·Y(UTM-K) → WGS84. 같은 PNU의 GIS 건물 중심점과 거리 중앙값이 50m를 넘으면 좌표계 판단이 틀린 것으로 보고 실패.
 * - 인접 동: public/data/map/base/bjd.geojson에서 경계가 닿는 동(5m 허용) → bjd-adjacency.json.
 * - 원자료가 없거나 meta.status가 'unavailable'이면 빈 brokers.json(status 'unavailable')을 만든다(S15 "자료 준비 중").
 * - P21 A·P24 C 대표자 성명: 배포 관문 H-03이 open이거나 H-03 note의 결정이 '표시하지 않음'이면 뺀다(repModeFor).
 *   confirmed가 되었다고 이름이 다시 들어가지 않는다(D7-a). 결정이 '표시하지 않음'이면 --with-rep도 무시한다.
 * - 크기 목표 gzip 80KB. 한 파일이면 143KB라 이름·전화(와 연결에 쓰는 동·PNU·좌표) 외 필드(대표자·주소·상태)를
 *   사전 파일 brokers-detail.json(id → [대표자, 주소, 상태])으로 나눴다. 주소는 줄이지 않는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { commitOutputs } from '../lib/atomic';
import { haversineM } from '../../src/engine/geoDistance';
import {
  BjdAdjacencyFileSchema,
  BrokerDetailsFileSchema,
  BrokersFileSchema,
  type BrokerDetailsFile,
  type BrokersFile,
} from '../../src/data/brokers';
import { scanDescriptionFields } from '../../src/lib/wording';
import { BROKER_RAW_DIR, BROKER_SOURCE, type BrokerMeta } from './fetch';
import { bjdAdjacency, selectBrokers } from './parse';
import YAML from 'yaml';

const ROOT = process.cwd();
const G = path.join(ROOT, 'public', 'data', 'gangnam');
export const BROKERS_PATH = path.join(G, 'brokers.json');
/** P20 E-3 / P21 A: 대표자 성명을 쓸지는 repModeFor(배포 관문 H-03 상태 + --with-rep·--no-rep)로 정한다 */
export const GATES_FILE = path.join(ROOT, 'data-src', 'release-gates.yaml');
export const DETAIL_PATH = path.join(G, 'brokers-detail.json');
export const ADJ_PATH = path.join(G, 'bjd-adjacency.json');
export const BROKERS_GZIP_MAX = 80 * 1024;
/** 좌표 대조 허용(중앙값, m) */
export const COORD_CHECK_MEDIAN_M = 50;

const readJson = <T>(p: string): T => JSON.parse(fs.readFileSync(p, 'utf8')) as T;
const seoulDate = (iso: string) =>
  new Date(new Date(iso).getTime() + 9 * 3600_000).toISOString().slice(0, 10);

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/** P24 C H-03 note가 '표시하지 않음' 결정인가(D7-a) */
export const REP_HIDDEN_DECISION = '표시하지 않음';

/**
 * P21 A·P24 C 대표자 성명 포함 여부(H-03 안전 기본값).
 *  - H-03 note에 결정 '표시하지 않음'이 있으면 늘 빼기(status·--with-rep과 상관없음, `decision: 'hidden'`).
 *  - 그 밖에 H-03이 open(또는 관문 파일·행을 못 읽음)이면 기본은 빼기(= --no-rep). `--with-rep`을 줄 때만 넣는다.
 *  - 그 밖에 H-03이 confirmed면 기본은 넣기. `--no-rep`을 주면 뺀다.
 */
export function repModeFor(
  argv: readonly string[],
  gatesFile = GATES_FILE,
): {
  includeRep: boolean;
  h03: 'open' | 'confirmed' | 'unknown';
  decision: 'hidden' | null;
  reason: string;
} {
  let h03: 'open' | 'confirmed' | 'unknown' = 'unknown';
  let decision: 'hidden' | null = null;
  try {
    const gates = YAML.parse(fs.readFileSync(gatesFile, 'utf8')) as { id?: string; status?: string; note?: string }[];
    const g = Array.isArray(gates) ? gates.find((x) => x?.id === 'H-03') : undefined;
    if (g?.status === 'open' || g?.status === 'confirmed') h03 = g.status;
    if (typeof g?.note === 'string' && g.note.includes(REP_HIDDEN_DECISION)) decision = 'hidden';
  } catch {
    h03 = 'unknown';
  }
  if (decision === 'hidden')
    return {
      includeRep: false,
      h03,
      decision,
      reason: `H-03 결정 '${REP_HIDDEN_DECISION}'(D7-a, 늘 빼기${argv.includes('--with-rep') ? ', --with-rep 무시' : ''})`,
    };
  if (argv.includes('--no-rep')) return { includeRep: false, h03, decision, reason: '--no-rep' };
  if (argv.includes('--with-rep')) return { includeRep: true, h03, decision, reason: '--with-rep' };
  if (h03 === 'confirmed') return { includeRep: true, h03, decision, reason: 'H-03 confirmed(기본: 넣기)' };
  return { includeRep: false, h03, decision, reason: `H-03 ${h03}(기본: 빼기, 넣으려면 --with-rep)` };
}

export function main(): void {
  const repMode = repModeFor(process.argv);
  const NO_REP = !repMode.includeRep;
  console.log(`대표자 성명: ${repMode.includeRep ? '넣음' : '뺌'} — ${repMode.reason}`);
  const metaPath = path.join(BROKER_RAW_DIR, 'meta.json');
  const rawPath = path.join(BROKER_RAW_DIR, 'brokers.json');
  const meta = fs.existsSync(metaPath) ? readJson<BrokerMeta>(metaPath) : null;
  const raw =
    meta?.status === 'ok' && fs.existsSync(rawPath)
      ? readJson<{ fetched_at: string; total_seoul: number; rows: Record<string, unknown>[] }>(
          rawPath,
        )
      : null;

  const dongs = readJson<{
    features: {
      properties: { bjd_code: string; name: string };
      geometry: { type: string; coordinates: unknown };
    }[];
  }>(path.join(ROOT, 'public', 'data', 'map', 'base', 'bjd.geojson')).features;
  const adjacency = bjdAdjacency(dongs);
  const adjFile = {
    generated_at: new Date().toISOString(),
    source: 'public/data/map/base/bjd.geojson(지도 스냅샷 법정동 경계)에서 경계가 5m 안으로 닿는 동',
    tolerance_m: 5,
    adjacency,
  };

  let file: BrokersFile;
  let detail: BrokerDetailsFile = {
    generated_at: new Date().toISOString(),
    fields: ['rep_name', 'address', 'status'],
    details: {},
  };
  let coordNote = '';
  if (!raw || !meta) {
    file = {
      generated_at: new Date().toISOString(),
      status: 'unavailable',
      reason: meta?.reason ?? '중개사무소 원자료 없음(npm run fetch:brokers)',
      source: null,
      source_as_of: null,
      terms: null,
      coord_source: 'source_xy_utmk',
      counts: { kept: 0, with_rep_name: 0, with_phone: 0, with_coords: 0, with_pnu: 0, raw_gangnam: 0 },
      excluded: {
        not_open: 0,
        not_open_by_status: {},
        disposition: 0,
        outside_sgg: 0,
        no_address: 0,
        duplicate_reg_no: 0,
      },
      fields_note: null,
      brokers: [],
    };
  } else {
    const asOf = seoulDate(raw.fetched_at);
    const { brokers, excluded } = selectBrokers(raw.rows, asOf);
    // 좌표계 확인: 같은 PNU의 GIS 건물 중심점과 거리
    const cent = readJson<{ centroids: { pnu: string; lat: number; lon: number }[] }>(
      path.join(ROOT, 'data-src', 'derived', 'pnu-centroids.json'),
    ).centroids;
    const byPnu = new Map(cent.map((c) => [c.pnu, c]));
    const d: number[] = [];
    for (const b of brokers) {
      const c = b.pnu ? byPnu.get(b.pnu) : undefined;
      if (c && b.lat !== null && b.lon !== null) d.push(haversineM(b.lon, b.lat, c.lon, c.lat));
    }
    const med = median(d);
    coordNote = `좌표 대조: GIS 건물 중심점과 같은 PNU ${d.length}곳, 거리 중앙값 ${med?.toFixed(1)}m, 90% ${
      d.length ? [...d].sort((a, b) => a - b)[Math.floor(d.length * 0.9)]!.toFixed(1) : '-'
    }m`;
    if (med === null || med > COORD_CHECK_MEDIAN_M)
      throw new Error(`좌표계 확인 실패(${coordNote}). X·Y를 WGS84로 바꾸지 않아요`);
    // 강남구 경계 박스 밖 좌표는 비운다
    for (const b of brokers)
      if (b.lat !== null && b.lon !== null && !(b.lat > 37.44 && b.lat < 37.55 && b.lon > 127.0 && b.lon < 127.14)) {
        b.lat = null;
        b.lon = null;
      }
    file = {
      generated_at: new Date().toISOString(),
      status: 'ok',
      reason: null,
      source: {
        title: BROKER_SOURCE.title,
        url: BROKER_SOURCE.url,
        fetched_at: raw.fetched_at,
      },
      source_as_of: asOf,
      terms: meta.terms,
      coord_source: 'source_xy_utmk',
      counts: {
        kept: brokers.length,
        with_rep_name: brokers.filter((b) => b.rep_name).length,
        with_phone: brokers.filter((b) => b.phone).length,
        with_coords: brokers.filter((b) => b.lat !== null).length,
        with_pnu: brokers.filter((b) => b.pnu).length,
        raw_gangnam: raw.rows.length,
      },
      excluded,
      fields_note:
        '등록번호·사무소명(사업자 상호)·대표자(중개업자명)·전화·주소·상태는 원자료 그대로(전화는 하이픈만 정리). 좌표는 원자료 X·Y(UTM-K)를 WGS84로 바꾼 값. 행정처분 기간 필드는 원자료에 없어 상태(업무정지 등)로만 뺌',
      brokers: brokers.map((b) => ({
        id: b.id,
        name: b.name,
        phone: b.phone,
        bjd_code: b.bjd_code,
        pnu: b.pnu,
        lon: b.lon,
        lat: b.lat,
      })),
    };
    detail = detailFileOf(file.generated_at, brokers, NO_REP);
    if (NO_REP) file = { ...file, counts: { ...file.counts, with_rep_name: 0 } };
  }

  const content = JSON.stringify(file) + '\n';
  const adjContent = JSON.stringify(adjFile) + '\n';
  const detContent = JSON.stringify(detail) + '\n';
  commitOutputs(
    [
      { file: BROKERS_PATH, content },
      { file: DETAIL_PATH, content: detContent },
      { file: ADJ_PATH, content: adjContent },
    ],
    () => {
      const errs: string[] = [];
      const p = BrokersFileSchema.safeParse(file);
      if (!p.success)
        errs.push(...p.error.issues.slice(0, 5).map((i) => `${i.path.join('.')}: ${i.message}`));
      const dp = BrokerDetailsFileSchema.safeParse(detail);
      if (!dp.success) errs.push(`detail: ${dp.error.issues[0]?.message}`);
      const a = BjdAdjacencyFileSchema.safeParse(adjFile);
      if (!a.success) errs.push(`adjacency: ${a.error.issues[0]?.message}`);
      const gz = gzipSync(Buffer.from(content), { level: 9 }).length;
      if (gz > BROKERS_GZIP_MAX) errs.push(`brokers gzip ${(gz / 1024).toFixed(1)}KB > 80KB`);
      errs.push(...scanDescriptionFields(file).map((h) => `쓰면 안 되는 말 ${h}`));
      if (/geocod|지오코[딩더]/i.test(content)) errs.push('지오코더 흔적');
      return errs;
    },
  );
  const gz = (s: string) => (gzipSync(Buffer.from(s), { level: 9 }).length / 1024).toFixed(1);
  console.log(
    `중개사무소 ${file.status}: ${file.counts.kept}곳(대표자 ${file.counts.with_rep_name}·전화 ${file.counts.with_phone}·좌표 ${file.counts.with_coords}·PNU ${file.counts.with_pnu}) 제외 ${JSON.stringify(file.excluded)}`,
  );
  if (coordNote) console.log(coordNote);
  console.log(`→ ${path.relative(ROOT, DETAIL_PATH)} gzip ${gz(detContent)}KB`);
  console.log(
    `→ ${path.relative(ROOT, BROKERS_PATH)} ${(content.length / 1024).toFixed(1)}KB, gzip ${gz(content)}KB (목표 80KB)`,
  );
  console.log(
    `→ ${path.relative(ROOT, ADJ_PATH)} ${Object.entries(adjacency)
      .map(([k, v]) => `${dongs.find((f) => f.properties.bjd_code === k)?.properties.name}:${v.length}`)
      .join(' ')}`,
  );
}

/**
 * P20 E-3 상세 사전 파일. noRep이면 대표자(rep_name) 필드 자체를 빼고 [주소, 상태]만(HUMAN_TODO H-03 확인 전 배포용).
 * 기본은 지금과 같음([대표자, 주소, 상태]).
 */
export function detailFileOf(
  generatedAt: string,
  brokers: readonly { id: string; rep_name: string | null; address: string; status: string }[],
  noRep: boolean,
): BrokerDetailsFile {
  return noRep
    ? {
        generated_at: generatedAt,
        fields: ['address', 'status'],
        details: Object.fromEntries(brokers.map((b) => [b.id, [b.address, b.status]])),
      }
    : {
        generated_at: generatedAt,
        fields: ['rep_name', 'address', 'status'],
        details: Object.fromEntries(brokers.map((b) => [b.id, [b.rep_name, b.address, b.status]])),
      };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    main();
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  }
}
