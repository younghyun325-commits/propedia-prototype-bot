/**
 * P30 규제 문구는 이 함수 하나에서만 만든다(순수 함수, 요청 13). 자료는 data-src/regulations.yaml.
 * 상단 규제 칩(chip)·고시 탭·필지 패널·S12(panel)·인스펙터(inspector)가 같은 범위 문구를 쓴다.
 * 끝나는 날(validUntil)이 지나면 'expired-unconfirmed', 시작 전이면 'not-started'(G절). today는 서울 날짜 YYYY-MM-DD.
 */
import type { Regulation } from '../data/regulations';

export type RegulationVariant = 'chip' | 'panel' | 'inspector';
export type RegulationStatus = 'active' | 'expired-unconfirmed' | 'not-started';

export interface RegulationText {
  title: string;
  scope: string;
  scopeDetail?: string;
  period?: string;
  status: RegulationStatus;
  statusText?: string;
  badge: '확인 전' | null;
}

export const UNVERIFIED_BADGE = '확인 전' as const;
export const EXPIRED_TEXT = '지정 기간이 지났어요. 연장 여부 확인 전';
/** 기간이 지났을 때 판정 문장 끝에 붙인다(G-2) */
export const EXPIRED_SUFFIX = '(기간이 지나 다시 확인이 필요해요)';
/** 인스펙터 맨 아래 고정 문구(E-4) */
export const REGULATION_CAUTION = '규제는 바뀔 수 있어요. 거래 전에는 구청이나 국토교통부 공고로 꼭 확인하세요.';

/** 오늘(서울 시간) YYYY-MM-DD. 테스트는 today를 직접 넘긴다 */
export function todaySeoulIso(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** 상태: 시작일 전 → not-started, 끝나는 날 다음 날부터 → expired-unconfirmed, 그 밖 active(끝나는 날 당일은 active) */
export function regulationStatus(reg: Pick<Regulation, 'effectiveFrom' | 'validUntil'>, today: string): RegulationStatus {
  if (reg.effectiveFrom && today < reg.effectiveFrom) return 'not-started';
  if (reg.validUntil && today > reg.validUntil) return 'expired-unconfirmed';
  return 'active';
}

export function regulationPeriod(reg: Pick<Regulation, 'effectiveFrom' | 'validUntil'>): string | undefined {
  if (reg.effectiveFrom && reg.validUntil) return `${reg.effectiveFrom}부터 ${reg.validUntil}까지`;
  if (reg.effectiveFrom) return `${reg.effectiveFrom}부터`;
  if (reg.validUntil) return `${reg.validUntil}까지`;
  return undefined;
}

export function regulationText(reg: Regulation, variant: RegulationVariant, today: string): RegulationText {
  const status = regulationStatus(reg, today);
  const statusText =
    status === 'expired-unconfirmed'
      ? EXPIRED_TEXT
      : status === 'not-started'
        ? `아직 시작 전이에요(${reg.effectiveFrom}부터)`
        : undefined;
  const out: RegulationText = {
    title: reg.name,
    scope: reg.scope.label,
    status,
    badge: reg.verified ? null : UNVERIFIED_BADGE,
  };
  if (statusText) out.statusText = statusText;
  if (variant !== 'chip') {
    const period = regulationPeriod(reg);
    if (period) out.period = period;
  }
  if (variant === 'inspector' && reg.scope.detail) out.scopeDetail = reg.scope.detail;
  return out;
}

/** 판정 문장에 기간 상태를 붙인다(G-2: 판정은 그대로, 기간이 지났으면 끝에 한 줄) */
export function withExpirySuffix(text: string, status: RegulationStatus): string {
  return status === 'expired-unconfirmed' ? `${text} ${EXPIRED_SUFFIX}` : text;
}
