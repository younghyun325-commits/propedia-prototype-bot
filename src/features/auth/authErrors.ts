/**
 * P00(A13) 로그인 실패를 안전한 분류 코드로만 나눈다. 오류 원문·이메일·토큰·주소는 쓰지 않는다(status·code·name만 읽음).
 * 코드 이름은 설치본 @supabase/auth-js의 ErrorCode(lib/error-codes.d.ts)와 AuthPKCECodeVerifierMissingError(code `pkce_code_verifier_not_found`)를 따른다.
 */

export type OtpErrorKind = 'RATE_LIMIT' | 'NOT_INVITED' | 'OTHER';
export type CallbackFailKind = 'LINK_EXPIRED' | 'OTHER_BROWSER' | 'PROVIDER_ERROR' | 'NO_SESSION';
export type CallbackOutcome = { kind: 'ok'; next: string } | { kind: 'BAD_NEXT'; next: string } | { kind: 'fail'; reason: CallbackFailKind };

interface ErrLike {
  status?: unknown;
  code?: unknown;
  name?: unknown;
}

const RATE_CODES = new Set(['over_email_send_rate_limit', 'over_request_rate_limit']);
const NOT_INVITED_CODES = new Set(['otp_disabled', 'signup_disabled', 'user_not_found']);
const EXPIRED_CODES = new Set(['otp_expired', 'flow_state_expired']);

const fieldOf = (err: unknown, k: keyof ErrLike): unknown => (err && typeof err === 'object' ? (err as ErrLike)[k] : undefined);

/** 순수: signInWithOtp 오류 → 분류. 모르는 입력은 OTHER. */
export function classifyOtpError(err: unknown): OtpErrorKind {
  const status = fieldOf(err, 'status');
  const code = fieldOf(err, 'code');
  if (status === 429 || (typeof code === 'string' && RATE_CODES.has(code))) return 'RATE_LIMIT';
  if (typeof code === 'string' && NOT_INVITED_CODES.has(code)) return 'NOT_INVITED';
  return 'OTHER';
}

export const OTP_ERROR_TEXT: Record<OtpErrorKind, string> = {
  RATE_LIMIT: '메일을 너무 자주 요청했어요. 약 1시간 뒤에 다시 시도해 주세요.',
  NOT_INVITED: '초대된 테스터 이메일이 아니에요. 운영자에게 등록을 요청해 주세요.',
  OTHER: '링크를 보내지 못했어요. 잠시 뒤 다시 시도해 주세요.',
};

export const CALLBACK_FAIL_TEXT: Record<CallbackFailKind, string> = {
  LINK_EXPIRED: '링크가 만료됐거나 이미 사용됐어요. 새 링크를 받아 같은 브라우저에서 열어 주세요.',
  OTHER_BROWSER: '링크를 요청한 브라우저에서 열어 주세요.',
  PROVIDER_ERROR: '로그인을 취소했거나 서비스 설정 문제로 끝내지 못했어요.',
  NO_SESSION: '로그인을 끝내지 못했어요. 다시 로그인해 주세요.',
};

export interface CallbackInput {
  /** 주소 쿼리와 해시(# 뒤)를 합친 값 — Supabase는 PKCE면 쿼리, 암묵 흐름이면 해시에 오류를 싣는다 */
  params: URLSearchParams;
  /** 세션 확정 중 SDK가 돌려준 오류(없으면 null) */
  initError: unknown;
  hasSession: boolean;
  /** 원래 `?next=` 값이 허용 목록 안이었는지 */
  nextAllowed: boolean;
  next: string;
}

/** 순수: 콜백 결과 분류. 판정 순서 = 주소 오류(만료 → 그 밖) → SDK 교환 오류 → 세션 없음 → next. */
export function classifyCallback(i: CallbackInput): CallbackOutcome {
  const errorCode = i.params.get('error_code');
  if (errorCode && EXPIRED_CODES.has(errorCode)) return { kind: 'fail', reason: 'LINK_EXPIRED' };
  if (i.params.has('error') || i.params.has('error_description') || errorCode) return { kind: 'fail', reason: 'PROVIDER_ERROR' };
  if (i.initError) {
    const code = fieldOf(i.initError, 'code');
    if (typeof code === 'string' && EXPIRED_CODES.has(code)) return { kind: 'fail', reason: 'LINK_EXPIRED' };
    return { kind: 'fail', reason: 'OTHER_BROWSER' };
  }
  if (!i.hasSession) return { kind: 'fail', reason: 'NO_SESSION' };
  return i.nextAllowed ? { kind: 'ok', next: i.next } : { kind: 'BAD_NEXT', next: '/me' };
}

/** 순수: location의 쿼리와 해시를 한 묶음으로 */
export function paramsOf(search: string, hash: string): URLSearchParams {
  const p = new URLSearchParams(search);
  const h = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
  for (const [k, v] of h) if (!p.has(k)) p.set(k, v);
  return p;
}

/** 이메일 링크 다시 받기 대기 시간(초) */
export const RESEND_COOLDOWN_S = 60;
