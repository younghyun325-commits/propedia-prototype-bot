/** A08 처리 함수 공용: 의존성 묶음과 로그인 확인. */
import type { AuthUser, ServerDb } from '../db';
import { bearer, fail } from '../http';
import type { LogFn } from '../log';

export interface ServerDeps {
  /** null이면 서버 꺼짐(SERVER_ENABLED가 'true'가 아니거나 키 없음) → 503 SERVER_DISABLED */
  db: ServerDb | null;
  now: () => Date;
  log: LogFn;
  /** 코드 상수 H62B_APPROVED(시험에서만 바꿔 끼움) */
  h62bApproved: boolean;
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
