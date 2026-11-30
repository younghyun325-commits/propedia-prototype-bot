/**
 * A03 B-1 K-apt 상세 정보(주차)·관리비 — 순수 함수(네트워크 없음, 테스트는 픽스처로).
 *
 * 상세 정보: 국토교통부_공동주택 기본 정보제공 서비스(data.go.kr 15058453) `AptBasisInfoServiceV5/getAphusDtlInfoV5`
 *   kaptdPcnt = 지상 주차 대수, kaptdPcntu = 지하 주차 대수(원문 글자 숫자). 기본 정보(세대수·동 수·사용승인일)는 이미 받은 fetch:complexes 원본을 쓴다.
 * 관리비: 국토교통부_공동주택 공용관리비 정보제공 서비스(`AptCmnuseManageCostServiceV3`) — 2026-11-30 시험에서 이 키가 등록되지 않음(코드 30) → H-65.
 */
export const KAPT_DETAIL_URL = 'https://apis.data.go.kr/1613000/AptBasisInfoServiceV5/getAphusDtlInfoV5';
export const KAPT_DETAIL_PAGE = 'https://www.data.go.kr/data/15058453/openapi.do';
export const KAPT_FEE_URL = 'https://apis.data.go.kr/1613000/AptCmnuseManageCostServiceV3/getHsmpLaborCostInfoV3';
export const KAPT_FEE_TITLE = '국토교통부_공동주택 공용관리비 정보제공 서비스';

export interface KaptDetail {
  parking_ground: number | null;
  parking_underground: number | null;
  /** 둘 중 하나라도 있으면 합(없는 쪽은 0으로 보지 않고 합을 null로) */
  parking_total: number | null;
}

const toInt = (v: unknown): number | null => {
  if (typeof v === 'number' && Number.isFinite(v)) return Math.round(v);
  if (typeof v === 'string' && /^\s*\d+\s*$/.test(v)) return Number(v.trim());
  return null;
};

/** 상세 정보 응답 JSON → 주차. 응답 모양이 다르면 throw(조용히 0을 넣지 않음) */
export function parseKaptDetail(json: unknown): KaptDetail {
  const body = (json as { response?: { header?: { resultCode?: string; resultMsg?: string }; body?: { item?: Record<string, unknown> } } })?.response;
  const code = body?.header?.resultCode;
  if (code !== undefined && code !== '00') throw new Error(`상세 정보 오류 코드 ${code}(${body?.header?.resultMsg ?? ''})`);
  const item = body?.body?.item;
  if (!item || typeof item !== 'object') throw new Error('상세 정보 응답에 item이 없어요');
  const g = toInt(item.kaptdPcnt);
  const u = toInt(item.kaptdPcntu);
  return { parking_ground: g, parking_underground: u, parking_total: g === null || u === null ? null : g + u };
}

/** data.go.kr 오류 응답(JSON 또는 XML 글)에서 결과 코드·사유만 뽑는다(키·주소는 담지 않음) */
export function apiErrorOf(status: number, text: string): { http: number; code: string | null; message: string | null } {
  const code = /returnReasonCode"?\s*[:>]\s*"?(\d+)/.exec(text)?.[1] ?? /"resultCode"\s*:\s*"(\d+)"/.exec(text)?.[1] ?? null;
  const message = /errMsg"?\s*[:>]\s*"?([A-Z_]+)/.exec(text)?.[1] ?? null;
  return { http: status, code, message };
}

export interface KaptDetailFile {
  generated_at: string;
  sources: { title: string; url: string; fetched_at: string }[];
  /** 관리비 서비스 시험 결과(값 없음). unavailable이면 fee.per_m2 사실은 unknown */
  fee: { status: 'available' | 'unavailable'; title: string; http: number | null; code: string | null; message: string | null; checked_on: string };
  complexes: Record<string, KaptDetail>;
  /** 상세 정보를 못 받은 K-apt 코드 */
  missing: string[];
}
