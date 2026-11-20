/**
 * P34 B-3 건축물대장 캐시 + GIS건물통합정보 속성 → 화면용 파일(네트워크 없음): npm run build:register
 *   public/data/gangnam/complex-buildings.json  단지 대표 사용승인일·동별 높이·층수·세대수
 *   public/data/gangnam/complex-units.json      평형대별 전용·공급면적·호 수(건축물대장 전유공용면적에서만)
 * 건축물대장을 받지 못했으면(키 미등록 등) register.status 'unavailable'로 남기고, 날짜는 GIS건물통합정보 → 단지 정보 → 건축연도 순서로 채운다.
 * 원자료 이상 값·단지 정보와 1년 넘게 다른 단지는 출력만 한다(B-4·B-5).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../lib/env';
import { derivedFile, relPath, todayKst, writeJsonAtomic } from '../gangnam/common';
import { ComplexBuildingsFileSchema, ComplexUnitsFileSchema, type ComplexBuildingsFile, type ComplexUnitsFile } from '../../src/data/buildings';
import { cacheFetchedAt, fileCache, readAllPages } from './cache';
import { SUPPLY_METHOD, complexBuildingsOf, complexUnitsOf, registerAnomalies, type GisBuildingAttr } from './compute';
import { HUB_OPS, HUB_SOURCE, checkTitleFields, parseExpos, parseTitle, type ExposRow, type TitleRow } from './hub';
import { allPnus, readTargets } from './targets';

const PUB = path.join(ROOT, 'public', 'data', 'gangnam');
export const COMPLEX_BUILDINGS = path.join(PUB, 'complex-buildings.json');
export const COMPLEX_UNITS = path.join(PUB, 'complex-units.json');
/** scripts/buildings/build.ts가 만드는 강남구 건물 속성(도형 없음) */
export const GIS_ATTRS = derivedFile('gis-building-attrs.json');

export interface GisAttrsFile {
  base_date: string;
  source: { title: string; url: string };
  buildings: GisBuildingAttr[];
}

async function main() {
  const targets = readTargets();
  const pnus = allPnus(targets);
  const cache = fileCache();
  const titles = new Map<string, TitleRow[]>();
  const expos = new Map<string, ExposRow[]>();
  let fetched = 0;
  let lastFetched = '';
  for (const pnu of pnus) {
    const t = readAllPages(cache, pnu, HUB_OPS.title);
    if (!t) continue;
    const missing = checkTitleFields(t);
    if (missing.length) throw new Error(`건축물대장 표제부 응답에 ${missing.join(', ')} 필드가 없어요(활용가이드와 다름, hub.ts TITLE_FIELDS 확인)`);
    fetched++;
    titles.set(pnu, t.map(parseTitle));
    const e = readAllPages(cache, pnu, HUB_OPS.expos);
    if (e) expos.set(pnu, e.map(parseExpos));
    const at = cacheFetchedAt(cache, pnu, HUB_OPS.title);
    if (at && at > lastFetched) lastFetched = at;
  }
  const regStatus: ComplexBuildingsFile['register'] = {
    status: fetched === 0 ? 'unavailable' : fetched < pnus.length ? 'partial' : 'ok',
    reason:
      fetched === 0
        ? '건축HUB 건축물대장 서비스에 서비스키가 등록되지 않아 받지 못했어요(2026-11-21 사전 점검, docs/plan/P34-precheck.md)'
        : fetched < pnus.length
          ? `PNU ${pnus.length - fetched}개를 아직 받지 못했어요(npm run fetch:register로 이어 받기)`
          : null,
    targetPnus: pnus.length,
    fetchedPnus: fetched,
  };

  const gisFile = fs.existsSync(GIS_ATTRS) ? (JSON.parse(fs.readFileSync(GIS_ATTRS, 'utf8')) as GisAttrsFile) : null;
  const gis = new Map<string, GisBuildingAttr[]>();
  for (const b of gisFile?.buildings ?? []) {
    const a = gis.get(b.pnu) ?? [];
    a.push(b);
    gis.set(b.pnu, a);
  }
  const today = todayKst();
  const complexesFile = JSON.parse(fs.readFileSync(path.join(PUB, 'complexes.json'), 'utf8')) as { generated_at: string };
  const asOf = {
    register: lastFetched ? lastFetched.slice(0, 10) : undefined,
    gis_building: gisFile?.base_date,
    kapt: complexesFile.generated_at.slice(0, 10),
    build_year: complexesFile.generated_at.slice(0, 10),
  };
  const registerOps = [HUB_OPS.title, HUB_OPS.expos];
  const withStale = targets.map((t) => complexBuildingsOf(t, { titles: fetched ? titles : null, gis: gisFile ? gis : null, asOf, registerOps }));
  const rows = withStale.map((r) => {
    const out: Omit<typeof r, 'staleGis'> & { staleGis?: number } = { ...r };
    delete out.staleGis;
    return out;
  });
  const staleRows = withStale.filter((r) => r.staleGis > 0);
  const counts: Record<string, number> = { complexes: rows.length, apartments: 0, officetels: 0 };
  counts.gis_stale_complexes = staleRows.length;
  counts.gis_stale_buildings = staleRows.reduce((s, r) => s + r.staleGis, 0);
  for (const r of rows) {
    counts[r.assetType === 'apartment' ? 'apartments' : 'officetels']!++;
    counts[`basis_${r.dateBasis}`] = (counts[`basis_${r.dateBasis}`] ?? 0) + 1;
    if (r.approvedRange) counts.with_range = (counts.with_range ?? 0) + 1;
    if (r.otherDate) counts.date_mismatch_kapt = (counts.date_mismatch_kapt ?? 0) + 1;
    if (r.buildings.some((b) => b.heightM !== null && b.heightM > 0)) counts.with_height = (counts.with_height ?? 0) + 1;
    if (r.buildings.some((b) => b.groundFloors !== null && b.groundFloors > 0)) counts.with_floors = (counts.with_floors ?? 0) + 1;
  }
  // 이 파일 나이 계산 기준일: 가장 많이 쓴 근거의 기준일
  const fileAsOf = (fetched ? asOf.register : asOf.gis_building) ?? asOf.kapt;
  const sources = [
    { title: HUB_SOURCE.title, url: HUB_SOURCE.url, fetched_at: asOf.register ?? today },
    ...(gisFile ? [{ title: gisFile.source.title, url: gisFile.source.url, fetched_at: gisFile.base_date }] : []),
    { title: '국토교통부 공동주택 단지 정보(사용승인일)·실거래 건축연도(complexes.json)', url: 'https://www.data.go.kr/data/15058453/openapi.do', fetched_at: asOf.kapt },
  ];
  const buildingsOut: ComplexBuildingsFile = { generated_at: new Date().toISOString(), sources, as_of: fileAsOf, register: regStatus, counts, complexes: rows };
  const unitRows = fetched
    ? targets.map((t) => complexUnitsOf(t, expos, asOf.register ?? today)).filter((x): x is NonNullable<typeof x> => x !== null)
    : [];
  const unitsOut: ComplexUnitsFile = {
    generated_at: buildingsOut.generated_at,
    sources: [{ title: HUB_SOURCE.title, url: HUB_SOURCE.url, fetched_at: asOf.register ?? today }],
    register: regStatus,
    supply_method: SUPPLY_METHOD,
    complexes: unitRows,
  };
  writeJsonAtomic(
    [
      { file: COMPLEX_BUILDINGS, data: buildingsOut },
      { file: COMPLEX_UNITS, data: unitsOut },
    ],
    (parsed) => {
      const errs: string[] = [];
      const a = ComplexBuildingsFileSchema.safeParse(parsed.get(COMPLEX_BUILDINGS));
      if (!a.success) errs.push(`complex-buildings.json 형식: ${a.error.issues[0]?.message}`);
      const b = ComplexUnitsFileSchema.safeParse(parsed.get(COMPLEX_UNITS));
      if (!b.success) errs.push(`complex-units.json 형식: ${b.error.issues[0]?.message}`);
      return errs;
    },
  );

  const pct = (n: number | undefined) => `${n ?? 0}/${rows.length} (${(((n ?? 0) / rows.length) * 100).toFixed(1)}%)`;
  console.log(`건축물대장: ${regStatus.status} — 받은 PNU ${fetched}/${pnus.length}${regStatus.reason ? ` (${regStatus.reason})` : ''}`);
  console.log(
    `단지 ${rows.length}곳(아파트 ${counts.apartments}·오피스텔 ${counts.officetels}) · 날짜 근거 대장 ${counts.basis_register ?? 0} · GIS ${counts.basis_gis_building ?? 0} · 단지 정보 ${counts.basis_kapt ?? 0} · 건축연도 ${counts.basis_build_year ?? 0} · 없음 ${counts.basis_none ?? 0}`,
  );
  console.log(`날짜 채움 ${pct(rows.length - (counts.basis_none ?? 0))} · 높이 ${pct(counts.with_height)} · 층수 ${pct(counts.with_floors)} · 동마다 날짜 다름 ${counts.with_range ?? 0} · 평형 구성 ${unitRows.length}/${rows.length}`);
  console.log(`GIS 철거 전 건물로 보이는 행(다른 자료 준공 연도보다 1년 넘게 이름, 대체 근거에서 뺌): 단지 ${staleRows.length}곳 · 건물 ${counts.gis_stale_buildings}개`);
  for (const r of staleRows.slice(0, 5)) {
    const t = targets.find((x) => x.complexId === r.complexId)!;
    console.log(`  ${t.name}: 뺀 건물 ${r.staleGis}개, 대표 ${r.dateBasis} ${r.approvedDate ?? r.approvedYear}`);
  }
  console.log(`단지 정보 사용승인일과 1년 넘게 다름: ${counts.date_mismatch_kapt ?? 0}곳`);
  for (const r of rows.filter((x) => x.otherDate).slice(0, 10)) {
    const t = targets.find((x) => x.complexId === r.complexId);
    console.log(`  ${t?.name ?? r.complexId}: ${r.dateBasis} ${r.approvedDate} / 단지 정보 ${r.otherDate!.date}`);
  }
  if (fetched) {
    const an = registerAnomalies(targets, titles);
    console.log(`원자료 이상: 날짜 없음 ${an.noDate} · 날짜 형식 오류 ${an.badDate} · 높이 0 ${an.zeroHeight} · 층수 0 ${an.zeroFloors} · 동 이름 중복 ${an.dupDongName}`);
    for (const s of an.samples) console.log(`  [${s.kind}] ${s.complexId} ${s.pnu} ${s.dongName}: ${s.value}`);
  }
  console.log(`→ ${relPath(COMPLEX_BUILDINGS)}, ${relPath(COMPLEX_UNITS)}`);
}

const invokedDirectly = process.argv[1] !== undefined && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  });
}
