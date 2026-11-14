/**
 * GIS건물통합정보(SHP) → PNU별 건물 면적 가중 중심점 → WGS84. 순수 함수(파일 읽기는 build-coords.ts).
 *
 * - 좌표계는 .prj의 WKT를 그대로 proj4에 넘긴다(추측하지 않는다). 서울 AL_D010 파일은 EPSG:5186.
 * - 중심점 가중치는 속성 열이 아니라 도형에서 직접 구한 면적(투영 좌표, ㎡)이다.
 * - 같은 PNU에 건물이 여럿이면 전체 면적 가중 중심점 하나. 단지가 여러 필지면 필지 중심점을 다시 면적 가중.
 * - 브이월드 지오코더 결과는 쓰지 않는다(저장 금지 조건). 좌표 출처는 'gis_building' 하나뿐이다.
 */
import proj4 from 'proj4';

/** 강남구 경계 박스(대략). 밖이면 의심 목록 */
export const GANGNAM_BBOX = { latMin: 37.45, latMax: 37.54, lonMin: 127.01, lonMax: 127.13 };

export function outsideGangnam(lat: number | null, lon: number | null): boolean {
  if (lat === null || lon === null) return false;
  const b = GANGNAM_BBOX;
  return lat < b.latMin || lat > b.latMax || lon < b.lonMin || lon > b.lonMax;
}

// ── 좌표계 ───────────────────────────────────────────────────

/** .prj 안의 EPSG 코드(AUTHORITY["EPSG","5186"]). 없으면 null */
export function epsgOfPrj(prj: string): string | null {
  const all = [...prj.matchAll(/AUTHORITY\["EPSG",\s*"?(\d+)"?\]/g)];
  // 마지막 AUTHORITY가 PROJCS 전체의 코드다(앞쪽은 GEOGCS 등 하위 요소)
  return all.length ? all[all.length - 1]![1]! : null;
}

/** .prj WKT → (x, y) → [경도, 위도] */
export function makeToWgs84(prjWkt: string): (x: number, y: number) => [number, number] {
  const conv = proj4(prjWkt.trim(), 'WGS84');
  return (x, y) => {
    const [lon, lat] = conv.forward([x, y]);
    return [lon!, lat!];
  };
}

// ── 도형 ────────────────────────────────────────────────────

export type Ring = [number, number][];

export interface AreaCentroid {
  /** 면적(투영 좌표 단위², EPSG:5186이면 ㎡) */
  area: number;
  cx: number;
  cy: number;
}

/**
 * 폴리곤(여러 고리)의 면적과 면적 중심. 고리마다 부호 있는 면적을 더하므로
 * SHP 규칙(바깥 고리 시계 방향, 구멍 반시계)이면 구멍이 빠진다. 결과 면적은 절댓값.
 */
export function polygonCentroid(rings: readonly Ring[]): AreaCentroid | null {
  const first = rings.find((r) => r.length >= 3)?.[0];
  if (!first) return null;
  // 폴리곤 전체에 원점 하나를 두고 옮겨 계산(큰 좌표값 곱의 반올림 오차 줄이기), 끝에 되돌린다
  const [ox, oy] = first;
  let a2 = 0;
  let cx6 = 0;
  let cy6 = 0;
  for (const ring of rings) {
    const n = ring.length;
    if (n < 3) continue;
    for (let i = 0; i < n; i++) {
      const [x0, y0] = ring[i]!;
      const [x1, y1] = ring[(i + 1) % n]!;
      const ax = x0 - ox;
      const ay = y0 - oy;
      const bx = x1 - ox;
      const by = y1 - oy;
      const cross = ax * by - bx * ay;
      a2 += cross;
      cx6 += (ax + bx) * cross;
      cy6 += (ay + by) * cross;
    }
  }
  if (a2 === 0) return null;
  return { area: Math.abs(a2 / 2), cx: ox + cx6 / (3 * a2), cy: oy + cy6 / (3 * a2) };
}

/** 여러 면적 중심의 면적 가중 평균 */
export function combineCentroids(parts: readonly AreaCentroid[]): AreaCentroid | null {
  let area = 0;
  let sx = 0;
  let sy = 0;
  for (const p of parts) {
    if (!(p.area > 0)) continue;
    area += p.area;
    sx += p.area * p.cx;
    sy += p.area * p.cy;
  }
  return area > 0 ? { area, cx: sx / area, cy: sy / area } : null;
}

// ── PNU 중심점 결과(data-src/derived/pnu-centroids.json) ──────

export interface PnuCentroid {
  pnu: string;
  lat: number;
  lon: number;
  /** 건물 도형 면적 합(㎡). 여러 필지를 합칠 때 가중치 */
  area_m2: number;
  building_count: number;
  source: 'gis_building';
}

/**
 * 여러 PNU 중심점을 면적 가중으로 합친다(단지가 여러 필지일 때). 위경도를 면적 가중 평균한다
 * (강남구 범위에서 투영 좌표로 합칠 때와 차이는 1mm 미만).
 */
export function mergePnuCentroids(
  pnus: readonly string[],
  byPnu: ReadonlyMap<string, PnuCentroid>,
): { lat: number; lon: number; pnus_found: string[]; building_count: number } | null {
  const found = [...new Set(pnus)].map((p) => byPnu.get(p)).filter((c): c is PnuCentroid => !!c);
  if (!found.length) return null;
  const area = found.reduce((s, c) => s + c.area_m2, 0);
  const w = (f: (c: PnuCentroid) => number) =>
    area > 0
      ? found.reduce((s, c) => s + c.area_m2 * f(c), 0) / area
      : found.reduce((s, c) => s + f(c), 0) / found.length;
  return {
    lat: round6(w((c) => c.lat)),
    lon: round6(w((c) => c.lon)),
    pnus_found: found.map((c) => c.pnu),
    building_count: found.reduce((s, c) => s + c.building_count, 0),
  };
}

export const round6 = (x: number) => Math.round(x * 1e6) / 1e6;

// ── SHP·DBF 읽기(필요한 부분만) ──────────────────────────────

/** SHP 레코드 내용(레코드 머리 8바이트 뒤)에서 폴리곤 고리. 폴리곤(5)·폴리곤Z(15)·폴리곤M(25)만, 나머지는 null */
export function readShpPolygon(buf: Buffer, contentOffset: number): Ring[] | null {
  const type = buf.readInt32LE(contentOffset);
  if (type === 0) return null;
  if (type !== 5 && type !== 15 && type !== 25) {
    throw new Error(`폴리곤이 아닌 도형 유형 ${type}`);
  }
  const numParts = buf.readInt32LE(contentOffset + 36);
  const numPoints = buf.readInt32LE(contentOffset + 40);
  const partsAt = contentOffset + 44;
  const pointsAt = partsAt + 4 * numParts;
  const starts: number[] = [];
  for (let i = 0; i < numParts; i++) starts.push(buf.readInt32LE(partsAt + 4 * i));
  const rings: Ring[] = [];
  for (let p = 0; p < numParts; p++) {
    const from = starts[p]!;
    const to = p + 1 < numParts ? starts[p + 1]! : numPoints;
    const ring: Ring = [];
    for (let i = from; i < to; i++) {
      const o = pointsAt + 16 * i;
      ring.push([buf.readDoubleLE(o), buf.readDoubleLE(o + 8)]);
    }
    rings.push(ring);
  }
  return rings;
}

/** SHX → 레코드마다 SHP 안의 레코드 시작 바이트 위치 */
export function readShxOffsets(shx: Buffer): number[] {
  const out: number[] = [];
  for (let o = 100; o + 8 <= shx.length; o += 8) out.push(shx.readInt32BE(o) * 2);
  return out;
}

export interface DbfField {
  name: string;
  type: string;
  length: number;
  /** 레코드 안 시작 위치(삭제 표시 1바이트 포함) */
  offset: number;
}

export interface DbfHeader {
  records: number;
  headerLength: number;
  recordLength: number;
  fields: DbfField[];
}

export function readDbfHeader(head: Buffer): DbfHeader {
  const records = head.readUInt32LE(4);
  const headerLength = head.readUInt16LE(8);
  const recordLength = head.readUInt16LE(10);
  const fields: DbfField[] = [];
  let offset = 1;
  for (let o = 32; o + 32 <= headerLength && head[o] !== 0x0d; o += 32) {
    const name = head.toString('latin1', o, o + 11).replace(/\0.*$/s, '');
    const length = head[o + 16]!;
    fields.push({ name, type: String.fromCharCode(head[o + 11]!), length, offset });
    offset += length;
  }
  return { records, headerLength, recordLength, fields };
}

/** ASCII 열(숫자·지번) 값 하나. 한글 열은 이 함수로 읽지 않는다 */
export function dbfAscii(rec: Buffer, recStart: number, f: DbfField): string {
  return rec.toString('latin1', recStart + f.offset, recStart + f.offset + f.length).trim();
}

/**
 * 건물 레코드 속 PNU(19자리)가 같은 레코드의 법정동 코드(10자리)·지번 문자열과 맞는지.
 * 파일에 열 설명이 없어(A0~A28), 이 일치로 PNU 열임을 데이터에서 확인한다.
 */
export function pnuConsistent(pnu: string, bjd: string, jibun: string): boolean {
  if (!/^\d{19}$/.test(pnu) || pnu.slice(0, 10) !== bjd) return false;
  const m = /^(?:산\s*)?(\d{1,4})(?:-(\d{1,4}))?$/.exec(jibun.trim());
  if (!m) return false;
  return (
    Number(pnu.slice(11, 15)) === Number(m[1]) && Number(pnu.slice(15, 19)) === Number(m[2] ?? 0)
  );
}
