/**
 * DS3-2 새 로그인 `/login`(시안 app-00). 가운데 앱 아이콘 → 가로 로고 → 제목 두 줄 → 카카오로 시작하기 → 접힌 "카카오 계정이 없으면"(이메일 링크, D379) → 로그인 없이 둘러보기.
 * 데스크톱은 가운데 480px 유리 카드 안에 같은 구성. 동작은 옛 로그인(src/features/auth/LoginPage)과 같다 — 카카오는 닉네임만(scopes profile_nickname),
 * 이메일 링크는 등록된 테스터만(shouldCreateUser false), 60초 다시 받기 대기, 오류 분류(P00 classifyOtpError) — 문구만 plain.login으로.
 */
import { useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { plainLogin } from '../../copy/plainLogin';
import { looksLikeEmail, safeNext } from '../../features/auth/authModel';
import { classifyOtpError, RESEND_COOLDOWN_S, type OtpErrorKind } from '../../features/auth/authErrors';
import { useSession } from '../../features/auth/useSession';
import Button from '../../ui/Button';
import GlassCard from '../../ui/GlassCard';
import Logo from '../../ui/Logo';
import { TwoLineTitle } from './parts';

const L = plainLogin;
const callbackUrl = (next: string) => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

/** 다시 받기 대기 — 메모리에만(새로 고침하면 풀림). 남은 초를 1초마다 다시 셈(옛 화면과 같은 규칙) */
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

type Msg = { kind: 'ok' | 'err'; text: string; code?: OtpErrorKind };

/** 화면 본문(세션 상태를 받아 그림 — 글 검사는 상태를 고정해 그린다) */
export function LoginV2Body({
  status,
  busy,
  left,
  msg,
  email,
  onEmail,
  onKakao,
  onSend,
}: {
  status: 'loading' | 'none' | 'signed_out' | 'signed_in';
  busy: boolean;
  left: number;
  msg: Msg | null;
  email: string;
  onEmail: (v: string) => void;
  onKakao: () => void;
  onSend: (e: React.FormEvent) => void;
  /** 글 검사용(폭에 따라 구성이 같아 쓰지 않음) */
  viewport?: 'mobile' | 'desktop';
}) {
  const disabled = status !== 'signed_out' || busy;
  const inner = (
    <>
      <div className="v2-login__brand">
        <Logo variant="icon" height={96} />
        <Logo variant="wordmark" height={40} />
        {/* DS10 S11(D540) 처음 보이는 글 줄이기 — 로고가 보이므로 제목은 화면 읽기 프로그램용으로만 */}
        <div className="pb-sr">
          <TwoLineTitle lines={L.title} hi={L.titleHi} testId="page-title" center />
        </div>
      </div>
      <div className="v2-login__actions">
        {status === 'none' && (
          <p className="v2-login__msg" role="status" data-testid="login-not-ready">
            {L.notReady}
          </p>
        )}
        <button type="button" className="v2-login__kakao" onClick={onKakao} disabled={disabled} data-testid="login-kakao">
          {L.kakao}
        </button>
        <details data-testid="login-email-more">
          <summary data-testid="login-email-summary" data-copy-role="disclosure">
            {L.emailMore} <span aria-hidden="true">⌄</span>
          </summary>
          <form onSubmit={onSend} data-testid="login-email-form">
            <label htmlFor="v2-login-email" className="pb-sr">
              {L.emailLabel}
            </label>
            <input
              id="v2-login-email"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder={L.emailLabel}
              value={email}
              onChange={(e) => onEmail(e.target.value)}
              disabled={disabled}
              data-testid="login-email"
            />
            <Button type="submit" variant="glass" full disabled={disabled || left > 0} data-testid="login-email-send" data-cooldown={left}>
              {left > 0 ? `${left}${L.emailResendSec}` : L.emailButton}
            </Button>
          </form>
          {/* DS10 S11(D540) 테스터 안내는 펼친 안쪽으로 */}
          <p className="v2-note" data-testid="login-tester-note">
            {L.tester}
          </p>
        </details>
        {msg && (
          <div role="status" data-testid="login-msg-box">
            <p className={`v2-login__msg${msg.kind === 'err' ? ' v2-error' : ''}`} data-testid="login-msg">
              {msg.text}
            </p>
            {msg.code && (
              <p className="v2-note" data-testid="login-msg-code">
                {msg.code}
              </p>
            )}
          </div>
        )}
        <Link to="/" className="v2-login__browse v2-link" data-testid="login-browse">
          {L.browse}
        </Link>
      </div>
    </>
  );
  return (
    <div className="v2-login" data-testid="login-v2" data-text-budget="login" data-session={status} data-ready={status === 'loading' ? undefined : 'login'}>
      {/* 카드는 늘 그린다(모바일은 CSS로 바탕 없이) — 폭 판정으로 감싸개를 바꾸면 접힌 이메일 칸이 다시 그려져 닫혀 버림 */}
      <GlassCard pad="lg" className="v2-login__card">
        {inner}
      </GlassCard>
    </div>
  );
}

export default function LoginV2() {
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const s = useSession();
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState<Msg | null>(null);
  const [busy, setBusy] = useState(false);
  const [left, startCooldown] = useCooldown();

  if (s.status === 'signed_in') return <Navigate to={next} replace />;

  const kakao = async () => {
    if (s.status !== 'signed_out') return;
    setBusy(true);
    const { error } = await s.client.auth.signInWithOAuth({ provider: 'kakao', options: { redirectTo: callbackUrl(next), scopes: 'profile_nickname' } });
    if (error) {
      setMsg({ kind: 'err', text: L.oauthFailed });
      setBusy(false);
    }
  };
  const sendLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (s.status !== 'signed_out') return;
    if (!looksLikeEmail(email)) {
      setMsg({ kind: 'err', text: L.emailInvalid });
      return;
    }
    if (left > 0) return;
    setBusy(true);
    startCooldown();
    const { error } = await s.client.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: callbackUrl(next), shouldCreateUser: false } });
    setBusy(false);
    if (error) {
      const code = classifyOtpError(error);
      setMsg({ kind: 'err', text: L.otpError[code], code });
    } else setMsg({ kind: 'ok', text: L.emailSent });
  };

  return <LoginV2Body status={s.status} busy={busy} left={left} msg={msg} email={email} onEmail={setEmail} onKakao={() => void kakao()} onSend={(e) => void sendLink(e)} />;
}
