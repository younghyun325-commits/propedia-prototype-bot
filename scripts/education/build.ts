/**
 * P17 B-2 단지별 교육 시설 거리·개수
 *   npm run build:education   (fetch:education 뒤, 네트워크 없음)
 *
 * 입력: data-src/manual/education-raw/(fetch:education), public/data/gangnam/complexes.json·officetels-complexes.json·officetels.json·
 *       complex-pnu-overrides.json, public/data/map/layers/apartments.geojson(원본 단지 대표점), public/data/map/base/gangnam.geojson·bjd.geojson
 * 결과: public/data/gangnam/complex-education.json(gzip 60KB 이하), public/data/gangnam/school-zones.geojson(강남구 통학구역 표시용)
 * 위치는 S13 지도와 같은 규칙(joinComplexes)이라 지도 점과 거리 기준점이 같다. 좌표를 지오코더로 만들지 않는다.
 * 이용 조건을 확인할 수 없는 자료(또는 4유형)는 결과에 넣지 않는다(termsAllowPublic).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import iconv from 'iconv-lite';
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import {
  ComplexEducationFileSchema,
  SchoolZonesFileSchema,
  type ComplexEducationFile,
  type EduSource,
} from '../../src/data/education';
import { SEOUL_ACADEMIES_PATH, SEOUL_ACADEMY_SOURCE, type SeoulAcademy } from './fetch-seoul-academies';
import { countWithin } from '../../src/engine/geoDistance';
import { joinComplexes, officetelCoords } from '../../src/features/map/joinComplexes';
import { pointInFeature } from '../../src/features/map/map/focus';
import { applyPnuOverrides, forcedLinks } from '../../src/lib/pnuOverrides';
import { officetelDisplayName } from '../../src/lib/officetelNotes';
import { scanDescriptionFields } from '../../src/lib/wording';
import { commitOutputs } from '../lib/atomic';
import { makeToWgs84, readDbfHeader, readShpPolygon, readShxOffsets } from '../gangnam/coords';
import {
  bboxOf,
  complexEducation,
  dongEducation,
  ringsToMultiPolygon,
  round6,
  simplifyRing,
  type Facilities,
  type Zone,
} from './compute';
import {
  ACADEMY_RADII_M,
  CHILDCARE_RADIUS_M,
  STUDY_BUFFER_M,
  inStudyArea,
  parseLibraries,
  parseSchools,
  parseZoneLinks,
  termsAllowPublic,
  type AcademyPoint,
  type AcademySourceChoice,
  chooseAcademySource,
} from './parse';
import { EDU_RAW_DIR } from './fetch';

const ROOT = process.cwd();
const G = path.join(ROOT, 'public', 'data', 'gangnam');
export const EDUCATION_PATH = path.join(G, 'complex-education.json');
export const ZONES_PATH = path.join(G, 'school-zones.geojson');
export const EDUCATION_GZIP_MAX = 60 * 1024;
export const ZONES_GZIP_MAX = 150 * 1024;
/** 표시용 통학구역 도형 줄이기 허용 오차(m). 판정에는 원래 도형을 쓴다 */
export const ZONE_SIMPLIFY_M = 3;

const readJson = <T>(f: string): T => JSON.parse(fs.readFileSync(f, 'utf8')) as T;

type Meta = {
  fetched_at: string;
  items: Record<string, Record<string, unknown> & { license?: string | null }>;
};

/** SHP 통학구역 → 서울(SD_CD 11) 구역, 조사 범위와 겹치는 것만 */
function readZones(links: Map<string, string[]>, near: (lon: number, lat: number) => boolean) {
  const d = path.join(EDU_RAW_DIR, 'zones');
  const f = (ext: string) => path.join(d, `school-zones.${ext}`);
  const prj = fs.readFileSync(f('prj'), 'utf8');
  const toWgs = makeToWgs84(prj);
  const shp = fs.readFileSync(f('shp'));
  const offs = readShxOffsets(fs.readFileSync(f('shx')));
  const dbf = fs.readFileSync(f('dbf'));
  const h = readDbfHeader(dbf);
  const cpg = fs.existsSync(f('cpg')) ? fs.readFileSync(f('cpg'), 'utf8').trim() : 'EUC-KR';
  const col = (name: string) => {
    const x = h.fields.find((q) => q.name === name);
    if (!x) throw new Error(`통학구역 DBF에 ${name} 열이 없어요`);
    return x;
  };
  const [fId, fNm, fSd] = [col('HAKGUDO_ID'), col('HAKGUDO_NM'), col('SD_CD')];
  const cell = (at: number, c: { offset: number; length: number }) =>
    iconv.decode(dbf.subarray(at + c.offset, at + c.offset + c.length), cpg).trim();
  const zones: Zone[] = [];
  let seoul = 0;
  let noLink = 0;
  for (let i = 0; i < h.records; i++) {
    const at = h.headerLength + i * h.recordLength;
    if (dbf[at] === 0x2a || cell(at, fSd) !== '11') continue;
    seoul++;
    const rings = readShpPolygon(shp, offs[i]! + 8);
    if (!rings) continue;
    const mp = ringsToMultiPolygon(rings).map((poly) =>
      poly.map((r) => r.map(([x, y]) => toWgs(x!, y!) as [number, number])),
    );
    const bbox = bboxOf(mp);
    // 조사 범위(강남구 + 1.5km)와 겹치는 구역만: bbox 네 귀퉁이·중심 중 하나가 범위 안이거나 범위를 덮음
    const [x0, y0, x1, y1] = bbox;
    const probe = [
      [x0, y0],
      [x1, y0],
      [x0, y1],
      [x1, y1],
      [(x0 + x1) / 2, (y0 + y1) / 2],
    ];
    if (
      !probe.some(([x, y]) => near(x!, y!)) &&
      !(x0 < 127.06 && x1 > 127.06 && y0 < 37.5 && y1 > 37.5)
    )
      continue;
    const id = cell(at, fId);
    const ids = links.get(id) ?? [];
    if (!ids.length) noLink++;
    zones.push({
      zone_id: id,
      name: cell(at, fNm),
      school_ids: ids,
      feature: {
        type: 'Feature',
        properties: {},
        geometry: { type: 'MultiPolygon', coordinates: mp },
      },
      bbox,
    });
  }
  return { zones, seoul, noLink };
}

function source(
  name: string,
  url: string | null,
  as_of: string | null,
  terms: string | null,
  coord_method: string | null,
  reason: string | null = null,
): EduSource {
  const ok = reason === null && termsAllowPublic(terms);
  return {
    name,
    url,
    as_of,
    terms_note: terms ?? '이용 조건 확인 안 됨',
    status: ok ? 'ok' : 'unavailable',
    reason: ok ? null : (reason ?? '이용 조건을 확인할 수 없어 쓰지 않음'),
    coord_method,
  };
}

/** P18 B-2 두 출처 비교용(보고 출력) */
let academyCompare: {
  seoulPts: AcademyPoint[];
  sdscAll: AcademyPoint[];
  choice: AcademySourceChoice;
  seoulGnTotal: number;
  sdscGn: number;
} | null = null;
/** OA-23036 페이지 이용 조건(페이지가 EUC-KR이라 스크립트가 문구를 못 읽을 때, 2026-11-16 사람이 읽은 값) */
const SEOUL_ACADEMY_TERMS_CHECKED = '이용허락범위 제한 없음(OA-23036 데이터셋 페이지, 2026-11-16 확인)';

export function main(): void {
  const meta = readJson<Meta>(path.join(EDU_RAW_DIR, 'meta.json'));
  const mi = meta.items;
  const gangnamFc = readJson<FeatureCollection<MultiPolygon>>(
    path.join(ROOT, 'public', 'data', 'map', 'base', 'gangnam.geojson'),
  );
  const gangnam = gangnamFc.features[0]!;
  const dongs = readJson<
    FeatureCollection<Polygon | MultiPolygon, { bjd_code: string; name: string }>
  >(path.join(ROOT, 'public', 'data', 'map', 'base', 'bjd.geojson')).features;
  const near = (lon: number, lat: number) => inStudyArea(lon, lat, gangnam);
  const excluded: Record<string, number> = {};

  // 학교
  const sch = parseSchools(readJson(path.join(EDU_RAW_DIR, 'schools.json')));
  const schoolsSrc = source(
    '전국초중등학교위치표준데이터(한국교육시설안전원, 공공데이터포털 15021148)',
    String(mi.schools?.url ?? ''),
    (mi.schools?.as_of as string | null) ?? null,
    mi.schools?.license ?? null,
    '원자료 위도·경도',
  );
  const schoolsOk = schoolsSrc.status === 'ok';
  const schoolById = new Map(sch.schools.map((s) => [s.id, s]));
  const inArea = sch.schools.filter((s) => near(s.lon, s.lat));
  const elem = schoolsOk ? inArea.filter((s) => s.level === '초등학교') : [];
  const middle = schoolsOk ? inArea.filter((s) => s.level === '중학교') : [];
  excluded.schools_not_operating = sch.excluded.not_operating;
  excluded.schools_no_coord = sch.excluded.no_coord;

  // 도서관
  const lib = parseLibraries(readJson(path.join(EDU_RAW_DIR, 'libraries.json')));
  const libAll = lib.libraries.filter((l) => near(l.lon, l.lat));
  const libAsOf =
    libAll
      .map((l) => l.as_of)
      .filter((x): x is string => !!x)
      .sort()
      .at(-1) ?? null;
  const libSrc = source(
    '전국도서관표준데이터(공공데이터포털 15013109)',
    String(mi.libraries?.url ?? ''),
    libAsOf,
    mi.libraries?.license ?? null,
    '원자료 위도·경도(좌표 없는 행 제외)',
  );
  const libraries = libSrc.status === 'ok' ? libAll : [];
  excluded.libraries_no_coord_nationwide = lib.excluded.no_coord;

  // 학원
  const acRaw = fs.existsSync(path.join(EDU_RAW_DIR, 'academies.json'))
    ? readJson<{ stdrYm: string | null; items: AcademyPoint[] }>(
        path.join(EDU_RAW_DIR, 'academies.json'),
      )
    : null;
  // P18 B-2 서울시 학원 교습소정보(1순위)가 있고 강남구 위치 비율이 80% 이상이면 1순위.
  // 1순위 자료는 서울만 있어 조사 범위의 서울 밖(성남 등)은 2순위(상가정보) 점을 그대로 더한다.
  const seoulRaw = fs.existsSync(SEOUL_ACADEMIES_PATH)
    ? readJson<{
        fetched_at: string;
        terms: string | null;
        items: SeoulAcademy[];
      }>(SEOUL_ACADEMIES_PATH)
    : null;
  const seoulGn = seoulRaw?.items.filter((a) => a.bjd_code?.startsWith('11680')) ?? [];
  const choice = chooseAcademySource(
    seoulRaw ? { total: seoulGn.length, located: seoulGn.filter((a) => a.lat !== null).length } : null,
  );
  const sdscAll =
    acRaw ? acRaw.items.filter((a) => near(a.lon, a.lat)) : [];
  const seoulPts: AcademyPoint[] = (seoulRaw?.items ?? [])
    .filter((a) => a.lat !== null && a.lon !== null && near(a.lon, a.lat))
    .map((a) => ({ id: `seoul:${a.id}`, name: a.name, code: a.field, bjd_code: a.bjd_code, lon: a.lon!, lat: a.lat! }));
  const useSeoul = choice.use === 'seoul';
  const acSrc = useSeoul
    ? source(
        '서울시 학원 교습소정보(서울 열린데이터광장 OA-23036, 운영 중 학원·교습소) + 서울 밖은 소상공인시장진흥공단 상가(상권)정보 학원 6개 소분류',
        SEOUL_ACADEMY_SOURCE.url,
        seoulRaw!.fetched_at.slice(0, 10),
        seoulRaw!.terms ?? SEOUL_ACADEMY_TERMS_CHECKED,
        '원자료 X·Y(UTM-K) → WGS84(서울), 상가정보는 원자료 위도·경도(서울 밖)',
      )
    : source(
        '소상공인시장진흥공단 상가(상권)정보 학원 6개 소분류(공공데이터포털 15012005)',
        String(mi.academies?.url ?? ''),
        acRaw?.stdrYm ? acRaw.stdrYm.replace(/^(\d{4})(\d{2})$/, '$1-$2') : null,
        mi.academies?.license ?? null,
        '원자료 위도·경도(공단 제공 좌표 그대로)',
        acRaw ? null : '학원 원자료 없음(fetch:education)',
      );
  const academies =
    acSrc.status !== 'ok'
      ? []
      : useSeoul
        ? [...seoulPts, ...sdscAll.filter((a) => !a.bjd_code?.startsWith('11'))]
        : sdscAll;
  console.log(`학원 출처: ${choice.use === 'seoul' ? '1순위(서울시 학원 교습소정보)' : '2순위(상가정보)'} — ${choice.reason}`);
  academyCompare = { seoulPts, sdscAll, choice, seoulGnTotal: seoulGn.length, sdscGn: acRaw ? acRaw.items.filter((a) => a.bjd_code?.startsWith('11680')).length : 0 };
  excluded.academies_outside_area = useSeoul
    ? (seoulRaw?.items.length ?? 0) - seoulPts.length
    : acRaw
      ? acRaw.items.length - academies.length
      : 0;

  // 통학구역
  const links = parseZoneLinks(fs.readFileSync(path.join(EDU_RAW_DIR, 'zone-link.csv'), 'utf8'));
  const zr = readZones(links, near);
  const zonesSrc = source(
    '한국교육시설안전원_초등학교통학구역(SHP, 15159265) + 학교학구도연계정보(15159266)',
    String(mi.zones?.url ?? ''),
    '2026-09-20',
    mi.zones?.license ?? null,
    'SHP 도형(EPSG:5186 → WGS84). 단지 위치 점이 들어간 구역',
  );
  const zones = zonesSrc.status === 'ok' ? zr.zones : null;
  excluded.zones_without_school_link = zr.noLink;

  const daycareSrc = source(
    '어린이집',
    null,
    null,
    null,
    null,
    String(mi.daycare?.reason ?? '자료 없음'),
  );
  const kinderSrc = source(
    '유치원',
    null,
    null,
    null,
    null,
    String(mi.kindergarten?.reason ?? '자료 없음'),
  );

  const facilities: Facilities = {
    elem,
    middle,
    schoolById,
    academies,
    libraries,
    zones,
    daycare: null,
    kindergarten: null,
  };

  // 단지 위치(S13과 같은 규칙)
  const cx = readJson<{
    complexes: {
      complex_id: string;
      name: string;
      bjd_code: string;
      pnu: string | null;
      apt_seqs: string[];
      lat: number | null;
      lon: number | null;
    }[];
  }>(path.join(G, 'complexes.json'));
  const ov = fs.existsSync(path.join(G, 'complex-pnu-overrides.json'))
    ? readJson<{ overrides: { complex_id: string; pnu?: string; originId?: string | null }[] }>(
        path.join(G, 'complex-pnu-overrides.json'),
      ).overrides
    : [];
  const origin = readJson<{
    features: {
      properties: {
        id: string;
        apt_seq: string | null;
        pnus: string[];
        lat: number | null;
        lon: number | null;
        bjd_code: string | null;
      };
    }[];
  }>(path.join(ROOT, 'public', 'data', 'map', 'layers', 'apartments.geojson')).features.map(
    (f) => f.properties,
  );
  const apts = applyPnuOverrides(
    cx.complexes.map((c) => ({
      complex_id: c.complex_id,
      name: c.name,
      bjd_code: c.bjd_code,
      pnu: c.pnu,
      apt_seqs: c.apt_seqs,
      lat: c.lat,
      lon: c.lon,
    })),
    ov,
  );
  const oc = readJson<{
    complexes: (Parameters<typeof officetelDisplayName>[0] & {
      officetel_id: string;
      bjd_code: string;
      pnu?: string | null;
    })[];
  }>(path.join(G, 'officetels-complexes.json'));
  const ob = readJson<{ buildings: { pnu: string; lat: number | null; lon: number | null }[] }>(
    path.join(G, 'officetels.json'),
  );
  const offi = officetelCoords(
    oc.complexes.map((o) => ({
      officetel_id: o.officetel_id,
      name: officetelDisplayName(o),
      bjd_code: o.bjd_code,
      pnu: o.pnu ?? null,
    })),
    ob.buildings,
  );
  const join = joinComplexes(origin, apts, offi, () => 'other', forcedLinks(ov));

  let overlapN = 0;
  const rows = join.points
    .map((p) => {
      const r = complexEducation(p, facilities);
      if (r.zoneOverlap > 1) overlapN++;
      return r.row;
    })
    .sort((a, b) => a.id.localeCompare(b.id));
  excluded.complexes_in_two_or_more_zones = overlapN;
  if (academyCompare) {
    const c = academyCompare;
    console.log(
      `학원 비교: 강남구 1순위(서울시) ${c.seoulGnTotal}곳 · 2순위(상가정보 6개 분류) ${c.sdscGn}곳 · 사용 ${c.choice.use}`,
    );
    const names = ['은마', '도곡렉슬', '래미안대치팰리스', '압구정현대', '개포래미안포레스트'];
    for (const nm of names) {
      const p = join.points.find((x) => x.name.replace(/\s|아파트/g, '').includes(nm));
      if (!p) {
        console.log(`  ${nm}: 단지 위치 없음`);
        continue;
      }
      const at = { lon: p.lon, lat: p.lat };
      const n1 = countWithin(at, c.seoulPts, 1000);
      const n2 = countWithin(at, c.sdscAll, 1000);
      console.log(`  ${p.name}: 1km 학원 1순위 ${n1}곳 · 2순위 ${n2}곳`);
    }
  }
  const no_location = join.noLocation
    .map((n) => ({ id: n.complexId, asset: n.assetType, bjd_code: n.bjd }))
    .sort((a, b) => a.id.localeCompare(b.id));

  const file: ComplexEducationFile = {
    generated_at: new Date().toISOString(),
    sources: {
      schools: schoolsSrc,
      zones: zonesSrc,
      academies: acSrc,
      libraries: libSrc,
      daycare: daycareSrc,
      kindergarten: kinderSrc,
    },
    counts: {
      schools: elem.length + middle.length,
      elem_schools: elem.length,
      middle_schools: middle.length,
      zones: zones?.length ?? 0,
      academies: academies.length,
      libraries: libraries.length,
      daycare: null,
      kindergarten: null,
    },
    excluded,
    params: {
      buffer_m: STUDY_BUFFER_M,
      academy_radii_m: [...ACADEMY_RADII_M],
      childcare_radius_m: CHILDCARE_RADIUS_M,
    },
    complexes: rows,
    no_location,
    dong_education: dongEducation(dongs as never, facilities),
    zones_file: zones ? 'gangnam/school-zones.geojson' : null,
  };

  // 표시용 통학구역: 강남구와 겹치거나 단지가 들어간 구역
  const usedZoneIds = new Set<string>();
  if (zones)
    for (const p of join.points) {
      const z = zones.find(
        (q) =>
          p.lon >= q.bbox[0] &&
          p.lon <= q.bbox[2] &&
          p.lat >= q.bbox[1] &&
          p.lat <= q.bbox[3] &&
          pointInFeature([p.lon, p.lat], q.feature),
      );
      if (z) usedZoneIds.add(z.zone_id);
    }
  const touchesGangnam = (z: Zone) =>
    z.feature.geometry.coordinates.some((poly) =>
      poly[0]!.some(([x, y]) => pointInFeature([x!, y!], gangnam)),
    );
  const zoneFc = {
    type: 'FeatureCollection' as const,
    features: (zones ?? [])
      .filter((z) => usedZoneIds.has(z.zone_id) || touchesGangnam(z))
      .sort((a, b) => a.zone_id.localeCompare(b.zone_id))
      .map((z): Feature<MultiPolygon, { zone_id: string; name: string; school_ids: string[] }> => ({
        type: 'Feature',
        properties: { zone_id: z.zone_id, name: z.name, school_ids: z.school_ids },
        geometry: {
          type: 'MultiPolygon',
          coordinates: z.feature.geometry.coordinates.map((poly) =>
            poly.map((r) =>
              simplifyRing(r, ZONE_SIMPLIFY_M).map(([x, y]) => [round6(x!), round6(y!)]),
            ),
          ),
        },
      })),
  };

  const content = JSON.stringify(file) + '\n';
  const zContent = JSON.stringify(zoneFc) + '\n';
  const outputs = [{ file: EDUCATION_PATH, content }];
  if (zones) outputs.push({ file: ZONES_PATH, content: zContent });
  commitOutputs(outputs, () => {
    const errs: string[] = [];
    const p = ComplexEducationFileSchema.safeParse(file);
    if (!p.success)
      errs.push(...p.error.issues.slice(0, 5).map((i) => `${i.path.join('.')}: ${i.message}`));
    const gz = gzipSync(Buffer.from(content), { level: 9 }).length;
    if (gz > EDUCATION_GZIP_MAX)
      errs.push(`complex-education gzip ${(gz / 1024).toFixed(1)}KB > 60KB`);
    if (zones) {
      const zp = SchoolZonesFileSchema.safeParse(zoneFc);
      if (!zp.success) errs.push(`school-zones: ${zp.error.issues[0]?.message}`);
      const zg = gzipSync(Buffer.from(zContent), { level: 9 }).length;
      if (zg > ZONES_GZIP_MAX) errs.push(`school-zones gzip ${(zg / 1024).toFixed(1)}KB > 150KB`);
    }
    errs.push(...scanDescriptionFields(file).map((h) => `쓰면 안 되는 말 ${h}`));
    if (/geocod|지오코[딩더]/i.test(content)) errs.push('지오코더 흔적');
    return errs;
  });

  const gz = (s: string) => (gzipSync(Buffer.from(s), { level: 9 }).length / 1024).toFixed(1);
  const byAsset = (a: string) => rows.filter((r) => r.asset === a).length;
  console.log(
    `학교 초 ${elem.length}·중 ${middle.length} · 학원 ${academies.length} · 도서관 ${libraries.length} · 통학구역 ${zones?.length ?? 0}(서울 ${zr.seoul}, 학교 연계 없음 ${zr.noLink})`,
  );
  console.log(
    `단지 위치 있음 아파트 ${byAsset('apartment')}·오피스텔 ${byAsset('officetel')}, 위치 없음 ${no_location.length}, 통학구역 판정 ${rows.filter((r) => r.elem.zone_basis === 'school_zone').length}, 두 구역 이상 ${overlapN}`,
  );
  console.log(
    `→ ${path.relative(ROOT, EDUCATION_PATH)} ${(content.length / 1024).toFixed(1)}KB, gzip ${gz(content)}KB (목표 60KB)`,
  );
  if (zones)
    console.log(
      `→ ${path.relative(ROOT, ZONES_PATH)} 구역 ${zoneFc.features.length}개 ${(zContent.length / 1024).toFixed(1)}KB, gzip ${gz(zContent)}KB`,
    );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    main();
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  }
}
