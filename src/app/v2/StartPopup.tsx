/**
 * DS12-A A6(D588) 시작 팝업(늦게 받는 묶음 — 셸은 로그인 흔적이 있을 때만 이 묶음을 받음).
 * 로그인했는데 조건이 없으면: 목적 고르기 → "조건 넣기"(`/start`). 조건이 있고 지난 방문이 7일 이상 전이면: 지금 조건 3줄 + [그대로 볼게요] [조건 수정].
 * 닫기(×)·바깥 누르기·Esc → 이 탭에서는 다시 안 띄움. 마지막 방문 날짜만 이 기기에(v19 밖 키). 포커스는 팝업 안에서만 돈다.
 */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { plain } from '../../copy/plain';
import { PURPOSES, PURPOSE_LABEL } from '../../domain/purpose';
import type { IntakeFields, IntakeKey } from '../../domain/intakeStored';
import { useSession } from '../../features/auth/useSession';
import { useIntakeView } from '../../lib/intakeStore';
import { useAnalysisStore } from '../../store/analysis';
import Button from '../../ui/Button';
import Chip from '../../ui/Chip';
import GlassCard from '../../ui/GlassCard';
import { decideStartPopup, markClosed, noPopupParam, readClosed, readLastVisit, seoulToday, writeLastVisit, type StartPopupKind } from './startPopupRule';
import { valuePlainText } from './v2Values';
import './startPopup.css';

const T = plain.startPopup;

/** 확인된 조건 → 쉬운 글 앞 3개 */
export function summaryLines(fields: IntakeFields): string[] {
  const out: string[] = [];
  for (const [k, f] of Object.entries(fields)) {
    if (!f?.confirmed || f.value === null || f.value === undefined) continue;
    const t = valuePlainText(k as IntakeKey, f.value as never);
    if (t) out.push(t);
    if (out.length === 3) break;
  }
  return out;
}

export function StartPopupView({ kind, fields, onClose }: { kind: Exclude<StartPopupKind, 'none'>; fields: IntakeFields; onClose: () => void }) {
  const nav = useNavigate();
  const purpose = useAnalysisStore((s) => s.purpose);
  const setPurpose = useAnalysisStore((s) => s.setPurpose);
  const box = useRef<HTMLDivElement | null>(null);
  const lines = useMemo(() => (kind === 'confirm' ? summaryLines(fields) : []), [kind, fields]);
  const titleId = 'v2-startpop-title';
  useEffect(() => {
    const back = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    box.current?.querySelector<HTMLElement>('button')?.focus();
    return () => back?.focus?.();
  }, []);
  const go = (to: string) => {
    onClose();
    nav(to);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key !== 'Tab' || !box.current) return;
    const xs = [...box.current.querySelectorAll<HTMLElement>('button, a[href], input, [tabindex]:not([tabindex="-1"])')].filter((x) => !x.hasAttribute('disabled'));
    if (!xs.length) return;
    const first = xs[0]!;
    const last = xs[xs.length - 1]!;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };
  return (
    <div className="v2-startpop" data-testid="v2-startpop-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby={titleId} className="v2-startpop__box" data-testid="v2-startpop" data-kind={kind} data-copy-screen="start-popup" onKeyDown={onKey}>
        <GlassCard pad="lg">
          <button type="button" className="v2-startpop__x" aria-label={T.close} onClick={onClose} data-testid="v2-startpop-close">
            ×
          </button>
          {kind === 'start' ? (
            <>
              <h2 id={titleId} className="v2-startpop__t">
                {T.startTitle}
              </h2>
              <p className="v2-startpop__d" data-copy="desc">
                {T.startDesc}
              </p>
              <div className="v2-chips" role="radiogroup" aria-label={T.startTitle} data-testid="v2-startpop-purpose">
                {PURPOSES.map((p) => (
                  <span key={p} data-testid={`v2-startpop-purpose-${p}`}>
                    <Chip selected={purpose === p} onToggle={() => setPurpose(p)}>
                      {PURPOSE_LABEL[p]}
                    </Chip>
                  </span>
                ))}
              </div>
              <div className="v2-startpop__acts">
                <Button full onClick={() => go('/start')} data-testid="v2-startpop-go">
                  {T.startGo}
                </Button>
              </div>
            </>
          ) : (
            <>
              <h2 id={titleId} className="v2-startpop__t">
                {T.confirmTitle}
              </h2>
              <ul className="v2-startpop__lines" data-testid="v2-startpop-lines">
                {lines.map((l) => (
                  <li key={l} data-role="name">
                    {l}
                  </li>
                ))}
              </ul>
              <div className="v2-startpop__acts">
                <Button variant="glass" onClick={onClose} data-testid="v2-startpop-keep">
                  {T.keep}
                </Button>
                <Button onClick={() => go('/profile')} data-testid="v2-startpop-edit">
                  {T.edit}
                </Button>
              </div>
            </>
          )}
        </GlassCard>
      </div>
    </div>
  );
}

/** 셸이 그리는 자리 — 세션을 확인하고 규칙대로 띄움. 결정 뒤 오늘 날짜를 기록 */
export default function StartPopup() {
  const s = useSession();
  const { fields } = useIntakeView();
  const [shut, setShut] = useState(false);
  const signedIn = s.status === 'signed_in';
  const loaded = s.status !== 'loading';
  const hasConditions = Object.values(fields).some((f) => f?.confirmed && f.value !== null && f.value !== undefined);
  // 지난 방문 날짜는 결정할 때 한 번 읽고(아래 effect가 오늘로 바꾸기 전) 세션·조건 유무가 바뀔 때만 다시 정함
  const kind = useMemo<StartPopupKind>(
    () => (loaded ? decideStartPopup({ signedIn, hasConditions, lastVisit: readLastVisit(), today: seoulToday(), closed: readClosed(), nopopup: noPopupParam(window.location.search) }) : 'none'),
    [loaded, signedIn, hasConditions],
  );
  useEffect(() => {
    if (signedIn) writeLastVisit(seoulToday());
  }, [signedIn]);
  if (shut || kind === 'none') return null;
  return (
    <StartPopupView
      kind={kind}
      fields={fields}
      onClose={() => {
        markClosed();
        setShut(true);
      }}
    />
  );
}
