/**
 * P17: A KOSPI 과거 중앙값 기준·원금 배수 표시, B 교육 인프라(원자료 파싱·범위·좌표 처리, 거리·반경·통학구역·위치 없음,
 * 판정 AND·모름·항목별 빠진 수·넓히기·열 기본 보임, 교육 조건 없을 때 기존 숫자 그대로, migrate).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Feature, MultiPolygon } from 'geojson';
import type { EstimateRow } from '../src/data/estimates';
import {
  ComplexEducationFileSchema,
  type ComplexEducation,
  type ComplexEducationFile,
} from '../src/data/education';
import { IndicesFileSchema } from '../src/data/indices';
import { countWithin, haversineM, nearestOf, withinM } from '../src/engine/geoDistance';
import { educationDataOf, judgeEducation, judgeEduItem } from '../src/engine/education';
import {
  assetRows,
  computeRegions,
  dongComplexes,
  dongEducationExcluded,
  type RegionsInput,
} from '../src/engine/regions';
import {
  EDU_ITEMS,
  normalizeEduPrefs,
  prefChipText,
  widerThreshold,
  type EduPref,
} from '../src/config/education';
import {
  educationSummaryLine,
  excludedByKeyText,
  visibleEduColumns,
} from '../src/lib/educationView';
import {
  benchmarkShortName,
  benchmarkSentence,
  indexChoiceBenchmark,
  medianBenchmarkOf,
  medianDescription,
  medianLabel,
  principalMultipleNote,
} from '../src/lib/benchmark';
import { ANALYSIS_STORE_VERSION, migrateAnalysisState } from '../src/store/analysis';
import { forbiddenIn } from '../src/lib/wording';
import {
  ACADEMY_CODES,
  inStudyArea,
  licenseFromPage,
  parseAcademies,
  parseLibraries,
  parseSchools,
  parseZoneLinks,
  rightsFromDcat,
  termsAllowPublic,
} from '../scripts/education/parse';
import {
  complexEducation,
  dongEducation,
  ringsToMultiPolygon,
  zoneAt,
  type Facilities,
  type Zone,
} from '../scripts/education/compute';

const ROOT = path.resolve(__dirname, '..');
const readPublic = (p: string) =>
  JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'data', p), 'utf8'));

// ── A ─────────────────────────────────────────────────────────

describe('P17 A-1 KOSPI 5년 연평균의 과거 중앙값', () => {
  const indices = IndicesFileSchema.parse(readPublic('indices.json'));
  const kospi = indices.series.kospi;
  it('값은 indices.json rolling5.median, years 5·mdd 없음', () => {
    const b = medianBenchmarkOf(indices, 'kospi')!;
    expect(kospi.status).toBe('ok');
    if (kospi.status !== 'ok') return;
    expect(b.rate).toBe(kospi.rolling5!.median);
    expect(b).toMatchObject({
      kind: 'index',
      series: 'kospi',
      years: 5,
      mdd: null,
      basis: 'rolling5_median',
    });
    expect(
      indexChoiceBenchmark(indices, { series: 'kospi', years: 5, basis: 'rolling5_median' })!.rate,
    ).toBe(kospi.rolling5!.median);
    // 기본(basis 없음)은 그대로 cagr
    expect(indexChoiceBenchmark(indices, { series: 'kospi', years: 5 })!.rate).toBe(
      kospi.cagr['5'],
    );
  });
  it('화면 이름·설명 한 줄', () => {
    if (kospi.status !== 'ok') return;
    const span = Math.floor(kospi.months_count / 12);
    expect(medianLabel(kospi)).toBe(`KOSPI 5년 연평균의 과거 중앙값(+5.31%, 지난 ${span}년)`);
    expect(medianDescription(kospi)).toBe(
      `지난 ${span}년 동안 5년 연평균을 한 달씩 옮겨 가며 잰 값의 가운데 값이에요.`,
    );
    expect(
      benchmarkShortName({ kind: 'index', series: 'kospi', years: 5, basis: 'rolling5_median' }),
    ).toBe('KOSPI 과거 중앙값 기준');
    expect(benchmarkSentence(medianBenchmarkOf(indices)!)).toContain('과거 중앙값(+5.31%)');
  });
  it('migrate: 기존 선택(5년·중앙값)은 그대로, 기본 선택은 바뀌지 않음', () => {
    const v6 = {
      opportunity: {
        benchmark: { kind: 'index', series: 'kospi', years: 5, basis: 'rolling5_median' },
      },
      preferences: {},
      favorites: [],
      recent: [],
    };
    const out = migrateAnalysisState(v6, 6) as { opportunity: { benchmark: unknown } };
    expect(out.opportunity.benchmark).toEqual(v6.opportunity.benchmark);
    const v6b = {
      opportunity: { benchmark: { kind: 'index', series: 'kospi', years: 10 } },
      favorites: [],
    };
    expect((migrateAnalysisState(v6b, 6) as typeof v6b).opportunity.benchmark).toEqual({
      kind: 'index',
      series: 'kospi',
      years: 10,
    });
  });
});

describe('P17 A-2 보유기간 총 필요 상승률 100% 넘으면 원금 배수', () => {
  it('352% → 4.52배, 100% 이하·null은 없음, 판단 문구 없음', () => {
    expect(principalMultipleNote(3.52)).toBe('(원금의 4.52배)');
    expect(principalMultipleNote(1.0)).toBeNull();
    expect(principalMultipleNote(0.4)).toBeNull();
    expect(principalMultipleNote(null)).toBeNull();
    expect(forbiddenIn(principalMultipleNote(3.52)!)).toEqual([]);
  });
});

// ── B-1 원자료 ────────────────────────────────────────────────

const gangnam = (readPublic('map/base/gangnam.geojson') as { features: Feature<MultiPolygon>[] })
  .features[0]!;

describe('P17 B-1 원자료 파싱·범위·좌표 처리', () => {
  it('학교: 운영 중인 초·중학교만, 좌표 없는 행·고등학교 제외(건수 기록)', () => {
    const rows = [
      {
        학교ID: 'B1',
        학교명: '서울가초등학교',
        학교급구분: '초등학교',
        운영상태: '운영',
        위도: '37.5',
        경도: '127.05',
        데이터기준일자: '2026-10-01',
      },
      {
        학교ID: 'B2',
        학교명: '나중학교',
        학교급구분: '중학교',
        운영상태: '폐교',
        위도: '37.5',
        경도: '127.05',
      },
      {
        학교ID: 'B3',
        학교명: '다고등학교',
        학교급구분: '고등학교',
        운영상태: '운영',
        위도: '37.5',
        경도: '127.05',
      },
      {
        학교ID: 'B4',
        학교명: '라중학교',
        학교급구분: '중학교',
        운영상태: '운영',
        위도: '',
        경도: '127.05',
      },
    ];
    const r = parseSchools(rows);
    expect(r.schools.map((s) => s.id)).toEqual(['B1']);
    expect(r.schools[0]).toMatchObject({
      level: '초등학교',
      lat: 37.5,
      lon: 127.05,
      as_of: '2026-10-01',
    });
    expect(r.excluded).toEqual({ not_operating: 1, no_coord: 1, other_level: 1 });
  });
  it('도서관: 좌표 있는 행만', () => {
    const r = parseLibraries([
      { 도서관명: '가도서관', 도서관유형: '공공도서관', 위도: '37.49', 경도: '127.07' },
      { 도서관명: '나도서관', 도서관유형: '작은도서관', 위도: '', 경도: '' },
    ]);
    expect(r.libraries.map((l) => l.name)).toEqual(['가도서관']);
    expect(r.excluded.no_coord).toBe(1);
  });
  it('학원: 6개 소분류만, 같은 업소 중복 제거, 좌표는 원자료 lon·lat', () => {
    expect(Object.keys(ACADEMY_CODES)).toHaveLength(6);
    const r = parseAcademies([
      {
        bizesId: 'X1',
        bizesNm: '가학원',
        indsSclsCd: 'P10501',
        lon: 127.05,
        lat: 37.5,
        ldongCd: '1168010600',
      },
      {
        bizesId: 'X1',
        bizesNm: '가학원',
        indsSclsCd: 'P10501',
        lon: 127.05,
        lat: 37.5,
        ldongCd: '1168010600',
      },
      { bizesId: 'X2', bizesNm: '요가', indsSclsCd: 'P10603', lon: 127.05, lat: 37.5 },
      { bizesId: 'X3', bizesNm: '나학원', indsSclsCd: 'P10615', lon: '', lat: '' },
    ]);
    expect(r.academies.map((a) => a.id)).toEqual(['X1']);
    expect(r.excluded).toEqual({ other_code: 1, no_coord: 1, duplicate: 1 });
  });
  it('통학구역 연계: 학구ID → 초등학교 학교ID', () => {
    const m = parseZoneLinks(
      '학구ID,학교ID,학교명,학교급구분\nZ1,B1,가초등학교,초등학교\nZ1,B9,나초등학교,초등학교\nZ2,B5,다중학교,중학교\n',
    );
    expect(m.get('Z1')).toEqual(['B1', 'B9']);
    expect(m.has('Z2')).toBe(false);
  });
  it('조사 범위: 강남구 안 + 경계 1.5km 안만', () => {
    expect(inStudyArea(127.06, 37.5, gangnam)).toBe(true); // 대치동 부근
    expect(inStudyArea(127.01, 37.5, gangnam)).toBe(true); // 서초구(경계에서 약 1.37km)
    expect(inStudyArea(127.005, 37.5, gangnam)).toBe(false); // 서초구(경계에서 약 1.79km)
    expect(inStudyArea(127.06, 37.6, gangnam)).toBe(false);
  });
  it('이용 조건: 페이지 license·DCAT rights 읽기, 4유형·확인 못함은 public에 넣지 않음', () => {
    expect(licenseFromPage('{"license":{"name":"이용허락범위 제한 없음","url":"x"}')).toBe(
      '이용허락범위 제한 없음',
    );
    expect(rightsFromDcat('<dct:rights >이용허락범위 제한 없음</dct:rights>')).toBe(
      '이용허락범위 제한 없음',
    );
    expect(termsAllowPublic('이용허락범위 제한 없음')).toBe(true);
    expect(termsAllowPublic('공공저작물 : 출처표시 (제 1유형)')).toBe(true);
    expect(termsAllowPublic('공공누리 4유형 : 출처표시+상업적 이용금지+변경금지')).toBe(false);
    expect(termsAllowPublic(null)).toBe(false);
  });
  it('지오코더를 쓰지 않는다(교육 스크립트에 지오코딩 API 호출 없음)', () => {
    const dir = path.join(ROOT, 'scripts', 'education');
    for (const f of fs.readdirSync(dir)) {
      const t = fs.readFileSync(path.join(dir, f), 'utf8');
      expect(t, f).not.toMatch(/req\/address|getcoord|getCoord|geocode\(|search\/address/i);
    }
  });
});

// ── B-2 거리·반경·통학구역 ────────────────────────────────────

const school = (id: string, level: '초등학교' | '중학교', lon: number, lat: number) => ({
  id,
  name: `${id}학교`,
  level,
  lon,
  lat,
  as_of: null,
});
/** 위도 차로 정확히 d m 떨어진 점(같은 경도) */
const north = (lat: number, d: number) => lat + (d / (6371008.8 * Math.PI)) * 180;

describe('P17 B-2 거리·가장 가까운 시설·반경', () => {
  it('하버사인: 위도 0.009° 차 = 1,000.76m(손계산 π/180 × 6,371,008.8 × 0.009)', () => {
    const hand = (Math.PI / 180) * 6371008.8 * 0.009;
    expect(hand).toBeCloseTo(1000.756, 2);
    expect(haversineM(127, 37.5, 127, 37.509)).toBeCloseTo(hand, 3);
    expect(Math.round(haversineM(127, 37.5, 127, 37.509))).toBe(1001);
  });
  it('가장 가까운 시설과 정수 m', () => {
    const r = nearestOf({ lon: 127, lat: 37.5 }, [
      { lon: 127, lat: north(37.5, 700), id: 'far' },
      { lon: 127, lat: north(37.5, 250), id: 'near' },
    ]);
    expect(r!.item.id).toBe('near');
    expect(r!.dist_m).toBe(250);
    expect(nearestOf({ lon: 127, lat: 37.5 }, [])).toBeNull();
  });
  it('반경 개수: 정확히 500m는 포함, 500.5m는 밖', () => {
    const at = { lon: 127, lat: 37.5 };
    const pts = [
      { lon: 127, lat: north(37.5, 500) },
      { lon: 127, lat: north(37.5, 500.5) },
      { lon: 127, lat: north(37.5, 10) },
    ];
    expect(countWithin(at, pts, 500)).toBe(2);
    expect(withinM(500, 500)).toBe(true);
  });
});

/** 사각형(경도·위도) 고리. clockwise=true면 SHP 바깥 고리 방향 */
const rect = (
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  clockwise: boolean,
): [number, number][] =>
  clockwise
    ? [
        [x0, y0],
        [x0, y1],
        [x1, y1],
        [x1, y0],
        [x0, y0],
      ]
    : [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1],
        [x0, y0],
      ];

function zoneOf(id: string, rings: [number, number][][], schools: string[]): Zone {
  const mp = ringsToMultiPolygon(rings);
  let a = Infinity,
    b = Infinity,
    c = -Infinity,
    d = -Infinity;
  for (const p of mp)
    for (const r of p)
      for (const [x, y] of r) {
        a = Math.min(a, x!);
        b = Math.min(b, y!);
        c = Math.max(c, x!);
        d = Math.max(d, y!);
      }
  return {
    zone_id: id,
    name: `${id}통학구역`,
    school_ids: schools,
    feature: {
      type: 'Feature',
      properties: {},
      geometry: { type: 'MultiPolygon', coordinates: mp },
    },
    bbox: [a, b, c, d],
  };
}

describe('P17 B-2 통학구역 판정(안·밖·구멍)', () => {
  // 바깥 127.00~127.02 × 37.50~37.52, 구멍 127.008~127.012 × 37.508~37.512
  const z1 = zoneOf(
    'Z1',
    [rect(127.0, 37.5, 127.02, 37.52, true), rect(127.008, 37.508, 127.012, 37.512, false)],
    ['E1'],
  );
  const z2 = zoneOf('Z2', [rect(127.008, 37.508, 127.012, 37.512, true)], ['E2']);
  it('SHP 고리 → 구멍 있는 폴리곤', () => {
    expect(z1.feature.geometry.coordinates).toHaveLength(1);
    expect(z1.feature.geometry.coordinates[0]).toHaveLength(2);
  });
  it('안이면 그 구역, 구멍 안이면 구멍을 채운 다른 구역, 밖이면 없음', () => {
    expect(zoneAt(127.003, 37.503, [z1, z2])!.zone.zone_id).toBe('Z1');
    expect(zoneAt(127.01, 37.51, [z1, z2])!.zone.zone_id).toBe('Z2');
    expect(zoneAt(127.01, 37.51, [z1])).toBeNull();
    expect(zoneAt(127.05, 37.51, [z1, z2])).toBeNull();
  });
  it('단지 행: 통학구역 학교·가장 가까운 학교·학원·도서관, 어린이집 자료 없으면 null', () => {
    const f: Facilities = {
      elem: [
        school('E1', '초등학교', 127.003, north(37.503, 280)),
        school('E9', '초등학교', 127.003, north(37.503, 100)),
      ],
      middle: [school('M1', '중학교', 127.003, north(37.503, 650))],
      schoolById: new Map([['E1', school('E1', '초등학교', 127.003, north(37.503, 280))]]),
      academies: [
        {
          id: 'a',
          name: 'a',
          code: 'P10501',
          bjd_code: null,
          lon: 127.003,
          lat: north(37.503, 499),
        },
        {
          id: 'b',
          name: 'b',
          code: 'P10501',
          bjd_code: null,
          lon: 127.003,
          lat: north(37.503, 900),
        },
      ],
      libraries: [
        {
          name: '가도서관',
          type: '공공도서관',
          lon: 127.003,
          lat: north(37.503, 420),
          as_of: null,
        },
      ],
      zones: [z1, z2],
      daycare: null,
      kindergarten: null,
    };
    const { row } = complexEducation(
      {
        complexId: 'kapt:X',
        assetType: 'apartment',
        bjd: 'D1',
        lon: 127.003,
        lat: 37.503,
        coord: 'origin',
      },
      f,
    );
    expect(row.loc_basis).toBe('origin_point');
    expect(row.elem.zone).toEqual({ school_id: 'E1', name: 'E1학교', dist_m: 280 });
    expect(row.elem.nearest!.school_id).toBe('E9');
    expect(row.elem.zone_basis).toBe('school_zone');
    expect(row.middle.nearest!.dist_m).toBe(650);
    expect(row.academies).toEqual({ r500: 1, r1000: 2, basis: 'point', r1000_fields: { '서울 밖(상가정보)': 2 } });
    expect(row.library.nearest).toEqual({ name: '가도서관', dist_m: 420 });
    expect(row.childcare).toBeNull();
    expect(educationSummaryLine(row)).toBe('초 E1학교 280m(통학구역) · 중 650m · 학원 1km 2곳');
  });
  it('위치 없음(자료에 행 없음)은 모든 항목 모름', () => {
    const v = judgeEducation(undefined, [{ key: 'elementary', threshold: 300 }]);
    expect(v).toMatchObject({ status: 'unknown', unknown: ['elementary'] });
    expect(educationSummaryLine(undefined)).toBe('교육 시설: 위치 없음(판정 안 함)');
  });
  it('dong_education: 동 경계 안 시설 수', () => {
    const dong = {
      type: 'Feature' as const,
      properties: { bjd_code: 'D1', name: '가동' },
      geometry: {
        type: 'Polygon' as const,
        coordinates: [rect(127.0, 37.5, 127.02, 37.52, false)],
      },
    };
    const d = dongEducation([dong], {
      elem: [school('E1', '초등학교', 127.01, 37.51), school('E2', '초등학교', 127.05, 37.51)],
      middle: [school('M1', '중학교', 127.01, 37.505)],
      schoolById: new Map(),
      academies: [
        { id: 'a', name: 'a', code: 'P10501', bjd_code: null, lon: 127.001, lat: 37.501 },
        { id: 'b', name: 'b', code: 'P10501', bjd_code: null, lon: 127.1, lat: 37.501 },
      ],
      libraries: [],
      zones: null,
      daycare: null,
      kindergarten: null,
    });
    expect(d).toEqual([
      {
        bjd_code: 'D1',
        dong_name: '가동',
        elem_schools: 1,
        middle_schools: 1,
        academies: 1,
        libraries: 0,
        daycare: null,
        kindergarten: null,
      },
    ]);
  });
});

// ── B-3 기준 칩·migrate ─────────────────────────────────────

describe('P17 B-3 교육 기준 칩과 migrate', () => {
  it('항목 6개, 기본값은 칩 안(초품아 300·초 500·중 800·학원 100·도서관 800·어린이집 500)', () => {
    expect(EDU_ITEMS.map((i) => [i.key, i.defaultThreshold])).toEqual([
      ['elementary', 300],
      ['elementary_walk', 500],
      ['middle_walk', 800],
      ['academy', 100],
      ['library', 800],
      ['childcare', 500],
    ]);
    for (const i of EDU_ITEMS) expect(i.chips).toContain(i.defaultThreshold);
  });
  it('옛 key 배열 → 기본 기준, 칩에 없는 값은 기본값, 모르는 키·중복 제거', () => {
    expect(normalizeEduPrefs(['elementary', 'academy', 'foo', 'elementary'])).toEqual([
      { key: 'elementary', threshold: 300 },
      { key: 'academy', threshold: 100 },
    ]);
    expect(
      normalizeEduPrefs([
        { key: 'library', threshold: 1000 },
        { key: 'middle_walk', threshold: 777 },
      ]),
    ).toEqual([
      { key: 'library', threshold: 1000 },
      { key: 'middle_walk', threshold: 800 },
    ]);
  });
  it('store v6 → v7: 지금 상태와 최근 분석 스냅샷 모두', () => {
    expect(ANALYSIS_STORE_VERSION).toBe(19); // A09a-2 v19(확인 요청 임시 저장)
    const v6 = {
      preferences: { education: ['elementary', 'library'] },
      favorites: [],
      recent: [{ id: 'r', sections: { preferences: { education: ['academy'] } } }],
    };
    const out = migrateAnalysisState(v6, 6) as {
      preferences: { education: EduPref[] };
      recent: { sections: { preferences: { education: EduPref[] } } }[];
    };
    expect(out.preferences.education).toEqual([
      { key: 'elementary', threshold: 300 },
      { key: 'library', threshold: 800 },
    ]);
    expect(out.recent[0]!.sections.preferences.education).toEqual([
      { key: 'academy', threshold: 100 },
    ]);
  });
  it('조건 줄 칩 문구·한 단계 넓히기(거리는 더 멀리, 학원 수는 더 적게, 끝이면 없음)', () => {
    expect(prefChipText({ key: 'elementary', threshold: 300 })).toBe('초품아 300m');
    expect(prefChipText({ key: 'academy', threshold: 100 })).toBe('학원 100곳');
    expect(widerThreshold({ key: 'elementary', threshold: 300 })).toBe(400);
    expect(widerThreshold({ key: 'elementary', threshold: 400 })).toBeNull();
    expect(widerThreshold({ key: 'academy', threshold: 100 })).toBe(50);
    expect(widerThreshold({ key: 'academy', threshold: 30 })).toBeNull();
  });
});

// ── B-4 S12 판정 ────────────────────────────────────────────

const D1 = '1168010100';
const D2 = '1168010600';
const est = (id: string, mid: number): EstimateRow =>
  ({
    complex_id: id,
    area_band: '30',
    target_area_m2: 84,
    low_man: mid * 0.9,
    mid_man: mid,
    high_man: mid * 1.1,
    grade: 'A',
  }) as EstimateRow;

const eduRow = (
  id: string,
  bjd: string,
  p: { zone?: number | null; elem?: number; middle?: number; ac1000?: number; lib?: number | null },
): ComplexEducation => ({
  id,
  asset: 'apartment',
  bjd_code: bjd,
  loc_basis: 'gis_centroid',
  elem: {
    zone:
      p.zone === null || p.zone === undefined
        ? null
        : { school_id: 'Z', name: '서울가초등학교', dist_m: p.zone },
    nearest: { school_id: 'N', name: '서울나초등학교', dist_m: p.elem ?? 200 },
    zone_basis: p.zone === null || p.zone === undefined ? 'none' : 'school_zone',
  },
  middle: { nearest: { school_id: 'M', name: '다중학교', dist_m: p.middle ?? 600 } },
  academies: { r500: 10, r1000: p.ac1000 ?? 150, basis: 'point' },
  library: { nearest: p.lib === null ? null : { name: '라도서관', dist_m: p.lib ?? 500 } },
  childcare: null,
});

function eduFile(rows: ComplexEducation[]): ComplexEducationFile {
  const src = {
    name: 'x',
    url: null,
    as_of: null,
    terms_note: '이용허락범위 제한 없음',
    status: 'ok' as const,
    reason: null,
    coord_method: null,
  };
  const off = { ...src, status: 'unavailable' as const, reason: '자료 없음' };
  return {
    generated_at: '2026-11-16T00:00:00Z',
    sources: {
      schools: src,
      zones: src,
      academies: src,
      libraries: src,
      daycare: off,
      kindergarten: off,
    },
    counts: {
      schools: 0,
      elem_schools: 0,
      middle_schools: 0,
      zones: 0,
      academies: 0,
      libraries: 0,
      daycare: null,
      kindergarten: null,
    },
    excluded: {},
    params: { buffer_m: 1500, academy_radii_m: [500, 1000], childcare_radius_m: 500 },
    complexes: rows,
    no_location: [],
    dong_education: [],
    zones_file: null,
  };
}

function baseInput(prefs: EduPref[] | null, rows: ComplexEducation[]): RegionsInput {
  return {
    dongs: [
      { bjd_code: D1, dong_name: '역삼동' },
      { bjd_code: D2, dong_name: '대치동' },
    ],
    complexes: [
      { complex_id: 'a', name: '가단지', bjd_code: D1 },
      { complex_id: 'b', name: '나단지', bjd_code: D1 },
      { complex_id: 'c', name: '다단지', bjd_code: D1 },
      { complex_id: 'd', name: '라단지', bjd_code: D1 },
      { complex_id: 'e', name: '마단지', bjd_code: D2 },
    ],
    estimates: [
      est('a', 50000),
      est('b', 60000),
      est('c', 70000),
      est('d', 90000),
      est('e', 55000),
    ],
    rents: [],
    dongChange: [],
    changeWindow: null,
    gosi: null,
    band: '30',
    maxPriceMan: 80000,
    gradeABOnly: false,
    requiredGrowth: null,
    today: '2026-11-16',
    education: prefs ? { prefs, data: educationDataOf(eduFile(rows)) } : null,
  };
}

const ROWS = [
  eduRow('a', D1, { zone: 250, ac1000: 150 }), // 초품아 300 ✓ 학원 100 ✓
  eduRow('b', D1, { zone: 350, ac1000: 150 }), // 초품아 ✗
  eduRow('c', D1, { zone: 250, ac1000: 40 }), // 학원 ✗
  // d: 가격 조건 밖(90000 > 80000), e: 교육 자료 없음(위치 없음)
];

describe('P17 B-4 S12 교육 조건(AND·모름·항목별 빠진 수)', () => {
  const prefs: EduPref[] = [
    { key: 'elementary', threshold: 300 },
    { key: 'academy', threshold: 100 },
  ];
  const x = baseInput(prefs, ROWS);
  const rows = computeRegions(x);
  const r1 = rows.find((r) => r.bjd_code === D1)!;
  const r2 = rows.find((r) => r.bjd_code === D2)!;
  it('모두 만족한 행만 조건 맞음(중심·하한), 빠진 수·항목별 수·모름 수', () => {
    expect(r1.matches.mid_basis).toBe(1);
    expect(r1.matches.low_basis).toBe(1);
    expect(r1.matches.education_excluded).toBe(2);
    expect(r1.matches.education_by_key).toMatchObject({ elementary: 1, academy: 1 });
    expect(r1.matches.education_unknown).toBe(0);
    expect(excludedByKeyText(r1.matches.education_by_key, prefs)).toBe('초품아 1 · 학원 1');
    expect(r2.matches.mid_basis).toBe(0);
    expect(r2.matches.education_unknown).toBe(1);
    expect(r2.matches.education_excluded).toBe(0);
  });
  it('단지 목록·빠진 단지·지도 점(assetRows) 모두 같은 판정', () => {
    expect(dongComplexes(x, D1).map((m) => m.complex_id)).toEqual(['a']);
    expect(dongEducationExcluded(x, D1).map((m) => [m.complex_id, m.education!.failed])).toEqual([
      ['b', ['elementary']],
      ['c', ['academy']],
    ]);
    const ar = new Map(assetRows(x).map((r) => [r.complex_id, r.matches]));
    expect(Object.fromEntries(ar)).toEqual({ a: true, b: false, c: false, d: false, e: false });
  });
  it('초품아: 통학구역이 없으면 가장 가까운 초등학교로 근사', () => {
    const e = eduRow('z', D1, { zone: null, elem: 280 });
    expect(judgeEduItem(e, { key: 'elementary', threshold: 300 })).toBe('pass');
    expect(judgeEduItem(e, { key: 'elementary', threshold: 200 })).toBe('fail');
    // 통학구역 학교가 멀면 가까운 학교가 있어도 빠진다
    const z = eduRow('z', D1, { zone: 900, elem: 100 });
    expect(judgeEduItem(z, { key: 'elementary', threshold: 400 })).toBe('fail');
  });
  it('도서관 1.5km 안 없음은 기준 밖, 어린이집·유치원 자료 없음은 모름', () => {
    const e = eduRow('z', D1, { lib: null });
    expect(judgeEduItem(e, { key: 'library', threshold: 1000 })).toBe('fail');
    expect(
      judgeEduItem(e, { key: 'childcare', threshold: 500 }, educationDataOf(eduFile([e]))),
    ).toBe('unknown');
  });
  it('교육 조건이 없으면(또는 항목이 비면) 숫자가 그대로(회귀)', () => {
    const none = computeRegions(baseInput(null, ROWS));
    const empty = computeRegions(baseInput([], ROWS));
    expect(empty).toEqual(none);
    const n1 = none.find((r) => r.bjd_code === D1)!;
    expect(n1.matches.mid_basis).toBe(3);
    expect(n1.matches.education_excluded).toBe(0);
    expect(dongComplexes(baseInput(null, ROWS), D1).every((m) => m.education === null)).toBe(true);
  });
  it('열 기본 보임: 고른 교육 항목의 열만, 저장한 선택이 있으면 그대로', () => {
    expect(visibleEduColumns(undefined, prefs)).toEqual(['elem', 'academy']);
    expect(visibleEduColumns(undefined, [])).toEqual([]);
    expect(visibleEduColumns(['library'], prefs)).toEqual(['library']);
  });
});

// ── 실제 자료 ───────────────────────────────────────────────

describe('P17 complex-education.json(실제 자료)', () => {
  const file = ComplexEducationFileSchema.parse(readPublic('gangnam/complex-education.json'));
  it('스키마·출처 상태: 학교·통학구역·학원·도서관 ok, 어린이집·유치원 unavailable(사유 있음)', () => {
    for (const k of ['schools', 'zones', 'academies', 'libraries'] as const)
      expect(file.sources[k].status, k).toBe('ok');
    for (const k of ['daycare', 'kindergarten'] as const) {
      expect(file.sources[k].status).toBe('unavailable');
      expect(file.sources[k].reason).toBeTruthy();
    }
    expect(file.complexes.every((c) => c.childcare === null)).toBe(true);
  });
  it('위치 있는 단지 + 위치 없음 = 아파트·오피스텔 전체, 겹침 없음', () => {
    const apts = readPublic('gangnam/complexes.json').complexes.length;
    const offi = readPublic('gangnam/officetels-complexes.json').complexes.length;
    const ids = new Set([...file.complexes.map((c) => c.id), ...file.no_location.map((c) => c.id)]);
    expect(ids.size).toBe(apts + offi);
    expect(file.complexes.length + file.no_location.length).toBe(apts + offi);
  });
  it('점수·순위 키 없음, 쓰면 안 되는 말 없음', () => {
    const t = JSON.stringify(file);
    expect(t).not.toMatch(/"(score|rank)"/);
    for (const w of ['학군 좋은', '명문', '선호 학군', '교육 특구', '추천'])
      expect(t).not.toContain(w);
  });
});
