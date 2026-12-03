/**
 * P42 D-1 '내 AI로 채우기' 시트의 [연결 코드] 탭(연결 코드 저장소가 켜져 있을 때만 시트가 이 탭을 보인다).
 * [코드 받기] → 큰 글씨 "123 456" + 남은 시간(분:초) + [복사] + [새 코드] + 안내 한 줄("AI에게 '프로피디아 연결 코드 123456으로 내 조건 보내 줘'…").
 * 받기 기다리는 동안 3초마다 /api/connect/take. 화면이 안 보이면(visibilitychange) 멈추고 다시 보이면 이어 부른다. 탭을 떠나거나 시트를 닫거나 10분이 지나면 멈춘다.
 * ready → "조건이 왔어요" + [받은 조건 보기](AI가 사용자에게 이 단추를 누르라고 말한다) → 같은 미리보기(머리 "AI가 연결 코드로 보낸 조건이에요").
 * 만료·gone → "코드 시간이 지났어요" + [새 코드]. 네트워크 오류는 세 번까지 조용히 다시, 그래도 안 되면 안내 + [링크·붙여넣기로].
 * 코드·비밀값은 이 컴포넌트 상태에만 둔다(localStorage·주소·로그에 남기지 않음, 새로 고침하면 사라짐). 문구는 lib/conditionCopy CONNECT_COPY.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ParsedLink } from '../../domain/conditionLink';
import {
  CONNECT_POLL_MS,
  CONNECT_QUIET_RETRIES,
  issueConnectCode,
  remainText,
  spacedCode,
  takeConnect,
  takeToLink,
  type IssuedCode,
} from '../../lib/connectClient';
import { CONNECT_COPY } from '../../lib/conditionCopy';

type Phase = 'idle' | 'issuing' | 'waiting' | 'arrived' | 'expired' | 'error';

export interface ConnectCodeTabProps {
  /** [받은 조건 보기] → 미리보기 */
  onView: (link: ParsedLink) => void;
  /** 오류 안내의 [링크·붙여넣기로] */
  onGoPaste: () => void;
  /** 시험용(기본 fetch) */
  fetchFn?: typeof fetch;
  /** 시험용(기본 Date.now) */
  now?: () => number;
}

export default function ConnectCodeTab({ onView, onGoPaste, fetchFn, now = Date.now }: ConnectCodeTabProps) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [issued, setIssued] = useState<IssuedCode | null>(null);
  const [link, setLink] = useState<ParsedLink | null>(null);
  const [left, setLeft] = useState(0);
  const [copyMsg, setCopyMsg] = useState<string | null>(null);
  const fails = useRef(0);
  const viewRef = useRef<HTMLButtonElement>(null);

  const issue = useCallback(async () => {
    setPhase('issuing');
    setIssued(null);
    setLink(null);
    setCopyMsg(null);
    fails.current = 0;
    for (let i = 0; i <= CONNECT_QUIET_RETRIES; i++) {
      try {
        const out = await issueConnectCode(fetchFn);
        setIssued(out);
        setPhase('waiting');
        return;
      } catch {
        /* 조용히 다시 */
      }
    }
    setPhase('error');
  }, [fetchFn]);

  // 남은 시간(1초마다) — 0이 되면 만료
  useEffect(() => {
    if (phase !== 'waiting' || !issued) return;
    const exp = Date.parse(issued.expiresAt);
    const tick = () => {
      const ms = exp - now();
      setLeft(ms);
      if (ms <= 0) setPhase('expired');
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [phase, issued, now]);

  // 3초마다 받기(화면이 안 보이면 멈춤)
  useEffect(() => {
    if (phase !== 'waiting' || !issued) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const schedule = () => {
      if (stop || timer || (typeof document !== 'undefined' && document.visibilityState === 'hidden')) return;
      timer = setTimeout(poll, CONNECT_POLL_MS);
    };
    const poll = async () => {
      timer = null;
      if (stop) return;
      try {
        const r = await takeConnect(issued.code, issued.secret, fetchFn);
        if (stop) return;
        fails.current = 0;
        if (r.status === 'ready') {
          const l = takeToLink(r);
          if (l) {
            setLink(l);
            setPhase('arrived');
          } else setPhase('expired');
          return;
        }
        if (r.status === 'gone') {
          setPhase('expired');
          return;
        }
      } catch {
        if (stop) return;
        fails.current += 1;
        // 세 번까지는 조용히 다시 부르고, 네 번째도 실패하면 안내
        if (fails.current > CONNECT_QUIET_RETRIES) {
          setPhase('error');
          return;
        }
      }
      schedule();
    };
    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        if (timer) clearTimeout(timer);
        timer = null;
      } else schedule();
    };
    document.addEventListener('visibilitychange', onVis);
    schedule();
    return () => {
      stop = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [phase, issued, fetchFn]);

  useEffect(() => {
    if (phase === 'arrived') viewRef.current?.focus();
  }, [phase]);

  const copy = async () => {
    if (!issued) return;
    try {
      await navigator.clipboard.writeText(issued.code);
      setCopyMsg(CONNECT_COPY.copied);
    } catch {
      setCopyMsg(CONNECT_COPY.copyFailed);
    }
  };

  const btn = 'rounded-control px-3 py-1.5 text-sm';
  const primary = `${btn} bg-brand-indigo font-semibold text-white disabled:opacity-40`;
  const plain = `${btn} border border-border text-ink`;

  return (
    <div className="space-y-3" data-testid="connect-tab" data-phase={phase} data-text-budget="connect-tab">
      {(phase === 'idle' || phase === 'issuing') && (
        <>
          <p className="text-sm text-ink-sub">{CONNECT_COPY.intro}</p>
          <button type="button" className={primary} onClick={issue} disabled={phase === 'issuing'} data-autofocus="" data-testid="connect-get">
            {phase === 'issuing' ? CONNECT_COPY.getting : CONNECT_COPY.get}
          </button>
        </>
      )}
      {(phase === 'waiting' || phase === 'arrived') && issued && (
        <>
          <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
            <p className="text-xs text-ink-muted">{CONNECT_COPY.codeLabel}</p>
            <p className="w-full text-4xl font-bold tracking-widest text-ink tabular-nums" aria-label={`${CONNECT_COPY.codeLabel} ${issued.code.split('').join(' ')}`} data-role="name" data-testid="connect-code">
              {spacedCode(issued.code)}
            </p>
            {phase === 'waiting' && (
              <p className="text-sm text-ink-sub" role="timer" aria-live="off" data-testid="connect-remain">
                <span data-role="name">{CONNECT_COPY.remain(remainText(left))}</span>
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={plain} onClick={copy} data-testid="connect-copy">
              {CONNECT_COPY.copy}
            </button>
            <button type="button" className={plain} onClick={issue} data-testid="connect-renew">
              {CONNECT_COPY.renew}
            </button>
            {copyMsg && (
              <span role="status" className="text-xs text-ink-muted" data-testid="connect-copy-status">
                {copyMsg}
              </span>
            )}
          </div>
          <p className="text-sm text-ink" data-testid="connect-say">
            {CONNECT_COPY.say(issued.code)}
          </p>
          {phase === 'waiting' ? (
            <p role="status" className="text-xs text-ink-muted" data-testid="connect-waiting">
              {CONNECT_COPY.waiting}
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-2" role="status" data-testid="connect-arrived">
              <span className="text-sm font-semibold text-ink">{CONNECT_COPY.arrived}</span>
              <button ref={viewRef} type="button" className={primary} onClick={() => link && onView(link)} data-testid="connect-view">
                {CONNECT_COPY.view}
              </button>
            </div>
          )}
        </>
      )}
      {phase === 'expired' && (
        <div className="space-y-2" role="status" data-testid="connect-expired">
          <p className="text-sm text-ink">{CONNECT_COPY.expired}</p>
          <button type="button" className={primary} onClick={issue} data-testid="connect-renew">
            {CONNECT_COPY.renew}
          </button>
        </div>
      )}
      {phase === 'error' && (
        <div className="space-y-2 rounded-control bg-warn-bg/60 p-2" role="alert" data-testid="connect-error">
          <p className="text-sm text-warn-text">{CONNECT_COPY.error}</p>
          <button type="button" className={plain} onClick={onGoPaste} data-testid="connect-to-paste">
            {CONNECT_COPY.toPaste}
          </button>
        </div>
      )}
    </div>
  );
}
