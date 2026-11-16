/**
 * P17 B-1 교육 시설 원자료 → 공통 점 형식(순수 함수). fetch:education·build:education·테스트가 같이 쓴다.
 * 좌표는 원자료에 있는 값만 쓴다(브이월드 지오코더로 만들지 않는다 — 저장 금지 조건).
 */
import type { Feature, MultiPolygon, Polygon } from 'geojson';
import { distanceToBoundaryM, pointInFeature } from '../../src/features/map/map/focus';

/** 조사 범위: 강남구 + 경계에서 1.5km 안(경계 근처 단지의 가까운 시설이 옆 구에 있을 수 있음) */
export const STUDY_BUFFER_M = 1500;
/** 학원 반경(개수) */
export const ACADEMY_RADII_M = [500, 1000] as const;
/** 어린이집·유치원 반경 */
export const CHILDCARE_RADIUS_M = 500;

/**
 * 학원으로 셀 상가(상권)정보 소분류. 지도 스냅샷 편의시설 '학원' 분류(원본 seed/poi_categories.yaml)와 같은 6개 코드.
 * 교과·외국어·예체능(태권도·음악·미술)·컴퓨터. 요가·운전·직업훈련 등은 넣지 않는다.
 */
export const ACADEMY_CODES: Readonly<Record<string, string>> = {
  P10501: '입시·교과학원',
  P10601: '태권도/무술학원',
  P10609: '음악학원',
  P10611: '미술학원',
  P10615: '외국어학원',
  P10627: '컴퓨터 학원',
};
/** 위 소분류의 중분류(조회 필터) */
export const ACADEMY_MIDDLE_CODES = ['P105', 'P106'] as const;

/**
 * 학원 조회 시군구: 강남구 + 강남구 경계에서 1.5km 안에 들 수 있는 이웃 시군구. 범위 밖 점은 build에서 거른다.
 * 서초·송파·성동·광진·용산(한강 건너)·성남 수정·분당.
 */
export const ACADEMY_SGG: readonly { code: string; name: string }[] = [
  { code: '11680', name: '서울 강남구' },
  { code: '11650', name: '서울 서초구' },
  { code: '11710', name: '서울 송파구' },
  { code: '11200', name: '서울 성동구' },
  { code: '11215', name: '서울 광진구' },
  { code: '11170', name: '서울 용산구' },
  { code: '41131', name: '경기 성남시 수정구' },
  { code: '41135', name: '경기 성남시 분당구' },
];

export type Area = Feature<Polygon | MultiPolygon> | Polygon | MultiPolygon;

/** 점이 강남구 안이거나 경계에서 bufferM 안이면 참 */
export function inStudyArea(
  lon: number,
  lat: number,
  gangnam: Area,
  bufferM: number = STUDY_BUFFER_M,
): boolean {
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return false;
  // 빠른 거르기: 강남구 대략 범위 + 여유(약 3km)
  if (lat < 37.42 || lat > 37.57 || lon < 126.98 || lon > 127.17) return false;
  const pt: [number, number] = [lon, lat];
  return (
    pointInFeature(pt, gangnam as never) || distanceToBoundaryM(pt, gangnam as never) <= bufferM
  );
}

const num = (v: unknown): number | null => {
  if (v === null || v === undefined) return null;
  const n = typeof v === 'number' ? v : Number(String(v).trim());
  return Number.isFinite(n) && String(v).trim() !== '' ? n : null;
};
const str = (v: unknown): string => (v === null || v === undefined ? '' : String(v).trim());

// ── 학교(전국초중등학교위치표준데이터) ─────────────────────────

export type SchoolLevel = '초등학교' | '중학교' | '고등학교';
export interface SchoolPoint {
  id: string;
  name: string;
  level: SchoolLevel;
  lon: number;
  lat: number;
  as_of: string | null;
}

/** 표준데이터 행(한글 열 이름 기준). 운영 상태 '운영'인 초·중학교만, 좌표 없는 행은 뺀다 */
export function parseSchools(rows: readonly Record<string, unknown>[]): {
  schools: SchoolPoint[];
  excluded: { not_operating: number; no_coord: number; other_level: number };
} {
  const excluded = { not_operating: 0, no_coord: 0, other_level: 0 };
  const schools: SchoolPoint[] = [];
  for (const r of rows) {
    const level = str(r['학교급구분']);
    if (level !== '초등학교' && level !== '중학교') {
      excluded.other_level++;
      continue;
    }
    if (str(r['운영상태']) !== '운영') {
      excluded.not_operating++;
      continue;
    }
    const lat = num(r['위도']);
    const lon = num(r['경도']);
    if (lat === null || lon === null) {
      excluded.no_coord++;
      continue;
    }
    schools.push({
      id: str(r['학교ID']),
      name: str(r['학교명']),
      level,
      lon,
      lat,
      as_of: str(r['데이터기준일자']) || null,
    });
  }
  return { schools, excluded };
}

// ── 도서관(전국도서관표준데이터) ─────────────────────────────

export interface LibraryPoint {
  name: string;
  type: string;
  lon: number;
  lat: number;
  as_of: string | null;
}

export function parseLibraries(rows: readonly Record<string, unknown>[]): {
  libraries: LibraryPoint[];
  excluded: { no_coord: number };
} {
  const excluded = { no_coord: 0 };
  const libraries: LibraryPoint[] = [];
  for (const r of rows) {
    const lat = num(r['위도']);
    const lon = num(r['경도']);
    if (lat === null || lon === null || lat === 0 || lon === 0) {
      excluded.no_coord++;
      continue;
    }
    libraries.push({
      name: str(r['도서관명']),
      type: str(r['도서관유형']),
      lon,
      lat,
      as_of: str(r['데이터기준일자']) || null,
    });
  }
  return { libraries, excluded };
}

// ── 학원(소상공인시장진흥공단 상가(상권)정보) ──────────────────

export interface AcademyPoint {
  id: string;
  name: string;
  code: string;
  bjd_code: string | null;
  lon: number;
  lat: number;
}

/** sdsc2 storeListInDong items → 학원 6개 소분류만. 좌표는 원자료 lon·lat(공단 제공) */
export function parseAcademies(items: readonly Record<string, unknown>[]): {
  academies: AcademyPoint[];
  excluded: { other_code: number; no_coord: number; duplicate: number };
} {
  const excluded = { other_code: 0, no_coord: 0, duplicate: 0 };
  const seen = new Set<string>();
  const academies: AcademyPoint[] = [];
  for (const it of items) {
    const code = str(it.indsSclsCd);
    if (!(code in ACADEMY_CODES)) {
      excluded.other_code++;
      continue;
    }
    const id = str(it.bizesId);
    if (seen.has(id)) {
      excluded.duplicate++;
      continue;
    }
    const lat = num(it.lat);
    const lon = num(it.lon);
    if (lat === null || lon === null) {
      excluded.no_coord++;
      continue;
    }
    seen.add(id);
    academies.push({
      id,
      name: str(it.bizesNm),
      code,
      bjd_code: str(it.ldongCd) || null,
      lon,
      lat,
    });
  }
  return { academies, excluded };
}

// ── 통학구역 연계(학구ID → 학교ID) ───────────────────────────

/** 학교학구도연계정보 CSV(헤더 1줄) → 학구ID별 학교ID 목록. 초등학교 행만 */
export function parseZoneLinks(csv: string): Map<string, string[]> {
  const lines = (csv.charCodeAt(0) === 0xfeff ? csv.slice(1) : csv)
    .split(/\r?\n/)
    .filter((l) => l.trim() !== '');
  const head = lines[0]?.split(',') ?? [];
  const iZone = head.indexOf('학구ID');
  const iSchool = head.indexOf('학교ID');
  const iLevel = head.indexOf('학교급구분');
  if (iZone < 0 || iSchool < 0) throw new Error(`연계정보 열을 찾지 못했어요: ${head.join(',')}`);
  const out = new Map<string, string[]>();
  for (const l of lines.slice(1)) {
    const c = l.split(',');
    if (iLevel >= 0 && c[iLevel] !== '초등학교') continue;
    const z = c[iZone]?.trim();
    const s = c[iSchool]?.trim();
    if (!z || !s) continue;
    const list = out.get(z) ?? [];
    if (!list.includes(s)) list.push(s);
    out.set(z, list);
  }
  return out;
}

// ── 데이터셋 페이지의 이용 조건 문구 ──────────────────────────

/** data.go.kr 데이터셋 페이지 HTML의 schema.org license 이름("이용허락범위 제한 없음" 등). 못 찾으면 null */
export function licenseFromPage(html: string): string | null {
  const m = /"license"\s*:\s*\{\s*"name"\s*:\s*"([^"]+)"/.exec(html);
  if (m) return m[1]!;
  const t = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .match(/이용허락범위\s+(공공저작물[^0-9]{0,40}|제한 없음)/);
  return t ? `이용허락범위 ${t[1]!.trim()}` : null;
}

/** data.go.kr DCAT 메타데이터(XML)의 dct:rights("이용허락범위 제한 없음" 등). 못 찾으면 null */
export function rightsFromDcat(xml: string): string | null {
  const m = /<dct:rights[^>]*>([^<]+)</.exec(xml);
  return m ? m[1]!.trim() : null;
}

/** 공공누리 4유형(상업적 이용금지·변경금지)·이용 조건을 확인 못한 자료는 public에 넣지 않는다 */
export function termsAllowPublic(terms: string | null): boolean {
  if (!terms) return false;
  if (/4유형|상업적 이용금지|변경금지/.test(terms)) return false;
  return /제한 없음|1유형/.test(terms);
}

// ── P18 B-2 학원 출처 고르기 ───────────────────────────────

/** 1순위(서울시 학원 교습소정보)로 바꾸는 위치 비율 문턱(강남구 운영 중 학원 중 위치를 붙인 곳) */
export const SEOUL_ACADEMY_SWITCH_RATE = 0.8;

export interface AcademySourceChoice {
  use: 'seoul' | 'sdsc2';
  rate: number | null;
  reason: string;
}

/**
 * 강남구 운영 중 학원 수(total)와 위치를 붙인 수(located)로 출처를 정한다.
 * 비율 ≥ 80%(경계 포함)이면 1순위, 아니면 2순위 유지(사유를 남긴다). 1순위 자료가 없으면 2순위.
 */
export function chooseAcademySource(
  seoul: { total: number; located: number } | null,
): AcademySourceChoice {
  if (!seoul || seoul.total === 0)
    return { use: 'sdsc2', rate: null, reason: '서울시 학원 교습소정보를 받지 않음(키 없음)' };
  const rate = seoul.located / seoul.total;
  const pct = `${(rate * 100).toFixed(1)}%`;
  return rate >= SEOUL_ACADEMY_SWITCH_RATE
    ? { use: 'seoul', rate, reason: `위치를 붙인 비율 ${pct} ≥ 80%라 1순위로 바꿈` }
    : { use: 'sdsc2', rate, reason: `위치를 붙인 비율 ${pct} < 80%라 2순위 유지` };
}
