/**
 * P30 H 규제가 "나에게" 주는 영향(순수 함수). P32 신호등이 쓸 판정을 미리 만든다 — 이번에는 인스펙터 규제 화면의
 * "나에게 무슨 뜻인가요?"에만 쓴다(S12·S13·S16 판정에 연결하지 않음).
 * D21 기본값 (a): 토지거래허가 대상 아파트를 전세·월세 놓기로 보면 'block'(빨강). 정해지면 LAND_PERMIT_RENTAL_SEVERITY 하나만 바꾼다.
 * 기간이 지났으면(expired-unconfirmed) block → check(G-3).
 */
import type { Regulation } from '../data/regulations';
import type { LandPermitResult } from './landPermit';
import { EXPIRED_SUFFIX, regulationStatus, UNVERIFIED_BADGE } from './regulationText';

export type ImpactUsage = 'live' | 'jeonse' | 'wolse';
export type ImpactSeverity = 'none' | 'check' | 'block';
export type ImpactReason = 'land-permit-rental' | 'land-permit-unknown' | 'expired' | null;

/** D21 (a) 권장안. (b)로 정해지면 'check' */
export const LAND_PERMIT_RENTAL_SEVERITY: Exclude<ImpactSeverity, 'none'> = 'block';

export interface RegulationImpact {
  severity: ImpactSeverity;
  reasonCode: ImpactReason;
  text: string;
  badge: typeof UNVERIFIED_BADGE | null;
}

/** 직접 거주 기간은 코드에 쓰지 않고 regulations.yaml obligations("허가받아 사면 n년 동안 직접 살아야 함")에서 읽는다 */
export function rentalBlockText(reg: Pick<Regulation, 'obligations'>): string {
  const years = (reg.obligations ?? []).map((o) => /(\d+\s*년)\s*동안\s*직접\s*살/.exec(o)?.[1]).find(Boolean);
  return `토지거래허가구역 아파트는 사면 ${years ? `${years} 동안 ` : ''}직접 살아야 해서, 바로 전세·월세를 줄 수 없어요.`;
}
export const RENTAL_UNKNOWN_TEXT = '토지거래허가 대상인지 확인하지 못했어요.';
export const LIVE_APARTMENT_TEXT = '직접 살 집으로 산다면, 사기 전에 구청 허가를 받아야 해요.';
const officetelText = (reg: Regulation) => `오피스텔은 ${reg.name} 대상이 아니에요.`;
export const AREA_RULES_TEXT = '대출·세금 규칙이 더 엄격하게 적용될 수 있어요. 대출 한도 숫자는 대출 화면의 규칙 배지와 함께 보세요.';

export function regulationImpact(
  input: { usage: ImpactUsage; propertyType: 'apartment' | 'officetel'; landPermit: Pick<LandPermitResult, 'status'> },
  reg: Regulation,
  today: string,
): RegulationImpact {
  const badge = reg.verified ? null : UNVERIFIED_BADGE;
  // 조정대상지역·투기과열지구: 강남구 전체가 대상, 신호등 사유 없음(P32가 정함)
  if (reg.id !== 'land-permit-seoul-apt') return { severity: 'none', reasonCode: null, text: AREA_RULES_TEXT, badge };
  if (input.propertyType === 'officetel') return { severity: 'none', reasonCode: null, text: officetelText(reg), badge };
  const rental = input.usage === 'jeonse' || input.usage === 'wolse';
  if (!rental)
    return { severity: 'none', reasonCode: null, text: input.landPermit.status === 'not-applies' ? officetelText(reg) : LIVE_APARTMENT_TEXT, badge };
  const status = regulationStatus(reg, today);
  if (input.landPermit.status === 'applies') {
    if (status === 'expired-unconfirmed') return { severity: 'check', reasonCode: 'expired', text: `${rentalBlockText(reg)} ${EXPIRED_SUFFIX}`, badge };
    // 시작 전이면 아직 막지 않고 확인만
    if (status === 'not-started') return { severity: 'check', reasonCode: 'land-permit-rental', text: rentalBlockText(reg), badge };
    return { severity: LAND_PERMIT_RENTAL_SEVERITY, reasonCode: 'land-permit-rental', text: rentalBlockText(reg), badge };
  }
  if (input.landPermit.status === 'unknown') return { severity: 'check', reasonCode: 'land-permit-unknown', text: RENTAL_UNKNOWN_TEXT, badge };
  return { severity: 'none', reasonCode: null, text: officetelText(reg), badge };
}
