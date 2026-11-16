/**
 * P18 C-2 중개사무소 원자료(서울 열린데이터광장 '서울시 부동산 중개업소 정보' OA-23037, 서비스 aiBrkpg) → 화면용 행.
 * 순수 함수(파일·네트워크 없음). fetch.ts·build.ts·테스트가 같이 쓴다.
 *
 * 남기는 것: 공식 공개 자료의 등록 정보(사무소명·등록번호·대표자·전화·주소·상태)와 원자료 좌표뿐.
 * 영업 중이 아닌 곳·행정처분 기간 중인 곳·강남구 밖·주소 없음은 빼고 건수만 센다.
 * 좌표는 원자료 X·Y(UTM-K, GRS80)를 WGS84로 바꾼 값만 쓴다. 지오코더로 만들지 않는다.
 */
import { utmkToWgs84 } from '../lib/utmk';

export const BROKER_SGG = '11680';
/** 원자료 필드 이름(aiBrkpg, 2026-11-16 실제 응답) */
export const BROKER_FIELDS = {
  sysRegNo: 'SYS_REG_NO',
  sgg: 'SGG_CD',
  bjd: 'STDG_CD',
  sggName: 'CGG_CD',
  dongName: 'LGL_DONG_NM',
  lotSe: 'LOTNO_SE',
  mno: 'MNO',
  sno: 'SNO',
  address: 'ADDR',
  regNo: 'REST_BRKR_INFO',
  repName: 'MDT_BSNS_NM',
  name: 'BZMN_CONM',
  phone: 'TELNO',
  status: 'STTS_SE',
  x: 'X',
  y: 'Y',
} as const;
/** 영업 중으로 보는 상태 값(그 밖은 모두 제외, 상태별 건수) */
export const OPEN_STATUS = '영업중';
/**
 * 행정처분 기간 필드. aiBrkpg 응답에는 없다(2026-11-16 필드 21개 확인). 다른 출처로 바뀌면 이 이름을 채운다.
 * 시작일 ≤ 기준일 ≤ 종료일(양 끝 포함)이면 제외한다(inDisposition).
 */
export const DISPOSITION_FIELDS: { start: string; end: string } | null = null;

export interface BrokerRow {
  id: string;
  name: string;
  reg_no: string;
  rep_name: string | null;
  phone: string | null;
  address: string;
  bjd_code: string;
  pnu: string | null;
  lon: number | null;
  lat: number | null;
  status: string;
}

export interface BrokerExcluded {
  not_open: number;
  not_open_by_status: Record<string, number>;
  disposition: number;
  outside_sgg: number;
  no_address: number;
  duplicate_reg_no: number;
}

const str = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim());

/** 'YYYYMMDD' 또는 'YYYY-MM-DD' → 'YYYY-MM-DD'(아니면 null) */
export function ymd(v: unknown): string | null {
  const d = str(v).replace(/[^0-9]/g, '');
  if (!/^\d{8}$/.test(d)) return null;
  return `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
}

/** 행정처분 기간 중인지(시작일·종료일 당일 포함). 날짜가 없으면 false */
export function inDisposition(start: string | null, end: string | null, asOf: string): boolean {
  if (!start) return false;
  if (start > asOf) return false;
  return end === null || asOf <= end;
}

/** 법정동 10자리 + 지번 구분(1 일반·2 산) + 본번·부번 → PNU 19자리. 형식이 맞지 않으면 null */
export function pnuOf(bjd: unknown, lotSe: unknown, mno: unknown, sno: unknown): string | null {
  const b = str(bjd);
  const se = str(lotSe);
  const m = str(mno).replace(/^0+(?=\d)/, '');
  const s = str(sno).replace(/^0+(?=\d)/, '') || '0';
  if (!/^\d{10}$/.test(b) || !/^[12]$/.test(se) || !/^\d{1,4}$/.test(m) || !/^\d{1,4}$/.test(s))
    return null;
  if (Number(m) === 0) return null;
  return `${b}${se}${m.padStart(4, '0')}${s.padStart(4, '0')}`;
}

/**
 * 전화번호 형식만 정리한다(하이픈). 숫자는 바꾸지 않는다(지역번호를 붙이지 않음).
 * 숫자가 없거나 가림 표시('***')면 null. 알 수 없는 자릿수는 원문(앞뒤 공백 제거) 그대로.
 */
export function normalizePhone(v: unknown): string | null {
  const raw = str(v);
  const d = raw.replace(/[^0-9]/g, '');
  if (!d) return null;
  if (d.startsWith('02')) {
    if (d.length === 9) return `02-${d.slice(2, 5)}-${d.slice(5)}`;
    if (d.length === 10) return `02-${d.slice(2, 6)}-${d.slice(6)}`;
  }
  if (/^0\d{2}/.test(d) && !d.startsWith('02')) {
    if (d.length === 10) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
    if (d.length === 11) return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
    if (d.length === 12 && d.startsWith('050')) return `${d.slice(0, 4)}-${d.slice(4, 8)}-${d.slice(8)}`;
  }
  if (/^1[5-9]\d{2}/.test(d) && d.length === 8) return `${d.slice(0, 4)}-${d.slice(4)}`;
  // 지역번호 없는 7·8자리(예: 888-7776): 하이픈만
  if (d.length === 7) return `${d.slice(0, 3)}-${d.slice(3)}`;
  if (d.length === 8) return `${d.slice(0, 4)}-${d.slice(4)}`;
  return raw;
}

/** 원자료 한 행 → 화면 행(제외 판단 전). 주소·등록번호 없으면 null */
export function mapBrokerRow(r: Record<string, unknown>): BrokerRow | null {
  const F = BROKER_FIELDS;
  const address = str(r[F.address]).replace(/\s+/g, ' ').replace(/\s+,/g, ',');
  const regNo = str(r[F.regNo]);
  if (!address || !regNo) return null;
  const at = utmkToWgs84(r[F.x], r[F.y]);
  const rep = str(r[F.repName]);
  return {
    id: regNo,
    name: str(r[F.name]),
    reg_no: regNo,
    rep_name: rep || null,
    phone: normalizePhone(r[F.phone]),
    address,
    bjd_code: str(r[F.bjd]),
    pnu: pnuOf(r[F.bjd], r[F.lotSe], r[F.mno], r[F.sno]),
    lon: at?.lon ?? null,
    lat: at?.lat ?? null,
    status: str(r[F.status]),
  };
}

/** 원자료 전체 → 강남구 영업 중 행 + 제외 건수(asOf: 행정처분 판정 기준일 YYYY-MM-DD) */
export function selectBrokers(
  rows: readonly Record<string, unknown>[],
  asOf: string,
  sgg: string = BROKER_SGG,
): { brokers: BrokerRow[]; excluded: BrokerExcluded } {
  const excluded: BrokerExcluded = {
    not_open: 0,
    not_open_by_status: {},
    disposition: 0,
    outside_sgg: 0,
    no_address: 0,
    duplicate_reg_no: 0,
  };
  const brokers: BrokerRow[] = [];
  const seen = new Set<string>();
  for (const r of rows) {
    // 시군구 코드와 법정동 코드 앞 5자리가 모두 강남구여야 한다(시군구만 강남구이고 법정동은 다른 구인 행이 있다)
    const sggCd = str(r[BROKER_FIELDS.sgg]);
    const bjd = str(r[BROKER_FIELDS.bjd]);
    if (sggCd !== sgg || (bjd && !bjd.startsWith(sgg))) {
      excluded.outside_sgg++;
      continue;
    }
    const status = str(r[BROKER_FIELDS.status]);
    if (status !== OPEN_STATUS) {
      excluded.not_open++;
      const k = status || '(빈 값)';
      excluded.not_open_by_status[k] = (excluded.not_open_by_status[k] ?? 0) + 1;
      continue;
    }
    if (
      DISPOSITION_FIELDS &&
      inDisposition(ymd(r[DISPOSITION_FIELDS.start]), ymd(r[DISPOSITION_FIELDS.end]), asOf)
    ) {
      excluded.disposition++;
      continue;
    }
    const b = mapBrokerRow(r);
    if (!b) {
      excluded.no_address++;
      continue;
    }
    if (seen.has(b.id)) {
      excluded.duplicate_reg_no++;
      continue;
    }
    seen.add(b.id);
    brokers.push(b);
  }
  brokers.sort((a, b) => a.bjd_code.localeCompare(b.bjd_code) || a.name.localeCompare(b.name, 'ko'));
  return { brokers, excluded };
}

// ── 법정동 인접(경계가 닿는 동) ───────────────────────────────

type Ring = number[][];
const M_PER_DEG_LAT = 111_320;

function segDistM(p: number[], a: number[], b: number[], cosLat: number): number {
  const px = p[0]! * cosLat * M_PER_DEG_LAT;
  const py = p[1]! * M_PER_DEG_LAT;
  const ax = a[0]! * cosLat * M_PER_DEG_LAT;
  const ay = a[1]! * M_PER_DEG_LAT;
  const bx = b[0]! * cosLat * M_PER_DEG_LAT;
  const by = b[1]! * M_PER_DEG_LAT;
  const dx = bx - ax;
  const dy = by - ay;
  const L = dx * dx + dy * dy;
  const t = L === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** 두 동 외곽 고리 중 한 쪽 꼭짓점이 다른 쪽 변에서 tolM(기본 5m) 안이면 닿는다 */
export function ringsTouch(a: Ring[], b: Ring[], tolM = 5): boolean {
  const cosLat = Math.cos(((a[0]?.[0]?.[1] ?? 37.5) * Math.PI) / 180);
  const near = (P: Ring[], Q: Ring[]) =>
    P.some((rp) =>
      rp.some((p) =>
        Q.some((rq) => rq.some((q, i) => i > 0 && segDistM(p, rq[i - 1]!, q, cosLat) <= tolM)),
      ),
    );
  return near(a, b) || near(b, a);
}

/** bjd.geojson 특징들 → { bjd_code: 닿는 동 코드[] } */
export function bjdAdjacency(
  features: { properties: { bjd_code: string }; geometry: { type: string; coordinates: unknown } }[],
  tolM = 5,
): Record<string, string[]> {
  const rings = features.map((f) => {
    const g = f.geometry;
    const polys = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates) as Ring[][];
    return { code: f.properties.bjd_code, rings: polys.map((p) => p[0]!).filter(Boolean) };
  });
  const out: Record<string, string[]> = {};
  for (const x of rings) out[x.code] = [];
  for (let i = 0; i < rings.length; i++)
    for (let j = i + 1; j < rings.length; j++)
      if (ringsTouch(rings[i]!.rings, rings[j]!.rings, tolM)) {
        out[rings[i]!.code]!.push(rings[j]!.code);
        out[rings[j]!.code]!.push(rings[i]!.code);
      }
  for (const k of Object.keys(out)) out[k]!.sort();
  return out;
}
