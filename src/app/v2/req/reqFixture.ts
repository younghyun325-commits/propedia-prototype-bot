/**
 * DS7 확인 요청·결제·내 결과·요청 상세·보고서 화면의 가상 자료(글 검사 src/copy/v2Screens·시험 공용). 화면 코드는 쓰지 않는다.
 * 단지 이름·숫자는 모두 가상. 사무소 이름·연락처·금액(서버 값 대신 4,900원 — pricing.yaml과 같은 자리 값)만 있다.
 */
import type { CheckNewV2ViewProps } from './CheckNewV2';
import type { MeRequestCard } from './MeV2';
import type { RequestItemView } from './RequestV2';
import type { ReportRequest } from '../../report/reportTypes';
import type { VerifyResult } from '../../../engine/verification/level';

const noop = () => {};
const noopOk = () => true;

export const REQ_FIXTURE: CheckNewV2ViewProps = {
  step: 1,
  cx: [
    { cx_id: 'fx:1', url_id: 'fx-1', name: '가상 첫째 단지', typeLabel: '아파트', match: { n: 3, m: 4 }, brokers: 4, bands: ['20', '30'], area: '30' },
    { cx_id: 'fx:2', url_id: 'fx-2', name: '가상 둘째 단지', typeLabel: '아파트', match: { n: 4, m: 4 }, brokers: 3, bands: ['30'], area: '30' },
    { cx_id: 'fx:3', url_id: 'fx-3', name: '가상 셋째 단지', typeLabel: '오피스텔', match: null, brokers: 2, bands: [], area: null },
  ],
  state: 'ready',
  questions: [
    { id: 'listing_exists', on: true, locked: true },
    { id: 'asking_price', on: true, locked: false },
    { id: 'floor', on: false, locked: false },
    { id: 'move_in_date', on: true, locked: false },
  ],
  toggles: [
    { id: 'budget', on: false },
    { id: 'move_in', on: true },
    { id: 'use', on: true },
    { id: 'homes', on: false },
  ],
  memos: {},
  scripts: [{ cx_id: 'fx:1', name: '가상 첫째 단지', lines: ['안녕하세요.', '가상 대본 줄이에요.'], meta: 'v1 · 0a1b2c3d' }],
  consents: [
    { id: 'server_store', title: '확인 요청 내용을 저장해요', required: true, enabled: true, body: ['가상 본문'] },
    { id: 'call_proxy', title: '중개사무소에 대신 물어봐요', required: true, enabled: true, body: ['가상 본문'] },
  ],
  draft: true,
  checked: {},
  serverOn: true,
  sending: false,
  sendErr: null,
  removed: null,
  onStep: noop,
  onRemove: noop,
  onUndo: noop,
  onArea: noop,
  onQuestion: noop,
  onToggle: noop,
  onMemo: noopOk,
  onCheck: noop,
  onSend: noop,
  onRetry: noop,
};

export const ME_FIXTURE: MeRequestCard[] = [
  { id: 'rv-req-1', status: 'submitted', created_at: '2026-12-02T05:00:00.000Z', count: 1 },
  { id: 'rv-req-2', status: 'done', created_at: '2026-11-30T05:00:00.000Z', count: 3 },
];

export const REQ_ITEMS = (status: 'submitted' | 'done'): RequestItemView[] =>
  status === 'submitted'
    ? [{ id: 'i1', name: '가상 첫째 단지', band: '30', status: 'queued', state: 'checking' }]
    : [
        { id: 'i1', name: '가상 첫째 단지', band: '30', status: 'done', state: 'done' },
        { id: 'i2', name: '가상 둘째 단지', band: '30', status: 'unreachable', state: 'refunded' },
      ];

const V = (over: Partial<VerifyResult>): VerifyResult => ({
  level: 'L2',
  consistency: 'consistent',
  freshness: 'fresh',
  price_position: 'in_range',
  next_actions: [],
  refund: false,
  counts: { attempted: 3, answered: 2, yes: 2, no: 0 },
  median_asking: null,
  latest_answer_at: '2026-12-02T14:00:00+09:00',
  notes: [],
  ...over,
});

export const REPORT_FIXTURE: ReportRequest = {
  id: 'rv-req-2',
  requested_at: '2026-11-30T14:00:00+09:00',
  now: '2026-12-02T15:00:00+09:00',
  items: [
    { cx_id: 'fx:1', name: '가상 첫째 단지', area_band: '30', estimate: null, brokers: {}, calls: [], verified: V({}), state: 'done' },
    { cx_id: 'fx:2', name: '가상 둘째 단지', area_band: '20', estimate: null, brokers: {}, calls: [], verified: V({ level: 'L3', counts: { attempted: 2, answered: 2, yes: 2, no: 0 } }), state: 'done' },
    { cx_id: 'fx:3', name: '가상 셋째 단지', area_band: '30', estimate: null, brokers: {}, calls: [], verified: null, state: 'refunded' },
  ],
};
