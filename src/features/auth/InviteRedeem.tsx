/**
 * A13d-3c `/me` "초대 코드 입력" — 테스터가 아닌 로그인 사용자에게만. 영현 님이 `npm run tester:invite`로 만든 1회용 코드를 넣으면
 * 서버(`POST /api/invite/redeem`)가 카카오 id(없으면 이메일)를 테스터 목록에 넣는다. 코드는 저장하지 않고(입력 칸만) 주소·로그에도 넣지 않는다.
 */
import { useId, useState } from 'react';
import { callApi } from './serverApi';
import { AUTH_COPY as C } from './authModel';

const MSG: Record<string, string> = {
  INVALID_CODE: C.inviteInvalid,
  BAD_BODY: C.inviteInvalid,
  ALREADY_TESTER: C.inviteAlready,
  RATE_LIMITED: C.inviteRateLimited,
};

export default function InviteRedeem({ token, onDone }: { token: string; onDone: () => void }) {
  const id = useId();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || busy) return;
    setBusy(true);
    const r = await callApi<{ ok: true }>('/api/invite/redeem', token, { code: code.trim() });
    setBusy(false);
    if (r.ok) {
      setCode('');
      setMsg({ ok: true, text: C.inviteDone });
      onDone();
    } else setMsg({ ok: false, text: MSG[r.code] ?? C.inviteFailed });
  };
  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-2 rounded-card border border-border p-3" data-testid="me-invite">
      <label htmlFor={id} className="block text-sm font-medium">
        {C.inviteLabel}
      </label>
      <p className="text-xs text-ink-sub">{C.inviteHelp}</p>
      <div className="flex gap-2">
        <input
          id={id}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={20}
          className="min-h-11 min-w-0 flex-1 rounded-control border border-border px-3 font-mono text-base uppercase"
          data-testid="me-invite-input"
        />
        <button type="submit" disabled={busy || !code.trim()} className="min-h-11 shrink-0 rounded-control border border-primary px-3 text-sm font-semibold text-primary-ink disabled:opacity-50" data-testid="me-invite-submit">
          {C.inviteButton}
        </button>
      </div>
      {msg ? (
        <p role="status" className={`text-sm ${msg.ok ? 'text-ink' : 'text-warn-text'}`} data-testid="me-invite-msg">
          {msg.text}
        </p>
      ) : null}
    </form>
  );
}
