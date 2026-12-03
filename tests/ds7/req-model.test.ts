// @vitest-environment jsdom
/** DS7 순수 규칙: 연락처 모양 막기 · 세션 메모·단계 복원 · 결제 실패 코드 표 · 상태 이름 표 · 진행 단계 · 보고서 줄 · 새 디자인 주소 갈림 · 옛 상세 넘기기 주소 */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  clampStep,
  dayText,
  hasContactLike,
  initialStep,
  MEMO_KEY,
  needsPay,
  payFailText,
  progressOf,
  readMemos,
  rememberStep,
  reportRows,
  statusKind,
  statusText,
  writeMemo,
} from '../../src/app/v2/req/reqModel';
import { plainCheck as P } from '../../src/copy/plainCheck';
import { v2RouteOf, V2_ROUTE_LIST } from '../../src/app/v2/uiRoute';
import { newDetailHref } from '../../src/app/v2/complexGateHref';
import type { VerifyResult } from '../../src/engine/verification/level';

beforeEach(() => sessionStorage.clear());

describe('DS7 연락처 모양 막기', () => {
  it.each([
    '010-1234-5678',
    '01012345678',
    '010 1234 5678',
    '+82 10-1234-5678',
    '전화 02-123-4567 주세요',
    'me@example.com 으로',
    '900101-1234567',
    '9001011234567',
    '０１０-１２３４-５６７８',
  ])('막음: %s', (s) => expect(hasContactLike(s)).toBe(true));
  it.each(['30평대 남향인지요', '관리비가 얼마인지', '2027년 3월에 들어갈 수 있나요', '101동 15층', '주차 1.5대인지', '84㎡ 2개 있나요', ''])('통과: %s', (s) => expect(hasContactLike(s)).toBe(false));
});

describe('DS7 세션 메모(이 기기 · 이 세션만)', () => {
  it('정상 메모는 저장, 연락처 모양은 저장하지 않음(값을 남기지 않음)', () => {
    expect(writeMemo('kapt:A1', '남향인지 물어봐 주세요')).toBe(true);
    expect(readMemos()).toEqual({ 'kapt:A1': '남향인지 물어봐 주세요' });
    expect(writeMemo('kapt:A1', '010-1234-5678로 연락 주세요')).toBe(false);
    expect(readMemos()['kapt:A1']).toBe('남향인지 물어봐 주세요');
    expect(sessionStorage.getItem(MEMO_KEY)).not.toContain('010');
  });
  it('100자로 자르고 빈 글이면 지움, 저장값에 연락처 모양이 섞이면 읽을 때 버림', () => {
    writeMemo('a', 'x'.repeat(150));
    expect(readMemos().a).toHaveLength(100);
    writeMemo('a', '   ');
    expect(readMemos().a).toBeUndefined();
    sessionStorage.setItem(MEMO_KEY, JSON.stringify({ b: 'me@x.com', c: '좋아요' }));
    expect(readMemos()).toEqual({ c: '좋아요' });
  });
  it('단계: 주소가 먼저, 없으면 로그인 왕복 때 둔 단계(한 번만)', () => {
    expect(initialStep('?step=2')).toBe(2);
    expect(initialStep('?step=9')).toBe(1);
    rememberStep(3);
    expect(initialStep('')).toBe(3);
    expect(initialStep('')).toBe(1);
    expect(clampStep(0)).toBe(1);
  });
});

describe('DS7 결제 실패 코드 → 쉬운 말', () => {
  it('표의 모든 코드가 한 줄, 모르는 코드는 UNKNOWN', () => {
    for (const [code, text] of Object.entries(P.pay.reason)) {
      expect(payFailText(code)).toBe(text);
      expect(text.length).toBeGreaterThan(0);
      expect(text).not.toMatch(/[A-Z_]{4,}/);
    }
    expect(payFailText('WHATEVER')).toBe(P.pay.reason.UNKNOWN);
    expect(payFailText(null)).toBe(P.pay.reason.UNKNOWN);
  });
  it('서버 결제 처리 오류 코드가 표에 모두 있음', () => {
    for (const c of ['AMOUNT_MISMATCH', 'NOT_SUBMITTED', 'NO_REQUEST', 'NO_ORDER', 'ORDER_NOT_PENDING', 'PROVIDER_MISMATCH', 'RATE_LIMITED', 'PAYMENT_BLOCKED', 'BETA_ONLY', 'SERVER_DISABLED', 'UNAUTHORIZED'])
      expect(P.pay.reason[c], c).toBeTruthy();
  });
});

describe('DS7 요청 상태 이름', () => {
  it('접수·확인 중·결과·환불 쉬운 말', () => {
    expect(statusText('submitted')).toBe('접수했어요');
    expect(statusText('paid')).toBe('확인하고 있어요');
    expect(statusText('in_progress')).toBe('확인하고 있어요');
    expect(statusText('done')).toBe('결과가 나왔어요');
    expect(statusText('refunded')).toBe('환불했어요');
    expect(statusKind('done')).toBe('ok');
    expect(statusKind('refunded')).toBe('no');
    expect(statusKind('???')).toBe('unknown');
  });
  it('진행 단계와 결제 버튼', () => {
    expect([progressOf('submitted'), progressOf('paid'), progressOf('in_progress'), progressOf('done'), progressOf('refunded')]).toEqual([0, 1, 1, 2, -1]);
    expect(needsPay('submitted')).toBe(true);
    expect(needsPay('paid')).toBe(false);
  });
  it('날짜는 서울 시각(UTC 저녁 → 서울 다음 날)', () => {
    expect(dayText('2026-12-02T16:30:00.000Z')).toBe('12월 3일');
    expect(dayText('2026-12-02T14:00:00+09:00')).toBe('12월 2일');
    expect(dayText('nope')).toBe('');
  });
});

describe('DS7 보고서 줄', () => {
  const base: VerifyResult = {
    level: 'L2',
    consistency: 'consistent',
    freshness: 'fresh',
    price_position: 'unknown',
    next_actions: [],
    refund: false,
    counts: { attempted: 3, answered: 2, yes: 2, no: 0 },
    median_asking: null,
    latest_answer_at: '2026-12-02T14:00:00+09:00',
    notes: [],
  };
  it('있다·같다·최근 → 맞아요, 가격 답 없음·방문 없음 → 확인 불가', () => {
    expect(reportRows(base).map((r) => [r.key, r.kind])).toEqual([
      ['listing', 'ok'],
      ['price', 'unknown'],
      ['same', 'ok'],
      ['fresh', 'ok'],
      ['visit', 'unknown'],
    ]);
  });
  it('답 없음 → 확인 불가, 섞임·오래됨 → 아니에요, L3 → 방문 맞아요', () => {
    const none = reportRows({ ...base, level: 'L0', counts: { attempted: 3, answered: 0, yes: 0, no: 0 } });
    expect(none.map((r) => r.kind)).toEqual(['unknown', 'unknown', 'unknown', 'unknown', 'unknown']);
    const bad = reportRows({ ...base, consistency: 'mixed_availability', freshness: 'stale', counts: { attempted: 2, answered: 2, yes: 0, no: 2 } });
    expect(bad.map((r) => r.kind)).toEqual(['no', 'unknown', 'no', 'no', 'unknown']);
    expect(reportRows({ ...base, level: 'L3' })[4]!.kind).toBe('ok');
  });
  it('부르는 가격: 숫자 없이 추정 범위와의 자리만', () => {
    const at = (p: VerifyResult['price_position']) => reportRows({ ...base, median_asking: 1_800_000_000, price_position: p })[1]!;
    expect([at('in_range').kind, at('above').kind, at('below_15').kind, at('unknown').kind]).toEqual(['ok', 'no', 'no', 'unknown']);
    for (const p of ['in_range', 'above', 'below_15', 'unknown'] as const) expect(at(p).line).not.toMatch(/\d/);
  });
});

describe('DS7 새 디자인 주소 갈림(D434)', () => {
  it('DS8: 사용자 화면 주소 12개(스위치 표는 지움)', () =>
    expect([...V2_ROUTE_LIST]).toEqual(['/', '/start', '/import', '/profile', '/list', '/login', '/watch', '/check/new', '/me', '/me/requests/', '/report/', '/pay/']));
  it.each([
    ['/check/new', '/check/new'],
    ['/me', '/me'],
    ['/me/', '/me'],
    ['/me/requests/abc', '/me/requests/'],
    ['/me/requests/abc/report', '/me/requests/'],
    ['/report/abc', '/report/'],
    ['/pay/abc', '/pay/'],
    ['/pay/success', '/pay/'],
    ['/pay/fail', '/pay/'],
    ['/report', null],
    ['/ops', null],
    ['/complex/kapt-A1', null],
    ['/list/x', null],
    ['/me/requests', null],
  ])('%s → %s', (p, want) => expect(v2RouteOf(p)).toBe(want));
});

describe('DS7-4 옛 상세 넘기기 주소', () => {
  it.each([
    ['kapt-A13583507', '/list?c=kapt-A13583507&d=1'],
    ['kapt:A13583507', '/list?c=kapt-A13583507&d=1'],
    ['aptseq-11680-4795', '/list?c=aptseq-11680-4795&d=1'],
    ['OF-1168010100-69ae6031', '/list?c=OF-1168010100-69ae6031&d=1'],
    ['%3Cscript%3E', '/list?c=-&d=1'],
    ['', '/list?c=-&d=1'],
  ])('%s → %s', (id, want) => expect(newDetailHref(id)).toBe(want));
});
