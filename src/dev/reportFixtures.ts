/**
 * A12a K 리포트 개발 픽스처 6종(개발 전용 — `/report/dev-<이름>`, 운영 빌드에 없음: check:dist가 `REPORT_FIXTURE_MARKER`를 막는다).
 * 단지 이름은 화면 확인용, 사무소 이름·호가·추정 범위는 모두 **가상 값**이다(실제 통화 결과가 아님).
 */
import { emptyResult } from '../engine/calls/resultSchema';
import type { VerifyCall } from '../engine/verification/level';
import type { PriceBasis } from '../engine/listup/types';
import type { ReportItem, ReportRequest } from '../app/report/reportTypes';

export const REPORT_FIXTURE_MARKER = 'propedia-dev-report-fixture';
export const REPORT_FIXTURE_NAMES = ['L1', 'L2', 'L3', 'mixed', 'below15', 'none'] as const;
export type ReportFixtureName = (typeof REPORT_FIXTURE_NAMES)[number];

const E = 100_000_000;
const NOW = '2026-12-02T18:00:00+09:00';
const REQ = '2026-12-01T10:00:00+09:00';
const EST: PriceBasis = { kind: 'estimate', area: '30', p50: 160_000, low80: 152_000, high80: 171_000, asOf: '2026-10', grade: 'A' };
const BROKERS = { R1: '[가상] 가나부동산', R2: '[가상] 다라공인중개사사무소', R3: '[가상] 마바부동산', R4: '[가상] 사아공인중개사사무소' };

function call(reg_no: string, at: string, over: Partial<VerifyCall>): VerifyCall {
  return { ...(emptyResult({ area_band: '30', called_at: at }) as VerifyCall), reg_no, duration_sec: 80, ...over } as VerifyCall;
}
const yes = (reg_no: string, at: string, lo: number, hi: number, over: Partial<VerifyCall> = {}) =>
  call(reg_no, at, { outcome: 'answered', listing_exists: 'yes', asking_min: lo, asking_max: hi, asking_readback_ok: true, floor_band: 'mid', move_in_from: '2027-03', tenant_status: 'tenant', listing_count_band: '1', ...over });
const no = (reg_no: string, at: string) => call(reg_no, at, { outcome: 'answered', listing_exists: 'no', tenant_status: 'unknown' });
const miss = (reg_no: string, at: string, outcome: VerifyCall['outcome'] = 'no_answer') => call(reg_no, at, { outcome, duration_sec: 20 });

const item = (calls: VerifyCall[], over: Partial<ReportItem> = {}): ReportItem => ({ cx_id: 'kapt:A13583507', name: '은마', area_band: '30', estimate: EST, brokers: BROKERS, calls, ...over });
const T = (h: number) => `2026-12-02T${String(h).padStart(2, '0')}:00:00+09:00`;

export const REPORT_FIXTURES: Record<ReportFixtureName, ReportRequest> = {
  L1: { id: 'dev-L1', requested_at: REQ, now: NOW, items: [item([yes('R1', T(10), 15.5 * E, 16 * E), miss('R2', T(11)), miss('R3', T(13), 'busy'), miss('R4', T(14))])] },
  L2: { id: 'dev-L2', requested_at: REQ, now: NOW, items: [item([yes('R1', T(10), 15.5 * E, 16 * E), yes('R2', T(11), 16 * E, 16 * E, { floor_band: 'high', move_in_from: 'now', tenant_status: 'none' })])] },
  L3: {
    id: 'dev-L3',
    requested_at: REQ,
    now: NOW,
    items: [item([yes('R1', T(10), 15.5 * E, 16 * E), yes('R2', T(11), 16 * E, 16 * E, { visit_slots: '토요일 오후 2시 이후' })])],
  },
  mixed: { id: 'dev-mixed', requested_at: REQ, now: NOW, items: [item([yes('R1', T(10), 16 * E, 16 * E), no('R2', T(11)), miss('R3', T(13))])] },
  below15: { id: 'dev-below15', requested_at: REQ, now: NOW, items: [item([yes('R1', T(10), 12 * E, 12 * E, { floor_band: 'low' }), yes('R2', T(11), 12.5 * E, 12.5 * E, { floor_band: 'low' })])] },
  none: {
    id: 'dev-none',
    requested_at: REQ,
    now: NOW,
    items: [
      item([no('R1', T(10)), no('R2', T(11))]),
      item([miss('R1', T(10)), miss('R2', T(11)), miss('R3', T(13), 'busy'), miss('R4', T(14))], { cx_id: 'kapt:A10027985', name: '강남자곡힐스테이트' }),
    ],
  },
};

export function reportFixture(id: string): ReportRequest | null {
  const name = id.replace(/^dev-/, '') as ReportFixtureName;
  return (REPORT_FIXTURE_NAMES as readonly string[]).includes(name) ? REPORT_FIXTURES[name] : null;
}
