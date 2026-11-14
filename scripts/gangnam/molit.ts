/**
 * 국토교통부 실거래가 API 5종 → 정규화 레코드. 매핑은 이 파일 한 곳에만 둔다. 순수 함수.
 * 응답 필드는 2026-11-14 실제 응답으로 확인했다(CLAUDE.md "데이터 소스").
 *
 *  - 아파트 매매(상세): aptSeq·sggCd·umdCd 있음 → bjd_code = sggCd(5) + umdCd(5)
 *  - 아파트 전월세: aptSeq 있음, umdCd 없음 → umdNm을 gangnam-bjd.yaml로 코드 변환
 *  - 오피스텔 매매·전월세, 분양권전매: umdCd 없음 → umdNm 변환
 *  - 해제: cdealDay(해제사유발생일)가 비어 있지 않으면 cancelled
 */
import crypto from 'node:crypto';
import { formatJibun, parseJibun, pnuOf } from './pnu';

export const MOLIT_BASE = 'https://apis.data.go.kr/1613000';

export const MOLIT_SOURCES = {
  'apt-trade': {
    path: 'RTMSDataSvcAptTradeDev/getRTMSDataSvcAptTradeDev',
    title: '국토교통부_아파트 매매 실거래가 상세 자료',
    page: 'https://www.data.go.kr/data/15126468/openapi.do',
  },
  'apt-rent': {
    path: 'RTMSDataSvcAptRent/getRTMSDataSvcAptRent',
    title: '국토교통부_아파트 전월세 실거래가 자료',
    page: 'https://www.data.go.kr/data/15126474/openapi.do',
  },
  'offi-trade': {
    path: 'RTMSDataSvcOffiTrade/getRTMSDataSvcOffiTrade',
    title: '국토교통부_오피스텔 매매 실거래가 자료',
    page: 'https://www.data.go.kr/data/15126464/openapi.do',
  },
  'offi-rent': {
    path: 'RTMSDataSvcOffiRent/getRTMSDataSvcOffiRent',
    title: '국토교통부_오피스텔 전월세 실거래가 자료',
    page: 'https://www.data.go.kr/data/15126475/openapi.do',
  },
  presale: {
    path: 'RTMSDataSvcSilvTrade/getRTMSDataSvcSilvTrade',
    title: '국토교통부_아파트 분양권전매 실거래가 자료',
    page: 'https://www.data.go.kr/data/15126471/openapi.do',
  },
} as const;
export type MolitSource = keyof typeof MOLIT_SOURCES;
export const MOLIT_SOURCE_KEYS = Object.keys(MOLIT_SOURCES) as MolitSource[];

/** 응답에 반드시 있어야 하는 필드(행마다 키 존재). 없으면 수집 실패 */
export const MOLIT_REQUIRED: Record<MolitSource, string[]> = {
  'apt-trade': [
    'aptSeq',
    'aptNm',
    'sggCd',
    'umdCd',
    'umdNm',
    'jibun',
    'excluUseAr',
    'floor',
    'dealAmount',
    'dealYear',
    'dealMonth',
    'dealDay',
    'dealingGbn',
    'cdealDay',
  ],
  'apt-rent': [
    'aptSeq',
    'aptNm',
    'sggCd',
    'umdNm',
    'jibun',
    'excluUseAr',
    'floor',
    'deposit',
    'monthlyRent',
    'dealYear',
    'dealMonth',
    'dealDay',
  ],
  'offi-trade': [
    'offiNm',
    'sggCd',
    'umdNm',
    'jibun',
    'excluUseAr',
    'floor',
    'dealAmount',
    'dealYear',
    'dealMonth',
    'dealDay',
    'dealingGbn',
    'cdealDay',
  ],
  'offi-rent': [
    'offiNm',
    'sggCd',
    'umdNm',
    'jibun',
    'excluUseAr',
    'floor',
    'deposit',
    'monthlyRent',
    'dealYear',
    'dealMonth',
    'dealDay',
  ],
  presale: [
    'aptNm',
    'sggCd',
    'umdNm',
    'excluUseAr',
    'floor',
    'dealAmount',
    'dealYear',
    'dealMonth',
    'dealDay',
    'cdealDay',
  ],
};

export function missingFields(source: MolitSource, items: readonly Record<string, string>[]) {
  return MOLIT_REQUIRED[source].filter((f) => items.some((it) => !(f in it)));
}

// ── 값 변환 ──────────────────────────────────────────────────

const blank = (v: string | undefined) => v === undefined || v.trim() === '';

/** "335,000" · " 1,200 " → 335000. 빈 값·숫자 아님 → null */
export function cleanAmount(v: string | undefined): number | null {
  if (blank(v)) return null;
  const t = v!.replace(/[,\s]/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(t)) return null;
  return Number(t);
}

export function cleanNumber(v: string | undefined): number | null {
  return cleanAmount(v);
}

/** 2026, 9, 5 → "2026-09-05". 날짜가 아니면 null */
export function contractDate(y: string | undefined, m: string | undefined, d: string | undefined) {
  const yy = Number(y);
  const mm = Number(m);
  const dd = Number(d);
  if (!Number.isInteger(yy) || !Number.isInteger(mm) || !Number.isInteger(dd)) return null;
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31 || yy < 2000) return null;
  return `${yy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
}

/** sggCd(5) + umdCd(5) = 법정동 코드 10자리 */
export function bjdCodeOf(sggCd: string | undefined, umdCd: string | undefined): string | null {
  const s = (sggCd ?? '').trim();
  const u = (umdCd ?? '').trim();
  if (!/^\d{5}$/.test(s) || !/^\d{5}$/.test(u)) return null;
  return `${s}${u}`;
}

/** 해제사유발생일이 있으면 해제된 거래 */
export function isCancelled(it: Record<string, string>): boolean {
  return !blank(it.cdealDay) || (it.cdealType ?? '').trim() === 'O';
}

const str = (v: string | undefined) => (v ?? '').trim();
const strOrNull = (v: string | undefined) => (blank(v) ? null : v!.trim());

/** 안정적 거래 id: 필드를 이어 붙인 sha1 앞 16자리 */
export function stableId(parts: readonly (string | number | null)[]): string {
  return crypto
    .createHash('sha1')
    .update(parts.map((p) => (p === null ? '' : String(p))).join('|'))
    .digest('hex')
    .slice(0, 16);
}

/** 같은 id가 또 나오면 "-2", "-3"을 붙인다(진짜 같은 조건의 거래가 둘 있는 경우). 붙인 수를 돌려준다. */
export function dedupeIds<T extends { trade_id: string }>(rows: T[]): number {
  const seen = new Map<string, number>();
  let dup = 0;
  for (const r of rows) {
    const n = (seen.get(r.trade_id) ?? 0) + 1;
    seen.set(r.trade_id, n);
    if (n > 1) {
      r.trade_id = `${r.trade_id}-${n}`;
      dup++;
    }
  }
  return dup;
}

// ── 법정동 이름 → 코드 ────────────────────────────────────────

export type BjdLookup = (umdName: string) => string | null;

export function makeBjdLookup(entries: readonly { code: string; name: string }[]): BjdLookup {
  const m = new Map(entries.map((e) => [e.name, e.code]));
  return (name) => m.get(name.trim()) ?? null;
}

// ── 정규화 레코드 ────────────────────────────────────────────

interface Location {
  sgg_cd: string;
  bjd_code: string;
  dong_name: string;
  jibun: string;
  pnu: string | null;
}

export interface AptSale extends Location {
  trade_id: string;
  property_type: 'apt';
  trade_kind: 'sale';
  apt_seq: string;
  apt_name: string;
  umd_cd: string;
  build_year: number | null;
  area_m2: number;
  floor: number;
  price_man: number;
  contract_date: string;
  deal_type: string;
  cancelled: boolean;
  /** 동(棟). 화면용 결과물에는 넣지 않는다 */
  dong: string | null;
}

export interface Rent extends Location {
  trade_id: string;
  property_type: 'apt' | 'officetel';
  /** 아파트면 aptSeq, 오피스텔이면 null */
  apt_seq: string | null;
  name: string;
  build_year: number | null;
  area_m2: number;
  floor: number;
  deposit_man: number;
  monthly_man: number;
  contract_date: string;
  /** 신규/갱신 원문(없으면 null) */
  contract_kind: string | null;
}

export interface OfficetelSale extends Location {
  trade_id: string;
  property_type: 'officetel';
  trade_kind: 'sale';
  building_name: string;
  umd_cd: string;
  build_year: number | null;
  area_m2: number;
  floor: number;
  price_man: number;
  contract_date: string;
  deal_type: string;
  cancelled: boolean;
}

export interface PresaleTrade extends Location {
  trade_id: string;
  property_type: 'apt';
  trade_kind: 'presale_right' | 'occupancy_right';
  apt_name: string;
  area_m2: number;
  floor: number;
  price_man: number;
  contract_date: string;
  deal_type: string;
  cancelled: boolean;
  /** 분양권/입주권 구분 원문(ownershipGbn). 필드가 없으면 null */
  ownership_raw: string | null;
}

export type Normalized = AptSale | Rent | OfficetelSale | PresaleTrade;

export interface NormalizeResult<T> {
  rows: T[];
  /** 필수 값(금액·면적·층·날짜·법정동)을 읽지 못해 뺀 행과 이유 */
  skipped: { reason: string; raw: Record<string, string> }[];
  /** 분양권 구분 필드가 응답에 없었는지 */
  noKindField?: boolean;
}

function location(
  it: Record<string, string>,
  bjd: string | null,
): Omit<Location, 'bjd_code'> & { bjd_code: string | null } {
  const jibunRaw = str(it.jibun);
  const j = parseJibun(jibunRaw);
  return {
    sgg_cd: str(it.sggCd),
    bjd_code: bjd,
    dong_name: str(it.umdNm),
    jibun: j ? formatJibun(j) : jibunRaw,
    pnu: bjd && j ? pnuOf(bjd, jibunRaw) : null,
  };
}

function common(it: Record<string, string>) {
  return {
    area_m2: cleanNumber(it.excluUseAr),
    floor: cleanNumber(it.floor),
    contract_date: contractDate(it.dealYear, it.dealMonth, it.dealDay),
    build_year: cleanNumber(it.buildYear),
  };
}

function check(
  c: { area_m2: number | null; floor: number | null; contract_date: string | null },
  bjd: string | null,
  extra: Record<string, number | null>,
): string | null {
  if (bjd === null) return '법정동 코드 없음';
  if (c.area_m2 === null) return '전용면적 없음';
  if (c.floor === null || !Number.isInteger(c.floor)) return '층 없음';
  if (c.contract_date === null) return '계약일 없음';
  for (const [k, v] of Object.entries(extra)) if (v === null) return `${k} 없음`;
  return null;
}

export function normalizeAptTrades(items: readonly Record<string, string>[]) {
  const out: NormalizeResult<AptSale> = { rows: [], skipped: [] };
  for (const it of items) {
    const bjd = bjdCodeOf(it.sggCd, it.umdCd);
    const c = common(it);
    const price = cleanAmount(it.dealAmount);
    const why = check(c, bjd, { 거래금액: price });
    if (why) {
      out.skipped.push({ reason: why, raw: it });
      continue;
    }
    const loc = location(it, bjd);
    const row: AptSale = {
      trade_id: stableId([str(it.aptSeq), c.contract_date, c.area_m2, c.floor, price]),
      property_type: 'apt',
      trade_kind: 'sale',
      apt_seq: str(it.aptSeq),
      apt_name: str(it.aptNm),
      umd_cd: str(it.umdCd),
      ...loc,
      bjd_code: bjd!,
      build_year: c.build_year,
      area_m2: c.area_m2!,
      floor: c.floor!,
      price_man: price!,
      contract_date: c.contract_date!,
      deal_type: str(it.dealingGbn),
      cancelled: isCancelled(it),
      dong: strOrNull(it.aptDong),
    };
    out.rows.push(row);
  }
  return out;
}

export function normalizeRents(
  items: readonly Record<string, string>[],
  propertyType: 'apt' | 'officetel',
  lookup: BjdLookup,
) {
  const out: NormalizeResult<Rent> = { rows: [], skipped: [] };
  for (const it of items) {
    const bjd = lookup(str(it.umdNm));
    const c = common(it);
    const deposit = cleanAmount(it.deposit);
    const monthly = cleanAmount(it.monthlyRent);
    const why = check(c, bjd, { 보증금: deposit, 월세: monthly });
    if (why) {
      out.skipped.push({ reason: why, raw: it });
      continue;
    }
    const loc = location(it, bjd);
    const name = propertyType === 'apt' ? str(it.aptNm) : str(it.offiNm);
    const seq = propertyType === 'apt' ? str(it.aptSeq) : null;
    out.rows.push({
      trade_id: stableId([
        seq ?? `${loc.jibun}:${name}`,
        c.contract_date,
        c.area_m2,
        c.floor,
        deposit,
        monthly,
      ]),
      property_type: propertyType,
      apt_seq: seq,
      name,
      ...loc,
      bjd_code: bjd!,
      build_year: c.build_year,
      area_m2: c.area_m2!,
      floor: c.floor!,
      deposit_man: deposit!,
      monthly_man: monthly!,
      contract_date: c.contract_date!,
      contract_kind: strOrNull(it.contractType),
    });
  }
  return out;
}

export function normalizeOfficetelTrades(
  items: readonly Record<string, string>[],
  lookup: BjdLookup,
) {
  const out: NormalizeResult<OfficetelSale> = { rows: [], skipped: [] };
  for (const it of items) {
    const bjd = lookup(str(it.umdNm));
    const c = common(it);
    const price = cleanAmount(it.dealAmount);
    const why = check(c, bjd, { 거래금액: price });
    if (why) {
      out.skipped.push({ reason: why, raw: it });
      continue;
    }
    const loc = location(it, bjd);
    out.rows.push({
      trade_id: stableId([
        `${loc.jibun}:${str(it.offiNm)}`,
        c.contract_date,
        c.area_m2,
        c.floor,
        price,
      ]),
      property_type: 'officetel',
      trade_kind: 'sale',
      building_name: str(it.offiNm),
      umd_cd: bjd!.slice(5),
      ...loc,
      bjd_code: bjd!,
      build_year: c.build_year,
      area_m2: c.area_m2!,
      floor: c.floor!,
      price_man: price!,
      contract_date: c.contract_date!,
      deal_type: str(it.dealingGbn),
      cancelled: isCancelled(it),
    });
  }
  return out;
}

/**
 * 분양권/입주권 구분(ownershipGbn) → trade_kind. 실제 응답 값: "분"(분양권), "입"(입주권).
 * 필드가 응답에 없으면 모두 presale_right로 두고 noKindField로 알린다.
 */
export function presaleKind(raw: string | undefined): 'presale_right' | 'occupancy_right' {
  const t = (raw ?? '').trim();
  if (t.startsWith('입')) return 'occupancy_right';
  return 'presale_right';
}

export function normalizePresale(items: readonly Record<string, string>[], lookup: BjdLookup) {
  const noKindField = items.length > 0 && items.every((it) => !('ownershipGbn' in it));
  const out: NormalizeResult<PresaleTrade> = { rows: [], skipped: [], noKindField };
  for (const it of items) {
    const bjd = lookup(str(it.umdNm));
    const c = common(it);
    const price = cleanAmount(it.dealAmount);
    const why = check(c, bjd, { 거래금액: price });
    if (why) {
      out.skipped.push({ reason: why, raw: it });
      continue;
    }
    const loc = location(it, bjd);
    out.rows.push({
      trade_id: stableId([
        `${loc.jibun}:${str(it.aptNm)}`,
        c.contract_date,
        c.area_m2,
        c.floor,
        price,
      ]),
      property_type: 'apt',
      trade_kind: presaleKind(it.ownershipGbn),
      apt_name: str(it.aptNm),
      ...loc,
      bjd_code: bjd!,
      area_m2: c.area_m2!,
      floor: c.floor!,
      price_man: price!,
      contract_date: c.contract_date!,
      deal_type: str(it.dealingGbn),
      cancelled: isCancelled(it),
      ownership_raw: 'ownershipGbn' in it ? str(it.ownershipGbn) : null,
    });
  }
  return out;
}

// ── 기간 ─────────────────────────────────────────────────────

/** 오늘(YYYY-MM-DD) 기준 최근 n개월(이번 달 포함), 오래된 달부터. ["2023-12", …, "2026-11"] */
export function recentMonths(today: string, n: number): string[] {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const idx = y * 12 + (m - 1) - i;
    out.push(`${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`);
  }
  return out;
}
