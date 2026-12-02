/**
 * A13-2a "의견 보내기"(늦게 받는 묶음). 로그인한 테스터에게만 보인다(/api/me isTester). 유형 5가지 + 본문 500자, 개인 금액·연락처를 적지 말라는 안내.
 * 보내는 값은 경로(쿼리 없음)·유형·본문뿐 — 서버가 전화번호·이메일 모양을 [가림]으로 바꿔 저장한다. 본문은 로그·주소에 넣지 않는다.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { useSession } from '../auth/useSession';
import { callApi, fetchMe } from '../auth/serverApi';
import { FEEDBACK_KIND_LABEL, FEEDBACK_KINDS, FEEDBACK_MAX, type FeedbackKind } from '../../shared/feedback';
import { FEEDBACK_COPY as C } from './feedbackCopy';
import type { TestEventName } from '../../shared/testEvents';
/** A13d-3a 기록 조각은 늦게 받는다(정적 import면 첫 화면 묶음의 미리 받기 목록에 이름이 늘어남 — `/` 변화 0) */
const testEvent = (n: TestEventName) => void import('../../lib/testEvents').then((m) => m.testEvent(n)).catch(() => {});

export default function FeedbackButton({ route }: { route: string }) {
  const s = useSession();
  const token = s.status === 'signed_in' ? s.session.access_token : null;
  const [tester, setTester] = useState(false);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<FeedbackKind>('confusing');
  const [body, setBody] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const titleId = useId();
  const firstRef = useRef<HTMLInputElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!token) return;
    let alive = true;
    void fetchMe(token).then((r) => alive && setTester(r.ok && r.data.isTester));
    return () => {
      alive = false;
    };
  }, [token]);
  useEffect(() => {
    if (open) firstRef.current?.focus();
  }, [open]);

  if (!token || !tester) return null;

  const close = () => {
    setOpen(false);
    openerRef.current?.focus();
  };
  const send = async () => {
    const text = body.trim();
    if (!text || busy) return;
    setBusy(true);
    const r = await callApi<{ ok: boolean }>('/api/feedback', token, { route, kind, body: text });
    setBusy(false);
    if (r.ok) {
      setBody('');
      setMsg({ ok: true, text: C.sent });
      testEvent('feedback_sent');
    } else setMsg({ ok: false, text: r.code === 'RATE_LIMITED' ? C.rateLimited : C.failed });
  };

  return (
    <>
      <button
        ref={openerRef}
        type="button"
        onClick={() => {
          setMsg(null);
          setOpen(true);
          testEvent('feedback_open');
        }}
        className="fixed bottom-20 right-4 z-40 min-h-11 rounded-full border border-border bg-white px-4 text-sm font-semibold text-primary-ink shadow-md"
        data-testid="feedback-open"
      >
        {C.open}
      </button>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 sm:items-center" onClick={close} data-testid="feedback-backdrop">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="w-full max-w-md space-y-3 rounded-t-card bg-white p-4 sm:rounded-card"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === 'Escape') close();
            }}
            data-testid="feedback-dialog"
          >
            <h2 id={titleId} className="text-base font-bold">
              {C.title}
            </h2>
            <fieldset className="flex flex-wrap gap-2">
              <legend className="mb-1 text-sm font-medium">{C.kindLabel}</legend>
              {FEEDBACK_KINDS.map((k, i) => (
                <label key={k} className="inline-flex min-h-11 items-center gap-1 rounded-control border border-border px-2 text-sm">
                  <input ref={i === 0 ? firstRef : undefined} type="radio" name="feedback-kind" checked={kind === k} onChange={() => setKind(k)} />
                  {FEEDBACK_KIND_LABEL[k]}
                </label>
              ))}
            </fieldset>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">{C.bodyLabel}</span>
              <textarea
                value={body}
                maxLength={FEEDBACK_MAX}
                onChange={(e) => setBody(e.target.value)}
                rows={4}
                className="w-full rounded-control border border-border p-2 text-base"
                data-testid="feedback-body"
              />
            </label>
            <p className="text-xs text-warn-text" data-testid="feedback-privacy">
              {C.privacy}
            </p>
            <p className="text-xs text-ink-sub">
              {body.length}/{FEEDBACK_MAX}
            </p>
            {msg ? (
              <p role="status" className={`text-sm ${msg.ok ? 'text-ink' : 'text-warn-text'}`} data-testid="feedback-msg">
                {msg.text}
              </p>
            ) : null}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void send()}
                disabled={!body.trim() || busy}
                className="min-h-11 flex-1 rounded-control bg-primary px-3 text-sm font-semibold text-white disabled:opacity-50"
                data-testid="feedback-send"
              >
                {C.send}
              </button>
              <button type="button" onClick={close} className="min-h-11 rounded-control border border-border px-3 text-sm" data-testid="feedback-close">
                {C.close}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
