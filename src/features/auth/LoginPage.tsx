/**
 * A08-2 `/login` — 카카오 + 이메일 매직링크(D350). 로그인은 확인 요청을 보낼 때만 요구한다.
 * 카카오는 닉네임만 받는다(이메일 동의 항목 없음). 이메일 링크는 이미 등록된 테스터 계정만 받는다(shouldCreateUser: false — D351).
 */
import { useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { AUTH_COPY as C, looksLikeEmail, safeNext } from './authModel';
import { classifyOtpError, OTP_ERROR_TEXT, RESEND_COOLDOWN_S, type OtpErrorKind } from './authErrors';
import { useSession } from './useSession';

const callbackUrl = (next: string) => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

/** P00-2 다시 받기 대기 — 메모리에만(새로 고침하면 풀림). 남은 초를 1초마다 다시 셈. */
function useCooldown(): [number, () => void] {
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (until <= now) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [until, now]);
  const left = Math.max(0, Math.ceil((until - now) / 1000));
  return [
    left,
    () => {
      const n = Date.now();
      setNow(n);
      setUntil(n + RESEND_COOLDOWN_S * 1000);
    },
  ];
}

export default function LoginPage() {
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const s = useSession();
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string; code?: OtpErrorKind } | null>(null);
  const [busy, setBusy] = useState(false);
  const [left, startCooldown] = useCooldown();

  if (s.status === 'signed_in') return <Navigate to={next} replace />;

  const kakao = async () => {
    if (s.status !== 'signed_out') return;
    setBusy(true);
    const { error } = await s.client.auth.signInWithOAuth({ provider: 'kakao', options: { redirectTo: callbackUrl(next), scopes: 'profile_nickname' } });
    if (error) {
      setMsg({ kind: 'err', text: C.oauthFailed });
      setBusy(false);
    }
  };
  const sendLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (s.status !== 'signed_out') return;
    if (!looksLikeEmail(email)) {
      setMsg({ kind: 'err', text: C.emailInvalid });
      return;
    }
    if (left > 0) return;
    setBusy(true);
    startCooldown();
    const { error } = await s.client.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: callbackUrl(next), shouldCreateUser: false } });
    setBusy(false);
    if (error) {
      const code = classifyOtpError(error);
      setMsg({ kind: 'err', text: OTP_ERROR_TEXT[code], code });
    } else setMsg({ kind: 'ok', text: C.emailSent });
  };

  const disabled = s.status !== 'signed_out' || busy;
  return (
    <section className="space-y-4" data-testid="login-page" data-text-budget="login" data-session={s.status} data-ready={s.status === 'loading' ? undefined : 'login'}>
      <h1 className="text-xl font-bold" data-testid="page-title" data-role="title">
        {C.loginTitle}
      </h1>
      <p className="text-sm text-ink-sub">{C.loginLead}</p>
      {s.status === 'none' ? (
        <p className="rounded-card border border-border p-3 text-sm text-warn-text" role="status" data-testid="login-not-ready">
          {C.notReady}
        </p>
      ) : null}
      <button
        type="button"
        onClick={() => void kakao()}
        disabled={disabled}
        className="flex min-h-11 w-full items-center justify-center rounded-control bg-[#FEE500] px-4 text-sm font-semibold text-[#191600] disabled:opacity-50"
        data-testid="login-kakao"
      >
        {C.kakao}
      </button>
      <details className="rounded-card border border-border p-3" data-testid="login-email-more">
        <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium" data-testid="login-email-summary">
          {C.emailMore}
        </summary>
      <form onSubmit={(e) => void sendLink(e)} className="mt-2 space-y-2" data-testid="login-email-form">
        <label htmlFor="login-email" className="block text-sm font-medium">
          {C.emailLabel}
        </label>
        <input
          id="login-email"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={disabled}
          className="min-h-11 w-full rounded-control border border-border px-3 text-base"
          data-testid="login-email"
        />
        <button
          type="submit"
          disabled={disabled || left > 0}
          className="flex min-h-11 w-full items-center justify-center rounded-control border border-primary px-4 text-sm font-semibold text-primary-ink disabled:opacity-50"
          data-testid="login-email-send"
          data-cooldown={left}
        >
          {left > 0 ? C.emailResend(left) : C.emailButton}
        </button>
      </form>
      </details>
      {msg ? (
        <div role="status" data-testid="login-msg-box">
          <p className={`text-sm ${msg.kind === 'ok' ? 'text-ink' : 'text-warn-text'}`} data-testid="login-msg">
            {msg.text}
          </p>
          {msg.code ? (
            <p className="text-xs text-ink-sub" data-testid="login-msg-code">
              {msg.code}
            </p>
          ) : null}
        </div>
      ) : null}
      <p className="text-xs text-ink-sub">{C.testerNote}</p>
      <Link to="/" className="inline-flex min-h-11 items-center text-sm font-medium text-primary-ink underline">
        처음으로
      </Link>
    </section>
  );
}
