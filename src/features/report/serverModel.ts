/**
 * A12b 서버 자료 → A12a 리포트 입력(ReportRequest). 공개 키 + RLS로 읽은 check_requests·check_items만 받는다.
 * 항목 결과(result)에서 **사용자 공개용 칸만**(PUBLIC_RESULT_FIELDS — 허용 목록) 꺼내 쓴다. 통화 기록(call_logs)·사무소 전화번호·운영자 id는 받지 않고 넣을 자리도 없다.
 * 사무소별 답 문장은 서버가 사용자에게 열지 않아(call_logs 비공개) 항목 수준·일치·최신성·호가 위치만 보인다.
 */
import type { VerifyResult } from '../../engine/verification/level';
import type { ReportItem, ReportRequest } from '../../app/report/reportTypes';

export const PUBLIC_RESULT_FIELDS = ['level', 'consistency', 'freshness', 'price_position', 'next_actions', 'refund', 'counts', 'median_asking', 'latest_answer_at', 'refunded'] as const;

/** 리포트를 볼 수 있는 요청 상태(결제 뒤) */
export const REPORT_VIEW_STATUSES = ['paid', 'in_progress', 'done', 'refunded'] as const;
export const reportViewable = (status: string) => (REPORT_VIEW_STATUSES as readonly string[]).includes(status);

export interface ServerRequestRow {
  id: string;
  status: string;
  created_at: string;
}
export interface ServerItemRow {
  id: string;
  complex_id: string;
  area_band: string | null;
  status: string;
  level: string | null;
  result: unknown;
}

/** 허용 목록 칸만 남긴다(모르는 칸은 버림) */
export function pickPublicResult(result: unknown): Partial<Record<(typeof PUBLIC_RESULT_FIELDS)[number], unknown>> {
  if (!result || typeof result !== 'object' || Array.isArray(result)) return {};
  const src = result as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of PUBLIC_RESULT_FIELDS) if (k in src) out[k] = src[k];
  return out;
}

const LEVELS = new Set(['L0', 'L1', 'L2', 'L3']);

/** 공개용 결과 → VerifyResult(모양이 틀리면 null — 그 항목은 "확인 중"으로) */
export function verifiedFrom(result: unknown): VerifyResult | null {
  const p = pickPublicResult(result);
  const counts = p.counts as VerifyResult['counts'] | undefined;
  if (typeof p.level !== 'string' || !LEVELS.has(p.level) || !counts || typeof counts.attempted !== 'number') return null;
  return {
    level: p.level as VerifyResult['level'],
    consistency: (p.consistency as VerifyResult['consistency']) ?? 'single',
    freshness: p.freshness === 'stale' ? 'stale' : 'fresh',
    price_position: (p.price_position as VerifyResult['price_position']) ?? 'unknown',
    next_actions: Array.isArray(p.next_actions) ? (p.next_actions as VerifyResult['next_actions']) : [],
    refund: p.refund === true,
    counts: { attempted: counts.attempted, answered: counts.answered ?? 0, yes: counts.yes ?? 0, no: counts.no ?? 0 },
    median_asking: typeof p.median_asking === 'number' ? p.median_asking : null,
    latest_answer_at: typeof p.latest_answer_at === 'string' ? p.latest_answer_at : null,
    notes: [],
  };
}

export type ItemState = 'checking' | 'done' | 'refunded';

export function itemStateOf(it: ServerItemRow): ItemState {
  const p = pickPublicResult(it.result);
  if (p.refunded === true) return 'refunded';
  if ((it.status === 'done' || it.status === 'unreachable') && verifiedFrom(it.result)) return 'done';
  return 'checking';
}

export function toReportModel(req: ServerRequestRow, items: readonly ServerItemRow[], nameOf: (cx: string) => string, now: Date = new Date()): ReportRequest {
  return {
    id: req.id,
    requested_at: req.created_at,
    now: now.toISOString(),
    items: items
      .filter((it) => it.status !== 'skipped')
      .map(
        (it): ReportItem => ({
          cx_id: it.complex_id,
          name: nameOf(it.complex_id),
          area_band: it.area_band ?? '30',
          estimate: null,
          brokers: {},
          calls: [],
          verified: verifiedFrom(it.result),
          state: itemStateOf(it),
        }),
      ),
  };
}
