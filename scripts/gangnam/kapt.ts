/**
 * 국토교통부 공동주택 단지 목록(AptListService4)·기본 정보(AptBasisInfoServiceV5) → 단지 레코드. 순수 함수.
 * 응답 필드는 2026-11-14 실제 응답으로 확인했다(JSON).
 */
import { formatJibun, jibunsFromAddress, makePnu } from './pnu';

export const KAPT_LIST_URL = 'https://apis.data.go.kr/1613000/AptListService4/getSigunguAptList4';
export const KAPT_BASIS_URL =
  'https://apis.data.go.kr/1613000/AptBasisInfoServiceV5/getAphusBassInfoV5';

export const KAPT_SOURCES = {
  list: {
    title: '국토교통부_공동주택 단지 목록제공 서비스',
    page: 'https://www.data.go.kr/data/15057332/openapi.do',
  },
  basis: {
    title: '국토교통부_공동주택 기본 정보제공 서비스',
    page: 'https://www.data.go.kr/data/15058453/openapi.do',
  },
};

export const KAPT_LIST_FIELDS = ['kaptCode', 'kaptName', 'bjdCode', 'as3'];
export const KAPT_BASIS_FIELDS = [
  'kaptCode',
  'kaptName',
  'kaptAddr',
  'doroJuso',
  'bjdCode',
  'kaptdaCnt',
  'kaptDongCnt',
  'kaptUsedate',
  'codeAptNm',
];

type Rec = Record<string, unknown>;

export interface KaptListItem {
  kapt_code: string;
  name: string;
  bjd_code: string;
  dong_name: string;
}

export interface KaptComplex {
  kapt_code: string;
  name: string;
  /** 단지 분류 원문(codeAptNm: 아파트·주상복합 등). MVP 필터는 '아파트' */
  kapt_type: string;
  bjd_code: string;
  dong_name: string;
  /** 법정동 주소(지번). "서울특별시 강남구 역삼동 795-41" */
  jibun_address: string;
  /** 응답 원문 kaptAddr */
  kapt_addr_raw: string;
  road_address: string;
  /** 대표 지번 PNU. 지번을 못 읽으면 null */
  pnu: string | null;
  pnu_alt: string[];
  households: number | null;
  buildings: number | null;
  approved_on: string | null;
  heating: string | null;
  hallway: string | null;
  /** 최고층(kaptTopFloor). 0·빈 값은 null (P6.1 층 보정) */
  top_floor?: number | null;
}

/** data.go.kr 게이트웨이 오류 응답(OpenAPI_ServiceResponse)이면 throw. 재시도 판단용 */
export function checkGateway(json: unknown): void {
  const g = (json as { OpenAPI_ServiceResponse?: { cmmMsgHeader?: Rec } } | null)
    ?.OpenAPI_ServiceResponse?.cmmMsgHeader;
  if (g) {
    throw new Error(
      `공공데이터포털 게이트웨이 오류: ${s(g.errMsg)} ${s(g.returnAuthMsg)} (코드 ${s(g.returnReasonCode)})`,
    );
  }
}

/** JSON 응답의 header.resultCode 확인 + items 꺼내기 */
export function kaptBody(
  json: unknown,
  label: string,
): { items: Rec[]; totalCount: number; item?: Rec } {
  const res = (json as { response?: { header?: Rec; body?: Rec } } | null)?.response;
  if (!res) throw new Error(`${label}: response가 없어요`);
  const code = String(res.header?.resultCode ?? '');
  if (code !== '00' && code !== '000') {
    throw new Error(`${label}: resultCode ${code} ${String(res.header?.resultMsg ?? '')}`.trim());
  }
  const body = res.body ?? {};
  const raw = body.items;
  let items: Rec[] = [];
  if (Array.isArray(raw)) items = raw as Rec[];
  else if (raw && typeof raw === 'object') {
    const it = (raw as { item?: unknown }).item;
    items = Array.isArray(it) ? (it as Rec[]) : it ? [it as Rec] : [];
  }
  return {
    items,
    totalCount: Number(body.totalCount ?? items.length),
    item: body.item as Rec | undefined,
  };
}

const s = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim());
const numOrNull = (v: unknown) => {
  const t = s(v).replace(/,/g, '');
  return t === '' || !Number.isFinite(Number(t)) ? null : Number(t);
};

export function mapListItem(r: Rec): KaptListItem {
  return {
    kapt_code: s(r.kaptCode),
    name: s(r.kaptName),
    bjd_code: s(r.bjdCode),
    dong_name: s(r.as3),
  };
}

/** "20051108" → "2005-11-08". 형식이 다르면 null */
export function kaptDate(v: unknown): string | null {
  const t = s(v);
  if (!/^\d{8}$/.test(t)) return null;
  const mm = Number(t.slice(4, 6));
  const dd = Number(t.slice(6, 8));
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;
  return `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}`;
}

export function mapBasis(item: Rec, list: KaptListItem): KaptComplex {
  const bjd = s(item.bjdCode) || list.bjd_code;
  const dong = list.dong_name;
  const addr = s(item.kaptAddr);
  const jibuns = jibunsFromAddress(addr, dong);
  const pnus = /^\d{10}$/.test(bjd) ? jibuns.map((j) => makePnu(bjd, j)) : [];
  const prefix = addr.slice(0, Math.max(0, addr.indexOf(dong))) + dong;
  return {
    kapt_code: s(item.kaptCode) || list.kapt_code,
    name: s(item.kaptName) || list.name,
    kapt_type: s(item.codeAptNm),
    bjd_code: bjd,
    dong_name: dong,
    jibun_address: jibuns.length ? `${prefix} ${jibuns.map(formatJibun).join(', ')}` : addr,
    kapt_addr_raw: addr,
    road_address: s(item.doroJuso),
    pnu: pnus[0] ?? null,
    pnu_alt: pnus.slice(1),
    households: numOrNull(item.kaptdaCnt),
    buildings: numOrNull(item.kaptDongCnt),
    approved_on: kaptDate(item.kaptUsedate),
    heating: s(item.codeHeatNm) || null,
    hallway: s(item.codeHallNm) || null,
    top_floor: (() => {
      const v = numOrNull(item.kaptTopFloor);
      return v !== null && v > 0 ? v : null;
    })(),
  };
}
