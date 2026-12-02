/**
 * A13d-3a 팀원 테스트 화면 단계 기록 — 서버·화면 공용 규칙(이름 목록·기간·상한).
 * 저장하는 것은 이벤트 이름·경로(쿼리 없음)·탭마다 무작위 세션 id·시각뿐. **값·금액·입력 내용은 저장하지 않는다.**
 */
export const TEST_EVENTS = [
  'start_open',
  'start_done',
  'list_open',
  'list_tab',
  'complex_open',
  'cart_add',
  'cart_remove',
  'check_step_1',
  'check_step_2',
  'check_step_3',
  'check_step_4',
  'check_step_5',
  'check_submit',
  'pay_open',
  'pay_done',
  'report_open',
  'feedback_open',
  'feedback_sent',
] as const;
export type TestEventName = (typeof TEST_EVENTS)[number];
export const isTestEvent = (x: unknown): x is TestEventName => typeof x === 'string' && (TEST_EVENTS as readonly string[]).includes(x);

/** 이 날(서울 날짜)까지만 받는다. 환경 변수 TEST_EVENTS_UNTIL로 **앞당기기만** 할 수 있다 */
export const TEST_EVENTS_UNTIL_DEFAULT = '2027-01-10';
/** 1분 상한(화면도 서버도) */
export const TEST_EVENTS_PER_MIN = 30;

/** 순수: 기본값과 환경 변수 중 이른 날(형식이 틀리면 기본값) */
export function testEventsUntil(envValue: string | undefined): string {
  const v = (envValue ?? '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(v) && v < TEST_EVENTS_UNTIL_DEFAULT ? v : TEST_EVENTS_UNTIL_DEFAULT;
}

/** 순수: 서울 날짜(YYYY-MM-DD) */
export const seoulDate = (d: Date): string => new Date(d.getTime() + 9 * 3_600_000).toISOString().slice(0, 10);

/** 순수: 그 시각에 아직 받는가(서울 날짜 ≤ until) */
export const testEventsOpen = (now: Date, until: string): boolean => seoulDate(now) <= until;

/** 순수: 세션 id 모양(화면이 만든 무작위 글) */
export const isSessionId = (x: unknown): x is string => typeof x === 'string' && /^[a-z0-9-]{8,64}$/.test(x);
