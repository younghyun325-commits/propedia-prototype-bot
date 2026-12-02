/**
 * A13d-3a 테스트 기록기(늦게 받는 묶음). 로그인한 **테스터에게만** `POST /api/test-event {session_id, event, route}`.
 * - 테스터 확인: /api/me 한 번(탭마다, 결과 기억). 테스터가 아니면 그 탭에서 다시 묻지 않고 끈다.
 * - 세션 id: 탭마다 무작위(sessionStorage). 경로는 쿼리·해시 없는 pathname만. 값·금액·입력 내용은 보내지 않는다.
 * - 1분에 30개 상한(넘으면 버림). 기간(기본 2027-01-10) 뒤에는 서버가 410 → 그 탭에서 끔. 모든 실패는 삼킨다.
 */
import { getSupabase } from '../../lib/supabase/client';
import { callApi, fetchMe } from '../auth/serverApi';
import { isTestEvent, TEST_EVENTS_PER_MIN, type TestEventName } from '../../shared/testEvents';

export const SESSION_KEY = 'propedia-test-session';

let state: 'unknown' | 'checking' | 'on' | 'off' = 'unknown';
let checking: Promise<boolean> | null = null;
const sent: number[] = [];

/** 탭마다 무작위 세션 id(사용자 id와 무관) */
export function sessionId(): string {
  try {
    const cur = sessionStorage.getItem(SESSION_KEY);
    if (cur && /^[a-z0-9-]{8,64}$/.test(cur)) return cur;
    const v = globalThis.crypto.randomUUID();
    sessionStorage.setItem(SESSION_KEY, v);
    return v;
  } catch {
    return globalThis.crypto.randomUUID();
  }
}

/** 순수: 최근 1분 보낸 시각 목록으로 더 보낼 수 있는가(보낼 수 있으면 목록에 더함) */
export function underMinuteCap(times: number[], now: number, cap = TEST_EVENTS_PER_MIN): boolean {
  while (times.length && times[0]! <= now - 60_000) times.shift();
  if (times.length >= cap) return false;
  times.push(now);
  return true;
}

async function token(): Promise<string | null> {
  const client = await getSupabase();
  if (!client) return null;
  const { data } = await client.auth.getSession();
  return data.session?.access_token ?? null;
}

async function isTester(t: string): Promise<boolean> {
  if (state === 'on') return true;
  if (state === 'off') return false;
  if (!checking) {
    state = 'checking';
    checking = fetchMe(t).then((r) => {
      state = r.ok && r.data.isTester ? 'on' : 'off';
      return state === 'on';
    });
  }
  return checking;
}

export async function record(event: TestEventName, route: string): Promise<void> {
  try {
    if (state === 'off' || !isTestEvent(event)) return;
    const t = await token();
    if (!t || !(await isTester(t))) return;
    if (!underMinuteCap(sent, Date.now())) return;
    const r = await callApi('/api/test-event', t, { session_id: sessionId(), event, route: route.split(/[?#]/)[0] });
    if (!r.ok && (r.status === 410 || r.status === 403)) state = 'off';
  } catch {
    /* 화면에 영향 없음 */
  }
}

/** 시험용 */
export function __resetRecorderForTest(): void {
  state = 'unknown';
  checking = null;
  sent.length = 0;
}
