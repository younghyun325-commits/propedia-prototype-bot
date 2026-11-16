/**
 * P18 F S17 통화 기록: 입력 검증·호가 위치·다음 연락 목록·CSV. 순수 함수(파일·네트워크 없음).
 * 호가 위치는 사실만 적는다("추정 범위(n억~n억) 안", "범위보다 n% 위/아래"). 판단 문구 없음.
 */
import { formatRange } from './estimateView';
import { CALL_MEMO_MAX, type CallLog } from '../store/contacts';
import { QUESTION_FIELD } from './callScript';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** 입력 검증. 오류 문구 목록(없으면 빈 배열) */
export function validateCallLog(l: CallLog): string[] {
  const errs: string[] = [];
  if (!l.brokerId) errs.push('중개사무소를 골라 주세요');
  if (!l.complexKey) errs.push('단지를 골라 주세요');
  if (!DATE_RE.test(l.callDate)) errs.push('통화일을 날짜로 넣어 주세요');
  if (l.nextContactDate !== null && !DATE_RE.test(l.nextContactDate))
    errs.push('다음 연락일을 날짜로 넣어 주세요');
  const pos = (v: number | null, name: string) => {
    if (v !== null && (!Number.isFinite(v) || v <= 0)) errs.push(`${name}은 0보다 큰 숫자로 넣어 주세요`);
  };
  pos(l.askingMan, '호가');
  pos(l.areaM2, '전용면적');
  if (l.maintenanceMan !== null && (!Number.isFinite(l.maintenanceMan) || l.maintenanceMan < 0))
    errs.push('관리비는 0 이상 숫자로 넣어 주세요');
  if (l.memo.length > CALL_MEMO_MAX) errs.push(`메모는 ${CALL_MEMO_MAX.toLocaleString('ko-KR')}자까지예요`);
  return errs;
}

export type PricePosition =
  | { kind: 'inside'; text: string }
  | { kind: 'above' | 'below'; pct: number; text: string };

/**
 * 호가 위치. 하한 ≤ 호가 ≤ 상한(경계 포함)이면 안, 넘으면 상한 대비 n% 위, 모자라면 하한 대비 n% 아래(소수 첫째 자리).
 * perM2: 면적이 다른 평형대라 ㎡당 값으로 비교했으면 그 사실을 붙인다.
 */
export function pricePosition(
  value: number,
  low: number,
  high: number,
  opts: { perM2?: boolean; rangeText?: string } = {},
): PricePosition {
  const range = opts.rangeText ?? formatRange(low, high);
  const tail = opts.perM2 ? ' (면적이 달라 ㎡당 값으로 비교)' : '';
  if (value >= low && value <= high) return { kind: 'inside', text: `추정 범위(${range}) 안${tail}` };
  if (value > high) {
    const pct = Math.round(((value - high) / high) * 1000) / 10;
    return { kind: 'above', pct, text: `추정 범위(${range})보다 ${pct}% 위${tail}` };
  }
  const pct = Math.round(((low - value) / low) * 1000) / 10;
  return { kind: 'below', pct, text: `추정 범위(${range})보다 ${pct}% 아래${tail}` };
}

/**
 * 호가 위치(면적 반영). 면적이 입력되고 그 평형대가 추정 평형대와 다르면 ㎡당 값(호가 ÷ 면적 vs 추정 ㎡당 하한·상한).
 */
export function askingPosition(args: {
  askingMan: number;
  areaM2: number | null;
  /** 입력 면적의 평형대(같은 기준 함수) */
  areaBandOfInput: string | null;
  estimateBand: string;
  low: number;
  high: number;
  perM2: { low: number; high: number } | null;
}): PricePosition {
  const { askingMan, areaM2, areaBandOfInput, estimateBand, low, high, perM2 } = args;
  if (areaM2 && areaBandOfInput && areaBandOfInput !== estimateBand && perM2) {
    const v = askingMan / areaM2;
    return pricePosition(v, perM2.low, perM2.high, {
      perM2: true,
      rangeText: `㎡당 ${perM2.low.toLocaleString('ko-KR')}만~${perM2.high.toLocaleString('ko-KR')}만 원`,
    });
  }
  return pricePosition(askingMan, low, high);
}

/** "다음 연락" 목록: 다음 연락일이 오늘 이후(오늘 포함)인 기록은 날짜순, 지난 것은 따로(최근 것 먼저) */
export function nextContacts(
  logs: readonly CallLog[],
  today: string,
): { upcoming: CallLog[]; past: CallLog[] } {
  const withDate = logs.filter((l) => l.nextContactDate);
  const upcoming = withDate
    .filter((l) => l.nextContactDate! >= today)
    .sort((a, b) => a.nextContactDate!.localeCompare(b.nextContactDate!) || a.createdAt.localeCompare(b.createdAt));
  const past = withDate
    .filter((l) => l.nextContactDate! < today)
    .sort((a, b) => b.nextContactDate!.localeCompare(a.nextContactDate!));
  return { upcoming, past };
}

/** 단지별로 묶고 시간순(통화일 → 저장 시각) */
export function groupLogsByComplex(logs: readonly CallLog[]): Map<string, CallLog[]> {
  const m = new Map<string, CallLog[]>();
  for (const l of [...logs].sort(
    (a, b) => a.callDate.localeCompare(b.callDate) || a.createdAt.localeCompare(b.createdAt),
  ))
    m.set(l.complexKey, [...(m.get(l.complexKey) ?? []), l]);
  return m;
}

/** 물어볼 것에서 체크한 질문 중 기록 칸이 비어 있는 것("아직 못 물어봄") */
export function unaskedFields(l: CallLog, checkedQuestionIds: readonly string[]): string[] {
  const empty: Record<string, boolean> = {
    listing: l.listing === null,
    askingMan: l.askingMan === null,
    unit: !l.unitDong && !l.unitFloor && !l.unitFacing,
    moveIn: !l.moveIn.trim(),
    maintenanceMan: l.maintenanceMan === null,
    lien: l.lien === null,
    tenant: l.tenant === null,
  };
  return checkedQuestionIds
    .map((id) => QUESTION_FIELD[id])
    .filter((f): f is string => !!f && empty[f] === true);
}

// ── CSV ────────────────────────────────────────────────────

export const CSV_BOM = '﻿';
export const CSV_HEADER = [
  '통화일',
  '단지',
  '중개사무소',
  '매물',
  '호가(만 원)',
  '동',
  '층',
  '향',
  '전용면적(㎡)',
  '입주 가능일',
  '관리비(월, 만 원)',
  '세입자',
  '세입자 보증금(만 원)',
  '세입자 월세(만 원)',
  '세입자 만기',
  '융자',
  '메모',
  '다음 연락일',
] as const;

/** 쉼표·따옴표·줄바꿈이 있으면 큰따옴표로 감싸고 따옴표는 두 번 */
export function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

const LISTING_TEXT = { yes: '있음', no: '없음', unknown: '모름' } as const;
const LIEN_TEXT = { none: '없음', yes: '있음', unknown: '모름' } as const;
const TENANT_TEXT = { none: '없음', yes: '있음' } as const;

export function callLogsCsv(
  logs: readonly CallLog[],
  names: { place: (key: string) => string; broker: (id: string) => string },
): string {
  const rows = [...logs]
    .sort((a, b) => a.callDate.localeCompare(b.callDate) || a.createdAt.localeCompare(b.createdAt))
    .map((l) =>
      [
        l.callDate,
        names.place(l.complexKey),
        names.broker(l.brokerId),
        l.listing ? LISTING_TEXT[l.listing] : '',
        l.askingMan ?? '',
        l.unitDong,
        l.unitFloor,
        l.unitFacing,
        l.areaM2 ?? '',
        l.moveIn,
        l.maintenanceMan ?? '',
        l.tenant ? TENANT_TEXT[l.tenant] : '',
        l.tenantDepositMan ?? '',
        l.tenantRentMan ?? '',
        l.tenantEnd,
        l.lien ? LIEN_TEXT[l.lien] : '',
        l.memo,
        l.nextContactDate ?? '',
      ]
        .map(csvCell)
        .join(','),
    );
  return CSV_BOM + [CSV_HEADER.join(','), ...rows].join('\r\n') + '\r\n';
}

/** 파일명 propedia-통화기록-YYYYMMDD.csv */
export const callLogsFileName = (today: string) => `propedia-통화기록-${today.replaceAll('-', '')}.csv`;
