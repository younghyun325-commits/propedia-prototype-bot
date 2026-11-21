/**
 * P34 C 강남구 동별 건물 파일: npm run build:buildings (네트워크 없음)
 * 입력: data-src/manual/gis-building/AL_D010_11_YYYYMMDD/(서울 전체 GIS건물통합정보, build:coords와 같은 파일)
 * 출력:
 *   public/data/gangnam/buildings/<bjd_code>.geojson  — 바닥 모양 + 속성(id·h·floors·height_basis·complex_id·pnu·approved_year).
 *     **git 제외(.gitignore), 빌드 결과(dist)에서도 지운다**(재배포 조건 확인 전, 관문 H-54). P35 3D 지도가 불러온다(화면 검사용 빌드 dist-review·개발 서버).
 *   data-src/derived/gis-building-attrs.json — 단지 PNU에 있는 건물 속성만(도형 없음). build:register가 대표 사용승인일·높이 대체 근거로 쓴다.
 * 강남구 밖(법정동 코드가 gangnam-bjd.yaml 14개 밖이거나 중심점이 강남구 상자 밖)은 버린다. 좌표는 원자료 도형만(지오코더 없음).
 * 열(A0~A28) 해석은 값 분포로 정했다(docs/plan/P34-precheck.md). 높이 ÷ 층수 중앙값이 2.5~6m 밖이면 결과를 쓰지 않는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';
import iconv from 'iconv-lite';
import { ROOT } from '../lib/env';
import { dbfAscii, makeToWgs84, outsideGangnam, polygonCentroid, readDbfHeader, readShpPolygon, readShxOffsets, type Ring } from '../gangnam/coords';
import { LAWD_CD, readBjdYaml, relPath, writeJsonAtomic } from '../gangnam/common';
import { GIS_BUILDING_SOURCE, findSeoulDir } from '../build-coords';
import { RulesFileSchema } from '../../src/data/types';
import { getRule } from '../../src/engine/rules';
import { readTargets } from '../register/targets';
import { GIS_ATTRS, COMPLEX_BUILDINGS, type GisAttrsFile } from '../register/build';
import type { ComplexBuildingsFile } from '../../src/data/buildings';
import { referenceYear, type GisBuildingAttr } from '../register/compute';
import { HEIGHT_BASES, type BuildingsManifest } from '../../src/data/buildingFiles';
import { buildingProps, linkComplex, stableBuildingIds, medianStoreyHeight, round6, simplifyRing, staleOnComplexPnu, type ComplexPnuInfo, type RawBuilding } from './compute';

export const BUILDINGS_DIR = path.join(ROOT, 'public', 'data', 'gangnam', 'buildings');
/** 단순화 기준(m). 한 동이 gzip 500KB를 넘으면 다음 단계로 */
export const SIMPLIFY_STEPS_M = [1, 2, 3] as const;
export const DONG_GZIP_LIMIT_KB = 500;
/** GIS DBF 열(값 분포로 확인) */
export const GIS_BUILDING_FIELDS = {
  /** 원천도형ID */
  srcId: 'A0',
  /** GIS건물통합식별번호(28자리) — 건물 id(P36 A-2) */
  gisId: 'A1',
  pnu: 'A2',
  bjd: 'A3',
  purposeCode: 'A8',
  approvedDate: 'A13',
  height: 'A16',
  dongName: 'A25',
  groundFloors: 'A26',
} as const;

export const MANIFEST_FILE = 'manifest.json';

/** 순수: 동별 결과 → 목록 파일(manifest.json) */
export function buildManifest(
  rows: readonly { bjd: string; n: number; gz: number; stale: number }[],
  asOf: string,
  generatedAt: string,
): BuildingsManifest {
  return {
    generated_at: generatedAt,
    as_of: asOf,
    source: { title: GIS_BUILDING_SOURCE.title, url: GIS_BUILDING_SOURCE.url },
    height_bases: [...HEIGHT_BASES],
    dongs: Object.fromEntries(
      [...rows]
        .sort((a, b) => (a.bjd < b.bjd ? -1 : 1))
        .map((r) => [r.bjd, { file: `${r.bjd}.geojson`, buildings: r.n, gzip_kb: Math.round(r.gz * 10) / 10, stale: r.stale, as_of: asOf }]),
    ),
  };
}

const num = (s: string): number | null => {
  const n = Number(s.trim());
  return s.trim() && Number.isFinite(n) ? n : null;
};

function signedArea(r: Ring): number {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j]![0] - r[i]![0]) * (r[j]![1] + r[i]![1]);
  return a / 2;
}

/** SHP 고리 → GeoJSON 도형(시계 방향 = 바깥 고리, 반시계 = 구멍) */
function toGeometry(rings: Ring[]): { type: 'Polygon'; coordinates: number[][][] } | { type: 'MultiPolygon'; coordinates: number[][][][] } | null {
  const polys: Ring[][] = [];
  for (const r of rings) {
    if (r.length < 4) continue;
    if (signedArea(r) >= 0 || !polys.length) polys.push([r]);
    else polys[polys.length - 1]!.push(r);
  }
  if (!polys.length) return null;
  return polys.length === 1 ? { type: 'Polygon', coordinates: polys[0]! } : { type: 'MultiPolygon', coordinates: polys };
}

export type GangnamRawBuilding = RawBuilding & { rings: Ring[] };
export interface GangnamRead {
  found: NonNullable<ReturnType<typeof findSeoulDir>>;
  toWgs84: (x: number, y: number) => [number, number];
  raw: GangnamRawBuilding[];
  outside: number;
  noGeom: number;
}

/**
 * GIS건물통합정보 서울 파일에서 강남구 건물을 읽는다(build:buildings·diag:stale이 같이 쓴다). 파일이 없으면 null.
 * id는 stableBuildingIds(GIS건물통합식별번호 기반, P36 A-2).
 */
export function readGangnamBuildings(): GangnamRead | null {
  const found = findSeoulDir();
  if (!found) return null;
  const f = (ext: string) => path.join(found.dir, `${found.base}.${ext}`);
  const prj = fs.readFileSync(f('prj'), 'utf8');
  const toWgs84 = makeToWgs84(prj);
  const cpg = fs.existsSync(f('cpg')) ? fs.readFileSync(f('cpg'), 'utf8').trim() : 'EUC-KR';
  const shp = fs.readFileSync(f('shp'));
  const offsets = readShxOffsets(fs.readFileSync(f('shx')));
  const fd = fs.openSync(f('dbf'), 'r');
  const head = Buffer.alloc(32);
  fs.readSync(fd, head, 0, 32, 0);
  const headFull = Buffer.alloc(head.readUInt16LE(8));
  fs.readSync(fd, headFull, 0, headFull.length, 0);
  const dbf = readDbfHeader(headFull);
  const fld = (n: string) => {
    const x = dbf.fields.find((q) => q.name === n);
    if (!x) throw new Error(`DBF에 ${n} 열이 없어요`);
    return x;
  };
  const F = Object.fromEntries(Object.entries(GIS_BUILDING_FIELDS).map(([k, v]) => [k, fld(v)])) as Record<keyof typeof GIS_BUILDING_FIELDS, ReturnType<typeof fld>>;
  const text = (buf: Buffer, at: number, x: ReturnType<typeof fld>) => iconv.decode(buf.subarray(at + x.offset, at + x.offset + x.length), cpg).trim();
  const bjdSet = new Set(readBjdYaml().map((b) => b.code));

  const raw: GangnamRawBuilding[] = [];
  const keys: { gisId: string; srcId: string }[] = [];
  let outside = 0;
  let noGeom = 0;
  const CHUNK = 4096;
  const buf = Buffer.alloc(CHUNK * dbf.recordLength);
  for (let start = 0; start < dbf.records; start += CHUNK) {
    const n = Math.min(CHUNK, dbf.records - start);
    fs.readSync(fd, buf, 0, n * dbf.recordLength, dbf.headerLength + start * dbf.recordLength);
    for (let i = 0; i < n; i++) {
      const at = i * dbf.recordLength;
      if (buf[at] === 0x2a) continue;
      const pnu = dbfAscii(buf, at, F.pnu);
      if (!pnu.startsWith(LAWD_CD)) continue;
      const bjd = dbfAscii(buf, at, F.bjd);
      const rings = readShpPolygon(shp, offsets[start + i]! + 8);
      if (!rings) {
        noGeom++;
        continue;
      }
      const c = polygonCentroid(rings);
      const ll = c ? toWgs84(c.cx, c.cy) : null;
      if (!bjdSet.has(bjd) || !ll || outsideGangnam(ll[1], ll[0])) {
        outside++;
        continue;
      }
      const ad = text(buf, at, F.approvedDate);
      const floors = num(text(buf, at, F.groundFloors));
      keys.push({ gisId: dbfAscii(buf, at, F.gisId), srcId: dbfAscii(buf, at, F.srcId) });
      raw.push({
        id: '',
        pnu,
        bjd,
        purposeCode: text(buf, at, F.purposeCode),
        dongName: text(buf, at, F.dongName),
        approvedDate: /^\d{4}-\d{2}-\d{2}$/.test(ad) ? ad : null,
        heightM: num(text(buf, at, F.height)),
        groundFloors: floors === null ? null : Math.round(floors),
        rings,
      });
    }
  }
  fs.closeSync(fd);
  const ids = stableBuildingIds(keys);
  raw.forEach((b, k) => (b.id = ids[k]!));
  return { found, toWgs84, raw, outside, noGeom };
}

async function main() {
  const t0 = Date.now();
  const read = readGangnamBuildings();
  if (!read) {
    console.warn('GIS건물통합정보 서울 파일(AL_D010_11_YYYYMMDD)이 없어 건너뜁니다');
    return;
  }
  const { found, toWgs84, raw, outside, noGeom } = read;

  const storey = medianStoreyHeight(raw);
  if (storey === null || storey < 2.5 || storey > 6) {
    console.error(`높이 ÷ 층수 중앙값 ${storey?.toFixed(2) ?? '없음'}m — 2.5~6m 밖이라 열 해석을 믿을 수 없어 쓰지 않았어요(${GIS_BUILDING_FIELDS.height}·${GIS_BUILDING_FIELDS.groundFloors})`);
    process.exit(1);
  }

  // 층고 규칙(확인 전)
  const rules = RulesFileSchema.parse(JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', 'rules.json'), 'utf8'))).rules;
  const fhRule = getRule(rules as never, 'building.floor_height_m', found.date);
  const floorHeightM = fhRule && fhRule.value ? (fhRule.value as { m: number }).m : null;

  // 단지 PNU → 단지(대장 동 이름·높이가 있으면 함께)
  const targets = readTargets();
  // P35 B-1 철거 전 건물 판정 기준 연도(단지 정보 사용승인일 → 실거래 건축연도, P34 D24와 같은 referenceYear)
  const refYears = new Map(targets.map((t) => [t.complexId, referenceYear(t)]));
  const refYearOf = (id: string) => refYears.get(id) ?? null;
  const cb =fs.existsSync(COMPLEX_BUILDINGS) ? (JSON.parse(fs.readFileSync(COMPLEX_BUILDINGS, 'utf8')) as ComplexBuildingsFile) : null;
  const regRows = new Map((cb?.complexes ?? []).filter((c) => c.dateBasis === 'register' || c.source.operation.includes('getBrTitleInfo')).map((c) => [c.complexId, c.buildings]));
  const byPnu = new Map<string, ComplexPnuInfo[]>();
  for (const t of targets) {
    const reg = regRows.get(t.complexId);
    const info: ComplexPnuInfo = {
      complexId: t.complexId,
      assetType: t.assetType,
      registerHeights: reg ? new Map(reg.map((b) => [b.dongName, b.heightM])) : null,
    };
    for (const p of t.pnus) byPnu.set(p, [...(byPnu.get(p) ?? []), info]);
  }
  const purposesOf = new Map<string, Set<string>>();
  for (const b of raw) {
    const s = purposesOf.get(b.pnu) ?? new Set<string>();
    s.add(b.purposeCode.slice(0, 2));
    purposesOf.set(b.pnu, s);
  }

  // 단계별 단순화(동 하나라도 500KB 넘으면 다음 단계)
  const dongs = [...new Set(raw.map((b) => b.bjd))].sort();
  let tol: number = SIMPLIFY_STEPS_M[0];
  let files = new Map<string, string>();
  let ptsBefore = 0;
  let ptsAfter = 0;
  const basis = { register: 0, gis: 0, floors: 0, none: 0 };
  const heightPairs = new Map<string, { reg: number[]; gis: number[] }>();
  let onComplexPnu = 0;
  let linked = 0;
  let staleByDong = new Map<string, number>();
  for (const step of SIMPLIFY_STEPS_M) {
    tol = step;
    files = new Map();
    staleByDong = new Map();
    ptsBefore = ptsAfter = onComplexPnu = linked = 0;
    for (const k of Object.keys(basis) as (keyof typeof basis)[]) basis[k] = 0;
    for (const bjd of dongs) {
      const features: unknown[] = [];
      for (const b of raw.filter((x) => x.bjd === bjd)) {
        const cands = byPnu.get(b.pnu) ?? [];
        if (cands.length) onComplexPnu++;
        const link = cands.length ? linkComplex(b, cands, (a) => purposesOf.get(b.pnu)?.has(a === 'apartment' ? '02' : '14') ?? false) : null;
        if (link) linked++;
        // 보고 7: 대장 높이와 GIS 높이(같은 동 이름) 비교 — 대장을 받았을 때만 값이 생긴다
        const rh = link?.registerHeights?.get(b.dongName) ?? null;
        if (step === SIMPLIFY_STEPS_M[0] && link && rh && rh > 0 && b.heightM && b.heightM > 0) {
          const e = heightPairs.get(link.complexId) ?? { reg: [], gis: [] };
          e.reg.push(rh);
          e.gis.push(b.heightM);
          heightPairs.set(link.complexId, e);
        }
        const stale = staleOnComplexPnu(b.approvedDate, link, cands, refYearOf);
        if (stale) staleByDong.set(bjd, (staleByDong.get(bjd) ?? 0) + 1);
        const props = buildingProps(b, link, floorHeightM, stale);
        basis[props.height_basis as keyof typeof basis]++;
        const rings = b.rings.map((r) => {
          ptsBefore += r.length;
          const s = simplifyRing(r, tol);
          ptsAfter += s.length;
          return s.map(([x, y]) => {
            const [lon, lat] = toWgs84(x, y);
            return [round6(lon), round6(lat)] as [number, number];
          });
        });
        const geometry = toGeometry(rings);
        if (geometry) features.push({ type: 'Feature', properties: props, geometry });
      }
      files.set(bjd, JSON.stringify({ type: 'FeatureCollection', as_of: found.date, source: GIS_BUILDING_SOURCE.title, features }));
    }
    const maxKb = Math.max(...[...files.values()].map((s) => zlib.gzipSync(s, { level: 9 }).length / 1000));
    if (maxKb <= DONG_GZIP_LIMIT_KB) break;
    console.log(`단순화 ${tol}m: 가장 큰 동 gzip ${maxKb.toFixed(1)}KB > ${DONG_GZIP_LIMIT_KB}KB → 다음 단계`);
  }

  fs.mkdirSync(BUILDINGS_DIR, { recursive: true });
  for (const old of fs.readdirSync(BUILDINGS_DIR)) if (old.endsWith('.geojson') || old === MANIFEST_FILE) fs.rmSync(path.join(BUILDINGS_DIR, old));
  const rows: { bjd: string; n: number; raw: number; gz: number; stale: number }[] = [];
  for (const [bjd, s] of files) {
    fs.writeFileSync(path.join(BUILDINGS_DIR, `${bjd}.geojson`), s + '\n');
    rows.push({ bjd, n: raw.filter((b) => b.bjd === bjd).length, raw: Buffer.byteLength(s) / 1000, gz: zlib.gzipSync(s, { level: 9 }).length / 1000, stale: staleByDong.get(bjd) ?? 0 });
  }
  // P35 B-1 목록 파일: 지도는 이것 하나를 먼저 받아 있으면 3D 버튼을 보이고 없으면 숨긴다
  const manifest = buildManifest(rows, found.date, new Date().toISOString());
  fs.writeFileSync(path.join(BUILDINGS_DIR, MANIFEST_FILE), JSON.stringify(manifest, null, 1) + '\n');

  // 단지 PNU 건물 속성(도형 없음) → build:register 대체 근거
  const complexPnus = new Set(byPnu.keys());
  const attrs: GisBuildingAttr[] = raw
    .filter((b) => complexPnus.has(b.pnu))
    .map((b) => ({ pnu: b.pnu, dongName: b.dongName, purposeCode: b.purposeCode, approvedDate: b.approvedDate, heightM: b.heightM, groundFloors: b.groundFloors }));
  const attrsOut: GisAttrsFile = { base_date: found.date, source: { title: GIS_BUILDING_SOURCE.title, url: GIS_BUILDING_SOURCE.url }, buildings: attrs };
  writeJsonAtomic([{ file: GIS_ATTRS, data: attrsOut }], (p) => {
    const x = p.get(GIS_ATTRS) as GisAttrsFile;
    return x.buildings.every((b) => /^11680\d{14}$/.test(b.pnu)) ? [] : ['gis-building-attrs.json에 강남구 밖 PNU가 있어요'];
  });

  const total = raw.length;
  const pct = (n: number) => `${n} (${((n / total) * 100).toFixed(1)}%)`;
  console.log(`${found.base}(기준일 ${found.date}): 강남구 건물 ${total.toLocaleString()}개(경계 밖 버림 ${outside}, 도형 없음 ${noGeom}), 층당 높이 중앙값 ${storey.toFixed(2)}m`);
  console.log(`높이 근거: 대장 ${pct(basis.register)} · GIS ${pct(basis.gis)} · 층수×층고 ${pct(basis.floors)} · 없음 ${pct(basis.none)} (층고 규칙 ${floorHeightM ?? '없음'}m, 확인 전)`);
  console.log(`단지 연결: 단지 PNU 위 건물 ${onComplexPnu}개 중 ${linked}개(${onComplexPnu ? ((linked / onComplexPnu) * 100).toFixed(1) : '0'}%) 연결`);
  console.log(`단순화 ${tol}m: 꼭짓점 ${ptsBefore.toLocaleString()} → ${ptsAfter.toLocaleString()} (${(((ptsBefore - ptsAfter) / ptsBefore) * 100).toFixed(1)}% 줄임)`);
  const med = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]!;
  const diffs = [...heightPairs]
    .map(([id, e]) => ({ id, reg: med(e.reg), gis: med(e.gis), d: Math.abs(med(e.reg) - med(e.gis)) / med(e.reg) }))
    .filter((x) => x.d > 0.1)
    .sort((a, b) => b.d - a.d);
  console.log(
    heightPairs.size
      ? `대장 높이와 GIS 높이가 10% 넘게 다른 단지 ${diffs.length}/${heightPairs.size}곳(상위 20, 동 높이 중앙값):`
      : '대장 높이와 GIS 높이 비교: 건축물대장이 없어 비교할 단지가 없어요',
  );
  for (const x of diffs.slice(0, 20)) console.log(`  ${x.id}: 대장 ${x.reg}m · GIS ${x.gis}m (${(x.d * 100).toFixed(1)}%)`);
  console.log('동별 파일(법정동 코드 · 건물 수 · 원본 KB · gzip KB · 철거 전으로 보여 3D에서 뺄 건물):');
  for (const r of rows) console.log(`  ${r.bjd} · ${r.n} · ${r.raw.toFixed(1)} · ${r.gz.toFixed(1)} · ${r.stale}`);
  console.log(`  합계 · ${total} · ${rows.reduce((s, r) => s + r.raw, 0).toFixed(1)} · ${rows.reduce((s, r) => s + r.gz, 0).toFixed(1)} · ${rows.reduce((s, r) => s + r.stale, 0)}`);
  console.log(`단지 PNU 건물 속성 ${attrs.length}개 → ${relPath(GIS_ATTRS)}, 동별 파일 → ${relPath(BUILDINGS_DIR)}/ (git 제외) · ${((Date.now() - t0) / 1000).toFixed(1)}초`);
}

const invokedDirectly = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  });
}
