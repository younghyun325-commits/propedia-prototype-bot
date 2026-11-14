/**
 * GIS건물통합정보(서울 SHP) → 강남구 PNU별 건물 면적 가중 중심점
 *   npm run build:coords
 *
 * 입력: data-src/manual/gis-building/AL_D010_11_YYYYMMDD/ (서울 전체 파일, 사람이 내려받음)
 *   - .prj로 좌표계를 정한다(서울 파일은 EPSG:5186). .prj가 없으면 멈춘다.
 *   - CH_D010_* 폴더는 전국 "변동분"(A29 = U 등) 파일이라 쓰지 않는다.
 *   - DBF 열 이름은 A0~A28뿐이다. PNU 열(A2)은 같은 레코드의 법정동 코드(A3)·지번(A5)과 99% 이상 맞는지
 *     검사해 확인한다. 맞지 않으면 결과를 쓰지 않는다.
 * 결과: data-src/derived/pnu-centroids.json (pnu, lat, lon, area_m2, building_count, source)
 * 단지·오피스텔 좌표는 build:gangnam이 이 파일에서만 가져온다(브이월드 지오코더 결과는 쓰지 않는다).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import iconv from 'iconv-lite';
import {
  combineCentroids,
  dbfAscii,
  epsgOfPrj,
  makeToWgs84,
  outsideGangnam,
  pnuConsistent,
  polygonCentroid,
  readDbfHeader,
  readShpPolygon,
  readShxOffsets,
  round6,
  type AreaCentroid,
  type PnuCentroid,
} from './gangnam/coords';
import { LAWD_CD, P, derivedFile, relPath, writeJsonAtomic } from './gangnam/common';
import type { GangnamSource } from '../src/data/gangnam';

export const PNU_CENTROIDS = derivedFile('pnu-centroids.json');

export const GIS_BUILDING_SOURCE = {
  title: '국토교통부_일별GIS건물통합정보(AL_D010 서울)',
  url: 'https://www.data.go.kr/data/15052097/fileData.do',
  license: '이용허락범위 제한 없음(data.go.kr 15052097, 2026-11-14 확인)',
};

/** DBF 열(파일에 열 설명이 없어 값 검사로 확인한 것) */
export const GIS_FIELDS = { pnu: 'A2', bjd: 'A3', jibun: 'A5' } as const;
export const MIN_PNU_CONSISTENCY = 0.99;

export interface PnuCentroidsFile {
  generated_at: string;
  sources: GangnamSource[];
  file: { name: string; base_date: string; crs: string; records_total: number };
  license: string;
  fields: typeof GIS_FIELDS;
  stats: {
    gangnam_buildings: number;
    gangnam_pnus: number;
    no_geometry: number;
    pnu_consistency: number;
    outside_bbox: number;
  };
  suspects: { pnu: string; lat: number; lon: number; reason: string }[];
  centroids: PnuCentroid[];
}

/** AL_D010_11_YYYYMMDD 폴더 중 가장 최근 것 */
export function findSeoulDir(
  root = P.gisBuilding,
): { dir: string; base: string; date: string } | null {
  if (!fs.existsSync(root)) return null;
  const dirs = fs
    .readdirSync(root)
    .map((d) => /^AL_D010_11_(\d{8})$/.exec(d))
    .filter((m): m is RegExpExecArray => !!m)
    .sort((a, b) => (a[1]! < b[1]! ? 1 : -1));
  const m = dirs[0];
  if (!m) return null;
  const d = m[1]!;
  return {
    dir: path.join(root, m[0]),
    base: m[0],
    date: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`,
  };
}

async function main() {
  const t0 = Date.now();
  const found = findSeoulDir();
  if (!found) {
    console.warn(
      `좌표: ${relPath(P.gisBuilding)}/AL_D010_11_YYYYMMDD/ 가 없어 건너뜁니다(기존 pnu-centroids.json 유지)`,
    );
    return;
  }
  const f = (ext: string) => path.join(found.dir, `${found.base}.${ext}`);
  for (const ext of ['shp', 'shx', 'dbf', 'prj']) {
    if (!fs.existsSync(f(ext))) throw new Error(`${relPath(f(ext))}가 없어요`);
  }
  const prj = fs.readFileSync(f('prj'), 'utf8');
  const epsg = epsgOfPrj(prj);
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
  if (dbf.records !== offsets.length) {
    throw new Error(`DBF 레코드 ${dbf.records}개와 SHX 레코드 ${offsets.length}개가 달라요`);
  }
  const field = (name: string) => {
    const x = dbf.fields.find((q) => q.name === name);
    if (!x)
      throw new Error(`DBF에 ${name} 열이 없어요(열: ${dbf.fields.map((q) => q.name).join(',')})`);
    return x;
  };
  const fPnu = field(GIS_FIELDS.pnu);
  const fBjd = field(GIS_FIELDS.bjd);
  const fJibun = field(GIS_FIELDS.jibun);

  const acc = new Map<string, { parts: AreaCentroid[]; count: number }>();
  let gangnam = 0;
  let consistent = 0;
  let noGeom = 0;
  const CHUNK = 4096;
  const buf = Buffer.alloc(CHUNK * dbf.recordLength);
  for (let start = 0; start < dbf.records; start += CHUNK) {
    const n = Math.min(CHUNK, dbf.records - start);
    fs.readSync(fd, buf, 0, n * dbf.recordLength, dbf.headerLength + start * dbf.recordLength);
    for (let i = 0; i < n; i++) {
      const at = i * dbf.recordLength;
      if (buf[at] === 0x2a) continue; // 삭제 표시 '*'
      const pnu = dbfAscii(buf, at, fPnu);
      if (!pnu.startsWith(LAWD_CD)) continue;
      gangnam++;
      const jibun = iconv
        .decode(buf.subarray(at + fJibun.offset, at + fJibun.offset + fJibun.length), cpg)
        .trim();
      if (pnuConsistent(pnu, dbfAscii(buf, at, fBjd), jibun)) consistent++;
      const rings = readShpPolygon(shp, offsets[start + i]! + 8);
      const c = rings ? polygonCentroid(rings) : null;
      if (!c) {
        noGeom++;
        continue;
      }
      const e = acc.get(pnu) ?? { parts: [], count: 0 };
      e.parts.push(c);
      e.count++;
      acc.set(pnu, e);
    }
  }
  fs.closeSync(fd);

  const rate = gangnam ? consistent / gangnam : 0;
  if (!gangnam || rate < MIN_PNU_CONSISTENCY) {
    console.error(
      `강남구 건물 ${gangnam}개 중 PNU(${GIS_FIELDS.pnu})가 법정동(${GIS_FIELDS.bjd})·지번(${GIS_FIELDS.jibun})과 맞는 비율 ${(rate * 100).toFixed(2)}%. ` +
        `${MIN_PNU_CONSISTENCY * 100}% 미만이라 열 해석을 믿을 수 없어 쓰지 않았어요`,
    );
    process.exit(1);
  }
  const centroids: PnuCentroid[] = [];
  const suspects: PnuCentroidsFile['suspects'] = [];
  for (const [pnu, e] of [...acc].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const c = combineCentroids(e.parts);
    if (!c) continue;
    const [lon, lat] = toWgs84(c.cx, c.cy);
    const row: PnuCentroid = {
      pnu,
      lat: round6(lat),
      lon: round6(lon),
      area_m2: Math.round(c.area * 100) / 100,
      building_count: e.count,
      source: 'gis_building',
    };
    centroids.push(row);
    if (outsideGangnam(row.lat, row.lon)) {
      suspects.push({ pnu, lat: row.lat, lon: row.lon, reason: '강남구 경계 박스 밖' });
    }
  }
  const now = new Date().toISOString();
  const out: PnuCentroidsFile = {
    generated_at: now,
    sources: [
      { title: GIS_BUILDING_SOURCE.title, url: GIS_BUILDING_SOURCE.url, fetched_at: found.date },
    ],
    file: {
      name: found.base,
      base_date: found.date,
      crs: epsg ? `EPSG:${epsg} (.prj)` : '.prj WKT(EPSG 코드 없음)',
      records_total: dbf.records,
    },
    license: GIS_BUILDING_SOURCE.license,
    fields: GIS_FIELDS,
    stats: {
      gangnam_buildings: gangnam,
      gangnam_pnus: centroids.length,
      no_geometry: noGeom,
      pnu_consistency: Math.round(rate * 1e4) / 1e4,
      outside_bbox: suspects.length,
    },
    suspects,
    centroids,
  };
  writeJsonAtomic([{ file: PNU_CENTROIDS, data: out }], (parsed) => {
    const p = parsed.get(PNU_CENTROIDS) as PnuCentroidsFile;
    return p.centroids.every((c) => c.source === 'gis_building' && /^11680\d{14}$/.test(c.pnu))
      ? []
      : ['pnu-centroids.json에 강남구가 아니거나 출처가 다른 행이 있어요'];
  });
  console.log(
    `${found.base} (기준일 ${found.date}, ${out.file.crs}): 전체 ${dbf.records.toLocaleString()}개 중 강남구 건물 ${gangnam.toLocaleString()}개, PNU ${centroids.length.toLocaleString()}개`,
  );
  console.log(
    `PNU 열 일치 ${(rate * 100).toFixed(2)}%, 도형 없음 ${noGeom}, 경계 박스 밖 ${suspects.length}개, ${((Date.now() - t0) / 1000).toFixed(1)}초 → ${relPath(PNU_CENTROIDS)}`,
  );
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  });
}
