/** A08 처리 함수 공용: 의존성 묶음과 로그인 확인. */
import type { AuthUser, ServerDb } from '../db';
import { bearer, fail } from '../http';
import type { LogFn } from '../log';
import { fakeProvider, type PaymentProvider } from '../pay/provider';
import type { ApprovedScript } from '../approvedScripts';
import type { RateLimiter } from '../rateLimit';

export interface ServerDeps {
  /** null이면 서버 꺼짐(SERVER_ENABLED가 'true'가 아니거나 키 없음) → 503 SERVER_DISABLED */
  db: ServerDb | null;
  now: () => Date;
  log: LogFn;
  /** 코드 상수 H62B_APPROVED(시험에서만 바꿔 끼움) */
  h62bApproved: boolean;
  /** A10 결제 공급자(기본 fake). toss인데 test_ 키가 아니면 LIVE_KEY_BLOCKED를 던진다 */
  pay?: () => PaymentProvider;
  /** A11b-2 승인된 대본 목록(기본 generated/approved-scripts.json — 시험에서만 바꿔 끼움) */
  approvedScripts?: readonly ApprovedScript[];
  /** A13-3 토스 클라이언트 키(공개 값) — `test_`로 시작할 때만 값, 아니면 null(S7) */
  tossClientKey?: string | null;
  /** A13d-2 속도 제한 — Upstash(환경 변수 둘 다 있을 때) 또는 null(DB 행 수 세기, 기본) */
  rateLimiter?: RateLimiter | null;
  /** A13d-3a 테스트 기록을 받는 마지막 서울 날짜(기본 2027-01-10, 환경 변수 TEST_EVENTS_UNTIL로 앞당기기만) */
  testEventsUntil?: string;
}

/** 공급자 얻기 — 막힘(LIVE_KEY_BLOCKED)이면 503 PAYMENT_BLOCKED 응답 */
export function payProvider(deps: ServerDeps): { ok: true; provider: PaymentProvider } | { ok: false; res: Response } {
  try {
    return { ok: true, provider: (deps.pay ?? (() => fakeProvider))() };
  } catch {
    deps.log('pay.provider', { status: 503, blocked: true });
    return { ok: false, res: fail(503, 'PAYMENT_BLOCKED') };
  }
}

/** H-62b 전에는 테스터만 서버 쓰기(403 BETA_ONLY) */
export async function testerGate(user: AuthUser, db: ServerDb, deps: ServerDeps, event: string): Promise<Response | null> {
  if (deps.h62bApproved || (await db.isTester(user))) return null;
  deps.log(event, { status: 403 });
  return fail(403, 'BETA_ONLY');
}

export type AuthOk = { ok: true; user: AuthUser; db: ServerDb };
export type AuthResult = AuthOk | { ok: false; res: Response };

/** 서버 켜짐 → 토큰 → 사용자 순서. 실패 코드: 503 SERVER_DISABLED · 401 UNAUTHORIZED */
export async function authenticate(req: Request, deps: ServerDeps): Promise<AuthResult> {
  if (!deps.db) return { ok: false, res: fail(503, 'SERVER_DISABLED') };
  const token = bearer(req);
  if (!token) return { ok: false, res: fail(401, 'UNAUTHORIZED') };
  let user: AuthUser | null;
  try {
    user = await deps.db.getUser(token);
  } catch {
    user = null;
  }
  if (!user) return { ok: false, res: fail(401, 'UNAUTHORIZED') };
  return { ok: true, user, db: deps.db };
}
