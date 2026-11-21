/**
 * P34 B-3 건축물대장·GIS건물통합정보 → 단지 건물·평형 구성(순수 함수, tests/p34-register-build.test.ts).
 *
 * 대표 사용승인일(0-C 새 결정, D24 잠정): 단지의 동별 사용승인일 중 세대수가 가장 많은 날짜. 같으면 이른 날짜.
 *   세대수가 없는 자료(GIS건물통합정보)는 동 수로 센다. 날짜가 여러 개면 가장 이른·늦은 날짜를 범위로 남긴다.
 * 근거 순서: 건축물대장 → GIS건물통합정보 → 공동주택 단지 정보(사용승인일) → 실거래 건축연도(연도만) → 없음.
 * 공급면적: 같은 호(관리번호·동·호)의 전유면적 합 + 지상 공용 중 주거 공용(주차·기계·전기·관리·근린 등 기타 공용 제외).
 *   그 호에 공용 줄이 없으면 그 호의 공급면적은 계산하지 않는다(null).
 * 원자료 값은 고치지 않는다. 이상한 값(날짜 없음·형식 오류, 높이 0, 층수 0, 같은 동 이름)은 세어서 보고만 한다.
 */
import { AREA_BANDS, OFFICETEL_BANDS, areaBand, officetelBand } from '../../src/engine/areaBand';
import type { BuildingRow, ComplexBuildings, ComplexUnits, DateBasis, UnitBand } from '../../src/data/buildings';
import type { ExposRow, TitleRow } from './hub';
import type { RegisterTarget } from './targets';

/** GIS건물통합정보 건물 한 개(scripts/buildings/build.ts가 만드는 속성) */
export interface GisBuildingAttr {
  pnu: string;
  dongName: string;
  /** 건축물용도코드(5자리) */
  purposeCode: string;
  approvedDate: string | null;
  heightM: number | null;
  groundFloors: number | null;
}

export const SUPPLY_METHOD =
  '같은 호(관리번호·동·호)의 전유면적 합 + 지상 공용 중 주거 공용(용도에 주차·기계·전기·관리·경비·노인·보육·근린·판매가 들어간 기타 공용 제외). 공용 줄이 없는 호는 계산하지 않음';

const NON_RESIDENTIAL_COMMON = /주차|기계|전기|관리|경비|노인|보육|어린이집|근린|판매|상가|창고/;
const PURPOSE: Record<RegisterTarget['assetType'], RegExp> = {
  apartment: /공동주택|아파트/,
  officetel: /오피스텔|업무시설/,
};
/** GIS 건축물용도코드 앞 2자리: 02 공동주택, 14 업무시설 */
const GIS_PURPOSE_PREFIX: Record<RegisterTarget['assetType'], string> = { apartment: '02', officetel: '14' };

export interface DateWeight {
  date: string | null;
  weight: number;
}

/** 대표 날짜: 무게 합이 가장 큰 날짜, 같으면 이른 날짜. 범위는 날짜가 둘 이상일 때만 */
export function representativeDate(rows: readonly DateWeight[]): { date: string | null; range: [string, string] | null } {
  const sum = new Map<string, number>();
  for (const r of rows) if (r.date) sum.set(r.date, (sum.get(r.date) ?? 0) + Math.max(0, r.weight));
  if (!sum.size) return { date: null, range: null };
  const sorted = [...sum].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const dates = [...sum.keys()].sort();
  return { date: sorted[0]![0], range: dates.length > 1 ? [dates[0]!, dates[dates.length - 1]!] : null };
}

function pickByPurpose<T>(rows: readonly T[], match: (r: T) => boolean): T[] {
  const m = rows.filter(match);
  return m.length ? m : [...rows];
}

export function buildingsFromRegister(t: RegisterTarget, titles: ReadonlyMap<string, readonly TitleRow[]>): BuildingRow[] {
  const out: BuildingRow[] = [];
  for (const pnu of t.pnus) {
    const main = (titles.get(pnu) ?? []).filter((r) => r.main);
    for (const r of pickByPurpose(main, (x) => PURPOSE[t.assetType].test(x.purpose)))
      out.push({ dongName: r.dongName, pnu, approvedDate: r.approvedDate, heightM: r.heightM, groundFloors: r.groundFloors, householdCount: r.households });
  }
  return out;
}

/** 단지 하나가 대체 근거로 보는 GIS 건물(PNU마다 단지 용도 건물, 없으면 그 PNU 전부). P36 A-1 대조(diag:stale)도 같은 고르기를 쓴다 */
export function gisRowsForTarget<T extends { purposeCode: string }>(t: RegisterTarget, gis: ReadonlyMap<string, readonly T[]>): { pnu: string; row: T }[] {
  const out: { pnu: string; row: T }[] = [];
  for (const pnu of t.pnus) {
    const rows = gis.get(pnu) ?? [];
    for (const r of pickByPurpose(rows, (x) => x.purposeCode.startsWith(GIS_PURPOSE_PREFIX[t.assetType]))) out.push({ pnu, row: r });
  }
  return out;
}

export function buildingsFromGis(t: RegisterTarget, gis: ReadonlyMap<string, readonly GisBuildingAttr[]>): BuildingRow[] {
  return gisRowsForTarget(t, gis).map(({ pnu, row: r }) => ({
    dongName: r.dongName,
    pnu,
    approvedDate: r.approvedDate,
    heightM: r.heightM,
    groundFloors: r.groundFloors,
    householdCount: null,
  }));
}

const dayNum = (d: string) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10))) / 86_400_000;
/** 두 날짜가 1년(365일) 넘게 다른가 */
export const moreThanYearApart = (a: string, b: string) => Math.abs(dayNum(a) - dayNum(b)) > 365;

export interface BuildInputs {
  titles: ReadonlyMap<string, readonly TitleRow[]> | null;
  gis: ReadonlyMap<string, readonly GisBuildingAttr[]> | null;
  /** 근거별 기준일(건축물대장 받은 날, GIS 파일 기준일, 단지 정보 만든 날) */
  asOf: Partial<Record<DateBasis, string>>;
  /** 건축물대장 작업 이름(출처 표시) */
  registerOps: string[];
}

/** 이 단지의 다른 자료가 말하는 준공 연도(단지 정보 사용승인일 → 실거래 건축연도) */
export function referenceYear(t: RegisterTarget): number | null {
  if (t.kaptApprovedOn && /^\d{4}-\d{2}-\d{2}$/.test(t.kaptApprovedOn)) return Number(t.kaptApprovedOn.slice(0, 4));
  return t.buildYear ?? null;
}

/**
 * GIS건물통합정보에는 재건축으로 철거된 옛 건물이 남아 있는 필지가 있다(예: 2026년 사용승인 단지 PNU에 1984년 건물).
 * 대체 근거로 쓸 때만, 다른 자료의 준공 연도보다 1년 넘게 이른 날짜의 건물은 "철거 전 건물로 보이는 행"으로 뺀다(원자료는 그대로, 건수만 보고).
 */
export function dropStaleGis(rows: readonly BuildingRow[], refYear: number | null): { kept: BuildingRow[]; stale: number } {
  const kept = rows.filter((b) => !isStaleGisDate(b.approvedDate, refYear));
  return { kept, stale: rows.length - kept.length };
}

/**
 * 철거 전 건물로 보이는가(한 곳에서만 정한다 — P34 나이 계산(dropStaleGis)과 P35 3D 건물 파일(stale 표시)이 같이 쓴다).
 * 단지의 다른 자료 준공 연도(refYear)보다 1년 넘게 이른 사용승인일이면 참. 날짜나 기준 연도가 없으면 거짓.
 */
export function isStaleGisDate(approvedDate: string | null, refYear: number | null): boolean {
  if (refYear === null || !approvedDate) return false;
  return Number(approvedDate.slice(0, 4)) < refYear - 1;
}

export function complexBuildingsOf(t: RegisterTarget, inp: BuildInputs): ComplexBuildings & { staleGis: number } {
  const reg = inp.titles ? buildingsFromRegister(t, inp.titles) : [];
  const g = dropStaleGis(inp.gis ? buildingsFromGis(t, inp.gis) : [], referenceYear(t));
  const gis = g.kept;
  const regDated = reg.some((b) => b.approvedDate);
  const gisDated = gis.some((b) => b.approvedDate);
  // 동별 표는 건축물대장이 있으면 대장, 없으면 GIS(높이·층수 미리보기)
  const buildings = reg.length ? reg : gis;
  let basis: DateBasis = 'none';
  let date: string | null = null;
  let range: [string, string] | null = null;
  let year: number | null = null;
  if (regDated || gisDated) {
    const src = regDated ? reg : gis;
    basis = regDated ? 'register' : 'gis_building';
    const r = representativeDate(src.map((b) => ({ date: b.approvedDate, weight: regDated ? (b.householdCount ?? 0) || 1 : 1 })));
    date = r.date;
    range = r.range;
  } else if (t.kaptApprovedOn && /^\d{4}-\d{2}-\d{2}$/.test(t.kaptApprovedOn)) {
    basis = 'kapt';
    date = t.kaptApprovedOn;
  } else if (t.buildYear) {
    basis = 'build_year';
    year = t.buildYear;
  }
  if (date) year = Number(date.slice(0, 4));
  const otherDate =
    date && basis !== 'kapt' && t.kaptApprovedOn && /^\d{4}-\d{2}-\d{2}$/.test(t.kaptApprovedOn) && moreThanYearApart(date, t.kaptApprovedOn)
      ? { basis: 'kapt' as const, date: t.kaptApprovedOn }
      : null;
  const ops = basis === 'register' || reg.length ? inp.registerOps : basis === 'gis_building' || gis.length ? ['GIS건물통합정보'] : [];
  return {
    complexId: t.complexId,
    assetType: t.assetType,
    approvedDate: date,
    approvedYear: year,
    approvedRange: range,
    dateBasis: basis,
    otherDate,
    buildings: buildings.map((b) => ({ ...b, heightM: b.heightM === null ? null : Math.round(b.heightM * 100) / 100 })),
    source: { asOf: inp.asOf[basis] ?? inp.asOf.gis_building ?? inp.asOf.kapt ?? '1970-01-01', operation: ops },
    staleGis: reg.length ? 0 : g.stale,
  };
}

// ── 원자료 이상 값(B-4, 고치지 않고 셈) ─────────────
export interface Anomalies {
  noDate: number;
  badDate: number;
  zeroHeight: number;
  zeroFloors: number;
  dupDongName: number;
  samples: { kind: string; complexId: string; pnu: string; dongName: string; value: string }[];
}

export function registerAnomalies(targets: readonly RegisterTarget[], titles: ReadonlyMap<string, readonly TitleRow[]>): Anomalies {
  const a: Anomalies = { noDate: 0, badDate: 0, zeroHeight: 0, zeroFloors: 0, dupDongName: 0, samples: [] };
  const sample = (kind: string, t: RegisterTarget, pnu: string, r: TitleRow, value: string) => {
    if (a.samples.filter((s) => s.kind === kind).length < 3) a.samples.push({ kind, complexId: t.complexId, pnu, dongName: r.dongName, value });
  };
  for (const t of targets) {
    const seen = new Map<string, number>();
    const firstPnu = t.pnus[0] ?? '';
    for (const pnu of t.pnus)
      for (const r of (titles.get(pnu) ?? []).filter((x) => x.main)) {
        if (!r.approvedRaw) {
          a.noDate++;
          sample('사용승인일 없음', t, pnu, r, '(빈 값)');
        } else if (!r.approvedDate) {
          a.badDate++;
          sample('사용승인일 형식 오류', t, pnu, r, r.approvedRaw);
        }
        if (r.heightM === 0) {
          a.zeroHeight++;
          sample('높이 0', t, pnu, r, '0');
        }
        if (r.groundFloors === 0) {
          a.zeroFloors++;
          sample('층수 0', t, pnu, r, '0');
        }
        seen.set(r.dongName, (seen.get(r.dongName) ?? 0) + 1);
      }
    for (const [name, n] of seen)
      if (n > 1) {
        a.dupDongName += n;
        if (a.samples.filter((s) => s.kind === '동 이름 중복').length < 3)
          a.samples.push({ kind: '동 이름 중복', complexId: t.complexId, pnu: firstPnu, dongName: name || '(빈 값)', value: `${n}개` });
      }
  }
  return a;
}

// ── 평형 구성(B-3 ②) ─────────────
const r2 = (x: number) => Math.round(x * 100) / 100;

export function complexUnitsOf(t: RegisterTarget, expos: ReadonlyMap<string, readonly ExposRow[]>, asOf: string): ComplexUnits | null {
  const units = new Map<string, { exclusive: number; common: number; hasCommon: boolean; residential: boolean }>();
  for (const pnu of t.pnus)
    for (const r of expos.get(pnu) ?? []) {
      if (r.area === null || r.area <= 0) continue;
      const key = `${pnu}|${r.pk}|${r.dongName}|${r.hoName}`;
      const u = units.get(key) ?? { exclusive: 0, common: 0, hasCommon: false, residential: false };
      if (r.exclusive) {
        u.exclusive += r.area;
        if (PURPOSE[t.assetType].test(r.purpose)) u.residential = true;
      } else if (r.above && !NON_RESIDENTIAL_COMMON.test(r.purpose)) {
        u.common += r.area;
        u.hasCommon = true;
      }
      units.set(key, u);
    }
  const all = [...units.values()].filter((u) => u.exclusive > 0);
  if (!all.length) return null;
  const chosen = all.some((u) => u.residential) ? all.filter((u) => u.residential) : all;
  const order: readonly string[] = t.assetType === 'apartment' ? AREA_BANDS : OFFICETEL_BANDS;
  const bandOf = (m2: number): string => (t.assetType === 'apartment' ? areaBand(m2) : officetelBand(m2));
  const by = new Map<string, { ex: number[]; sup: number[] }>();
  for (const u of chosen) {
    const b = bandOf(u.exclusive);
    const e = by.get(b) ?? { ex: [], sup: [] };
    e.ex.push(u.exclusive);
    if (u.hasCommon) e.sup.push(u.exclusive + u.common);
    by.set(b, e);
  }
  const bands: UnitBand[] = [...by]
    .sort(([a], [b]) => order.indexOf(a) - order.indexOf(b))
    .map(([band, e]) => ({
      band,
      exclusiveM2: [r2(Math.min(...e.ex)), r2(Math.max(...e.ex))],
      supplyM2: e.sup.length ? [r2(Math.min(...e.sup)), r2(Math.max(...e.sup))] : null,
      units: e.ex.length,
    }));
  return { complexId: t.complexId, bands, source: { asOf } };
}
