/**
 * P30 F 필지의 서울 전역 아파트 토지거래허가구역 적용 판정(순수 함수, 요청 16). 계획서 5-1 순서:
 *  ① 토지이용계획(parcel-at zones)에 토지거래허가 지정 + 아파트 단지 PNU → 적용(basis land-use-plan)
 *     아파트 목록에 없는데 지정이 있으면 otherPermitZone(지정 사실만 따로 보여 줌) — 상태는 ③·④로 정한다
 *  ② 아파트 단지 PNU 목록(complexes.json pnu ∪ 원본 지도 단지 신고 PNU) → 적용(complex-list). 오피스텔 목록에도 있으면 적용(F-5)
 *  ③ 오피스텔 PNU 목록만 → 적용 안 됨(officetel-list)
 *  ④ 그 밖 → 모름(none)
 * P30 B-3: 강남구 표본 10개(아파트·오피스텔·단독·상가·빈 땅) 모두 토지이용계획에 같은 이름("토지거래계약에관한허가구역(포함)")이 있었다.
 * 그래서 아파트 목록에 없는 필지의 지정 문장은 "다른 구역"이라고 단정하지 않는다(OTHER_PERMIT_TEXT).
 * 문장은 쉬운 말, 규제 이름·의무는 regulations.yaml에서. 기간이 지났으면 끝에 "(기간이 지나 다시 확인이 필요해요)".
 */
import type { Regulation } from '../data/regulations';
import { regulationStatus, withExpirySuffix, type RegulationStatus } from './regulationText';

export type LandPermitState = 'applies' | 'not-applies' | 'unknown';
export type LandPermitBasis = 'land-use-plan' | 'complex-list' | 'officetel-list' | 'none';

export interface LandPermitInput {
  pnu: string;
  /** parcel-at 응답의 토지이용계획 지정 이름 목록("이름(관계)" 또는 이름) */
  landUseZones?: readonly string[];
  isApartmentComplexPnu: boolean;
  isOfficetelPnu: boolean;
}

export interface LandPermitResult {
  status: LandPermitState;
  basis: LandPermitBasis;
  /** 토지이용계획에 토지거래허가 지정이 있는데 아파트 단지 목록에 없는 필지 */
  otherPermitZone: boolean;
  /** 화면 문장(쉬운 말) */
  text: string;
  /** otherPermitZone일 때 따로 보여 줄 문장 */
  otherText?: string;
  /** 규제 기간 상태(G절) */
  regStatus: RegulationStatus;
}

/** 토지이용계획 지정 이름 중 토지거래허가(토지거래계약에관한허가구역) */
export const PERMIT_ZONE_RE = /토지거래(계약에\s*관한)?\s*허가/;

/** parcel-at 토지이용계획 → "이름(관계)" 목록(필지 패널 '용도지역·지구'와 같은 표기) */
export function zoneNamesOf(zones: readonly { name: string; relation: string | null }[] | null | undefined): string[] {
  return (zones ?? []).map((z) => (z.relation ? `${z.name}(${z.relation})` : z.name));
}

export function hasPermitZone(zones: readonly string[] | undefined): boolean {
  return (zones ?? []).some((z) => PERMIT_ZONE_RE.test(z));
}

/** 아파트 단지 밖 필지에 토지이용계획 지정이 있을 때(B-3 결과로 "다른 구역"이라 단정하지 않음) */
export const OTHER_PERMIT_TEXT =
  '토지이용계획 자료에도 토지거래허가구역 표시가 있어요. 이 자료만으로는 서울 전역 아파트 지정인지 다른 지정인지 알 수 없어요.';
export const UNKNOWN_TEXT =
  '이 필지의 건물 종류를 확인하지 못했어요. 아파트, 그리고 아파트 단지 안의 연립·다세대는 대상이고, 단지 밖의 단독·다세대·상가·빈 땅은 대상이 아니에요.';
/** 토지이음 첫 화면(공개 주소만, PNU를 붙이지 않는다) */
export const EUM_URL = 'https://www.eum.go.kr/';
export const EUM_LINK_TEXT = '토지이음에서 토지이용계획 확인하기';

/** "…살아야 함" → "…살아야 해요"(yaml 의무 문장을 화면 말투로) */
export function politeObligation(s: string): string {
  return s.replace(/함$/, '해요').replace(/됨$/, '돼요');
}

export function appliesText(reg: Regulation): string {
  const ob = reg.obligations?.[0];
  return `이 필지의 아파트는 ${reg.name} 대상이에요. 사려면 먼저 구청 허가가 필요하고${ob ? `, ${politeObligation(ob)}` : '요'}.`;
}

export function officetelText(reg: Regulation): string {
  return `오피스텔은 ${reg.name} 대상이 아니에요.`;
}

export function landPermitStatus(input: LandPermitInput, reg: Regulation, today: string): LandPermitResult {
  const regStatus = regulationStatus(reg, today);
  const fin = (status: LandPermitState, basis: LandPermitBasis, base: string, other = false): LandPermitResult => ({
    status,
    basis,
    otherPermitZone: other,
    text: withExpirySuffix(base, regStatus),
    ...(other ? { otherText: OTHER_PERMIT_TEXT } : {}),
    regStatus,
  });
  const planned = hasPermitZone(input.landUseZones);
  // ① 토지이용계획 + 아파트 단지
  if (planned && input.isApartmentComplexPnu) return fin('applies', 'land-use-plan', appliesText(reg));
  // ② 아파트 단지 목록(오피스텔 목록과 겹쳐도 적용)
  if (input.isApartmentComplexPnu) return fin('applies', 'complex-list', appliesText(reg));
  // ③ 오피스텔 목록
  if (input.isOfficetelPnu) return fin('not-applies', 'officetel-list', officetelText(reg), planned);
  // ④ 모름
  return fin('unknown', 'none', UNKNOWN_TEXT, planned);
}

/** 판정에 쓰는 PNU 목록 두 개(아파트·오피스텔)를 만든다 */
export function permitPnuSets(
  complexes: readonly { pnu?: string | null }[],
  originPnus: readonly (readonly string[])[],
  officetels: readonly { pnu?: string | null }[],
): { apartment: Set<string>; officetel: Set<string> } {
  const apartment = new Set<string>();
  for (const c of complexes) if (c.pnu) apartment.add(c.pnu);
  for (const list of originPnus) for (const p of list) apartment.add(p);
  const officetel = new Set<string>();
  for (const o of officetels) if (o.pnu) officetel.add(o.pnu);
  return { apartment, officetel };
}
