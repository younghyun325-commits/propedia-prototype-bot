/**
 * P34 건축HUB 건축물대장정보 서비스(공공데이터포털 15134735) — 주소·작업 이름·응답 필드 대응(한 곳).
 * 필드 이름은 활용가이드 기준이다. 2026-11-21 사전 점검에서는 키가 이 서비스에 등록되지 않아(403 "등록되지 않은 서비스키")
 * 실제 응답으로 확인하지 못했다(docs/plan/P34-precheck.md). 키가 등록되면 fetch:register가 받은 첫 응답으로 필드를 다시 확인한다
 * (`checkTitleFields` — 필드가 없으면 build:register가 멈춘다).
 */
export const HUB_BASE = 'https://apis.data.go.kr/1613000/BldRgstHubService';

export const HUB_OPS = {
  /** 표제부(동별): 동 이름·사용승인일·높이·지상층수·세대수 */
  title: 'getBrTitleInfo',
  /** 총괄표제부(대지 단위): 단지 이름·세대수(대조용) */
  recap: 'getBrRecapTitleInfo',
  /** 전유공용면적(호별): 전용·공용면적 */
  expos: 'getBrExposPubuseAreaInfo',
} as const;
export type HubOp = (typeof HUB_OPS)[keyof typeof HUB_OPS];
export const HUB_OP_LIST: HubOp[] = [HUB_OPS.title, HUB_OPS.recap, HUB_OPS.expos];

export const HUB_SOURCE = {
  title: '국토교통부_건축HUB_건축물대장정보 서비스',
  url: 'https://www.data.go.kr/data/15134735/openapi.do',
};

/** 표제부 필드(활용가이드) */
export const TITLE_FIELDS = {
  pk: 'mgmBldrgstPk',
  dongName: 'dongNm',
  bldName: 'bldNm',
  mainAtch: 'mainAtchGbCd', // '0' 주건축물, '1' 부속건축물
  purposeName: 'mainPurpsCdNm',
  etcPurpose: 'etcPurps',
  approvedDay: 'useAprDay', // YYYYMMDD
  height: 'heit', // m
  groundFloors: 'grndFlrCnt',
  households: 'hhldCnt',
  hoCount: 'hoCnt',
} as const;

/** 전유공용면적 필드(활용가이드) */
export const EXPOS_FIELDS = {
  pk: 'mgmBldrgstPk',
  dongName: 'dongNm',
  hoName: 'hoNm',
  floorGb: 'flrGbCd', // '10' 지하, '20' 지상, '30' 옥탑
  exposPubuse: 'exposPubuseGbCd', // '1' 전유, '2' 공용
  purposeName: 'mainPurpsCdNm',
  etcPurpose: 'etcPurps',
  area: 'area', // ㎡
} as const;

/** 응답 오류 코드(공공데이터포털 공통 returnReasonCode) */
export const HUB_ERROR = {
  quota: ['22'], // LIMITED_NUMBER_OF_SERVICE_REQUESTS_EXCEEDS_ERROR
  auth: ['20', '30', '31', '32'], // 접근 거부·등록되지 않은 키·기한 만료·등록되지 않은 IP
} as const;

export type HubItem = Record<string, unknown>;

const str = (v: unknown): string => (v === null || v === undefined ? '' : String(v).trim());
const num = (v: unknown): number | null => {
  const s = str(v);
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

/** 'YYYYMMDD' → 'YYYY-MM-DD'. 빈 값·잘못된 날짜는 null(원자료는 고치지 않고 이상 값으로 센다) */
export function hubDate(v: unknown): string | null {
  const s = str(v);
  if (!/^\d{8}$/.test(s)) return null;
  const y = Number(s.slice(0, 4));
  const m = Number(s.slice(4, 6));
  const d = Number(s.slice(6, 8));
  if (y < 1900 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
}

export interface TitleRow {
  pk: string;
  dongName: string;
  bldName: string;
  main: boolean;
  purpose: string;
  approvedRaw: string;
  approvedDate: string | null;
  heightM: number | null;
  groundFloors: number | null;
  households: number | null;
}

export function parseTitle(it: HubItem): TitleRow {
  const f = TITLE_FIELDS;
  const g = num(it[f.groundFloors]);
  const h = num(it[f.households]);
  return {
    pk: str(it[f.pk]),
    dongName: str(it[f.dongName]),
    bldName: str(it[f.bldName]),
    main: str(it[f.mainAtch]) !== '1',
    purpose: `${str(it[f.purposeName])} ${str(it[f.etcPurpose])}`.trim(),
    approvedRaw: str(it[f.approvedDay]),
    approvedDate: hubDate(it[f.approvedDay]),
    heightM: num(it[f.height]),
    groundFloors: g === null ? null : Math.round(g),
    households: h === null ? null : Math.round(h),
  };
}

export interface ExposRow {
  pk: string;
  dongName: string;
  hoName: string;
  above: boolean;
  exclusive: boolean;
  purpose: string;
  area: number | null;
}

export function parseExpos(it: HubItem): ExposRow {
  const f = EXPOS_FIELDS;
  return {
    pk: str(it[f.pk]),
    dongName: str(it[f.dongName]),
    hoName: str(it[f.hoName]),
    above: str(it[f.floorGb]) !== '10',
    exclusive: str(it[f.exposPubuse]) === '1',
    purpose: `${str(it[f.purposeName])} ${str(it[f.etcPurpose])}`.trim(),
    area: num(it[f.area]),
  };
}

/** 표제부 응답에 꼭 있어야 하는 필드(첫 실제 응답으로 확인) */
export function checkTitleFields(items: readonly HubItem[]): string[] {
  const first = items[0];
  if (!first) return [];
  return [TITLE_FIELDS.dongName, TITLE_FIELDS.approvedDay, TITLE_FIELDS.height, TITLE_FIELDS.groundFloors].filter(
    (k) => !(k in first),
  );
}
