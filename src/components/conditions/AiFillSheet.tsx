/**
 * P41 E '내 AI로 채우기' 시트(지도 위 대화상자, 주소 ai=1 — 열 때 push·뒤로 가기로 닫힘·새로 고침하면 닫힌 채 시작).
 * 1단계: [안내문 복사](조건 양식에서 만든 글 — 지금 조건 값은 넣지 않음, lib/aiFillGuide) · MCP를 연결했다면 한 줄 + [내 AI 연결](설정).
 * 2단계: 글 상자(최대 20,000자)에 AI 답(또는 조건 링크)을 통째로 붙여 넣고 [읽기] → 같은 미리보기(LinkPreview, 머리 "AI 답에서 읽은 조건이에요")
 *        → 적용 = lib/pasteFlow runPasteFlow(said·llm) → 규칙표 → 빈 칸 팝업 → 안내 한 줄 + 10초 되돌리기.
 *        읽지 못하면 쉬운 말로 까닭 한 줄과 버린 항목 목록.
 * 붙여 넣은 글은 저장하지 않는다(이 컴포넌트 상태에만, 닫으면 사라짐). 어디로도 보내지 않는다(붙여넣기 쪽 네트워크 요청 0 — 테스트).
 * P42 D-1: 연결 코드 저장소가 켜져 있으면(/api/connect/status — 조건 값 없이 같은 출처) 탭 두 개 [연결 코드](기본, ConnectCodeTab) · [링크·붙여넣기](위 화면 그대로).
 *   꺼져 있거나 모르면 탭 없이 P41 화면만. 연결 코드로 받은 조건은 같은 미리보기(variant 'connect', 머리 "AI가 연결 코드로 보낸 조건이에요").
 * 문구는 lib/conditionCopy AI_FILL_COPY, 읽기는 domain/aiAnswer parseAiAnswer.
 */
import { lazy, Suspense, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { AI_ANSWER_FAIL_TEXT, AI_ANSWER_MAX, parseAiAnswer, type AiAnswerFail } from '../../domain/aiAnswer';
import { DROP_REASON_TEXT, type DroppedEntry, type ParsedLink } from '../../domain/conditionLink';
import { conditionLabel } from '../../domain/conditionForm';
import { buildAiGuide } from '../../lib/aiFillGuide';
import { AI_FILL_COPY, CONNECT_COPY } from '../../lib/conditionCopy';
import { fetchConnectStatus } from '../../lib/connectClient';
import { closeAiSheet } from '../../lib/conditionUiStore';
import { settingsPath } from '../../config/home';
import { dongNameOf } from '../../domain/dongNames';
import Accordion from '../dash/Accordion';

const LinkPreview = lazy(() => import('./LinkPreview'));
// P42 연결 코드 탭은 저장소가 켜져 있을 때만 받는다(따로 묶음)
const ConnectCodeTab = lazy(() => import('./ConnectCodeTab'));
const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function AiFillSheet() {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const pasteId = useId();
  const guide = useMemo(() => buildAiGuide(), []);
  const [text, setText] = useState('');
  const [copyMsg, setCopyMsg] = useState<string | null>(null);
  const [fail, setFail] = useState<{ reason: AiAnswerFail; dropped: DroppedEntry[] } | null>(null);
  const [link, setLink] = useState<ParsedLink | null>(null);
  // P42 D-1 연결 코드: 저장소가 켜져 있을 때만 탭 두 개(기본 = 연결 코드). 모르는 동안·꺼짐이면 P41 화면 그대로
  const [connectOn, setConnectOn] = useState(false);
  const [tab, setTab] = useState<'code' | 'paste'>('code');
  const [connectLink, setConnectLink] = useState<ParsedLink | null>(null);
  const tabIds = { code: `${titleId}-tab-code`, paste: `${titleId}-tab-paste` };

  useEffect(() => {
    let live = true;
    void fetchConnectStatus().then((on) => {
      if (live) setConnectOn(on);
    });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
  }, []);

  // P42 A-4: 동 이름 ↔ 코드는 동 이름 표(domain/dongNames) — 지도 자료를 기다리지 않는다
  const dongName = (b: string) => dongNameOf(b) ?? b;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(guide);
      setCopyMsg(AI_FILL_COPY.copied);
    } catch {
      setCopyMsg(AI_FILL_COPY.copyFailed);
    }
  };

  const read = () => {
    const r = parseAiAnswer(text);
    if (!r.ok) {
      setFail({ reason: r.reason, dropped: [] });
      return;
    }
    if (Object.keys(r.link.entries).length === 0) {
      setFail({ reason: 'not_found', dropped: r.link.dropped });
      return;
    }
    setFail(null);
    setLink(r.link);
  };

  const close = () => {
    setText('');
    closeAiSheet();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (e.key !== 'Tab' || !ref.current) return;
    const els = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    if (!els.length) return;
    const first = els[0]!;
    const last = els[els.length - 1]!;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const body = (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4" data-testid="ai-fill-backdrop">
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className="max-h-[90vh] w-full max-w-[640px] overflow-y-auto rounded-card bg-white p-5 shadow-lg focus:outline-none"
        data-testid="ai-fill-sheet"
        data-step={link ? 'preview' : connectLink ? 'connect-preview' : connectOn && tab === 'code' ? 'connect' : fail ? 'error' : 'paste'}
        data-connect={connectOn ? 'on' : 'off'}
        data-text-budget="ai-fill"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 id={titleId} className="text-lg font-bold text-ink" data-role="title">
            {AI_FILL_COPY.title}
          </h2>
          <button type="button" onClick={close} aria-label={AI_FILL_COPY.close} className="rounded-control p-1 text-ink-muted hover:bg-surface" data-testid="ai-fill-close">
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {link ? (
          <div data-testid="ai-fill-preview">
            <Suspense fallback={null}>
              <LinkPreview
                link={link}
                variant="paste"
                embedded
                dongName={dongName}
                onDone={(applied) => {
                  if (applied) close();
                  else setLink(null);
                }}
              />
            </Suspense>
          </div>
        ) : connectLink ? (
          <div data-testid="ai-fill-connect-preview">
            <Suspense fallback={null}>
              <LinkPreview
                link={connectLink}
                variant="connect"
                embedded
                dongName={dongName}
                onDone={(applied) => {
                  if (applied) close();
                  else setConnectLink(null);
                }}
              />
            </Suspense>
          </div>
        ) : (
          <>
            {connectOn && (
              <div
                role="tablist"
                aria-label={CONNECT_COPY.tabsLabel}
                className="mb-3 flex gap-1 border-b border-border"
                data-testid="ai-fill-tabs"
                onKeyDown={(e) => {
                  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return;
                  e.preventDefault();
                  const next = e.key === 'Home' ? 'code' : e.key === 'End' ? 'paste' : tab === 'code' ? 'paste' : 'code';
                  setTab(next);
                  document.getElementById(tabIds[next])?.focus();
                }}
              >
                {(['code', 'paste'] as const).map((t) => (
                  <button
                    key={t}
                    id={tabIds[t]}
                    type="button"
                    role="tab"
                    aria-selected={tab === t}
                    aria-controls={`${tabIds[t]}-panel`}
                    tabIndex={tab === t ? 0 : -1}
                    onClick={() => setTab(t)}
                    className={`shrink-0 whitespace-nowrap border-b-2 px-3 py-2 text-sm ${tab === t ? 'border-brand-indigo font-semibold text-ink' : 'border-transparent text-ink-sub'}`}
                    data-testid={`ai-fill-tab-${t}`}
                  >
                    {t === 'code' ? CONNECT_COPY.tabCode : CONNECT_COPY.tabPaste}
                  </button>
                ))}
              </div>
            )}
            {connectOn && (
              <div id={`${tabIds.code}-panel`} role="tabpanel" aria-labelledby={tabIds.code} hidden={tab !== 'code'}>
                <Suspense fallback={null}>
                  <ConnectCodeTab onView={(l) => setConnectLink(l)} onGoPaste={() => setTab('paste')} />
                </Suspense>
              </div>
            )}
            <div id={`${tabIds.paste}-panel`} role={connectOn ? 'tabpanel' : undefined} aria-labelledby={connectOn ? tabIds.paste : undefined} hidden={connectOn && tab !== 'paste'}>
            <section className="space-y-2" aria-labelledby={`${titleId}-s1`} data-testid="ai-fill-step1">
              <h3 id={`${titleId}-s1`} className="text-sm font-semibold text-ink">
                {AI_FILL_COPY.step1}
              </h3>
              <p className="text-sm text-ink-sub">{AI_FILL_COPY.step1Desc}</p>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className="rounded-control bg-brand-indigo px-3 py-1.5 text-sm font-semibold text-white" onClick={copy} data-autofocus="" data-testid="ai-fill-copy">
                  <span data-role="name">{AI_FILL_COPY.copy}</span>
                </button>
                {copyMsg && (
                  <span role="status" className="text-xs text-ink-muted" data-testid="ai-fill-copy-status">
                    {copyMsg}
                  </span>
                )}
              </div>
              <Accordion title={AI_FILL_COPY.guideToggle} testId="ai-fill-guide">
                <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-control bg-surface p-2 text-xs text-ink-sub" data-role="name" data-testid="ai-fill-guide-text">
                  {guide}
                </pre>
              </Accordion>
              <p className="text-xs text-ink-muted" data-testid="ai-fill-mcp-line">
                {AI_FILL_COPY.mcpLine}{' '}
                <Link to={settingsPath('ai')} onClick={close} className="whitespace-nowrap text-primary-ink underline" data-testid="ai-fill-to-settings">
                  <span data-role="name">{AI_FILL_COPY.toSettings}</span>
                </Link>
              </p>
            </section>
            <section className="mt-4 space-y-2" aria-labelledby={`${titleId}-s2`} data-testid="ai-fill-step2">
              <h3 id={`${titleId}-s2`} className="text-sm font-semibold text-ink">
                {AI_FILL_COPY.step2}
              </h3>
              <label htmlFor={pasteId} className="block text-xs text-ink-muted">
                {AI_FILL_COPY.pasteLabel}
              </label>
              <textarea
                id={pasteId}
                value={text}
                maxLength={AI_ANSWER_MAX}
                onChange={(e) => {
                  setText(e.target.value);
                  setFail(null);
                }}
                rows={6}
                className="w-full rounded-control border border-border p-2 text-sm"
                data-testid="ai-fill-text"
              />
              {fail && (
                <div role="alert" className="rounded-control bg-warn-bg/60 p-2 text-sm text-warn-text" data-testid="ai-fill-error">
                  <p>{AI_ANSWER_FAIL_TEXT[fail.reason]}</p>
                  {fail.dropped.length > 0 && (
                    <ul className="mt-1 list-disc pl-5 text-xs" data-role="name" data-testid="ai-fill-dropped">
                      {fail.dropped.map((d, i) => (
                        <li key={`${d.key}-${i}`}>
                          {conditionLabel(d.key)}: {DROP_REASON_TEXT[d.reason]}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              <div className="flex justify-end">
                <button
                  type="button"
                  className="rounded-control bg-brand-indigo px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-40"
                  disabled={!text.trim()}
                  onClick={read}
                  data-testid="ai-fill-read"
                >
                  <span data-role="name">{AI_FILL_COPY.read}</span>
                </button>
              </div>
            </section>
            </div>
          </>
        )}
      </div>
    </div>
  );
  return typeof document === 'undefined' ? body : createPortal(body, document.body);
}
