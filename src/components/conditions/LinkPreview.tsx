/**
 * P41 C-3 조건 링크(또는 AI 답) 미리보기·적용. 링크로 열면 지도 위 대화상자, 붙여넣기 시트에서는 시트 안에 같은 내용(embedded).
 * - 맨 위: "AI가 만든 조건 링크예요"(v2에 AI가 추론·내가 말함이 하나라도) / "공유받은 조건 링크예요" / 붙여넣기는 "AI 답에서 읽은 조건이에요"
 *   P42d 추론 항목이 있으면 아래 한 줄 "AI가 추론한 값이 n개 있어요. 맞는지 확인해 주세요."
 * - StatTile 4개: 새로 채움 · 바뀜 · 그대로 둠(내가 고른 값이라) — [빈 칸만 채우기] 기준 · P42d AI가 추론(창 1000px 미만이면 2×2)
 * - 추론 항목 줄: 'AI가 추론' 배지 + 까닭(why) 작은 글씨 한 줄(말줄임, 누르면 전체)
 * - 목록: 항목 이름 · 지금 값 → 링크 값 · SourceBadge, 7줄 넘으면 [더 보기]. 읽지 않은 항목(버린 목록)은 접힌 칸.
 * - 단추: [빈 칸만 채우기](기본) · [링크 조건으로 바꾸기] · [그만두기]. 적용 = lib/linkApply(붙여넣기 '빈 칸만'은 lib/pasteFlow runPasteFlow).
 * 링크 글은 저장하지 않는다. 문구는 lib/conditionCopy LINK_COPY, 항목 이름은 domain/conditionForm.
 */
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { DROP_REASON_TEXT, isAiLink, type ParsedLink } from '../../domain/conditionLink';
import { conditionLabel } from '../../domain/conditionForm';
import { useConditionProfile } from '../../lib/conditionProfileStore';
import { applyLinkConditions, applyLinkStation, previewCounts, previewRows, type ApplyMode } from '../../lib/linkApply';
import { runPasteFlow } from '../../lib/pasteFlow';
import { LINK_COPY, LINK_PREVIEW_ROWS } from '../../lib/conditionCopy';
import { showUndo, useConditionUi } from '../../lib/conditionUiStore';
import StatTile from '../dash/StatTile';
import SourceBadge from '../dash/SourceBadge';
import Accordion from '../dash/Accordion';

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface LinkPreviewProps {
  link: ParsedLink;
  /** P42 'connect' = 연결 코드로 받은 조건(적용은 링크와 같음, 머리만 다름) */
  variant: 'link' | 'paste' | 'connect';
  /** 적용(true)·그만두기(false) 뒤 */
  onDone: (applied: boolean) => void;
  /** 시트 안에 그림(대화상자 틀 없이) */
  embedded?: boolean;
  dongName?: (b: string) => string;
}

/** P42d 추론 까닭 한 줄(작은 글씨, 말줄임 — 누르면 전체). 데이터라 글자 예산에서 뺀다(data-role="name") */
function WhyLine({ why }: { why: string }) {
  const [open, setOpen] = useState(false);
  return (
    <button
      type="button"
      className={`w-full text-left text-xs text-ink-sub ${open ? 'whitespace-normal break-words' : 'truncate'}`}
      aria-expanded={open}
      aria-label={`${open ? LINK_COPY.whyCollapse : LINK_COPY.whyExpand}: ${why}`}
      onClick={() => setOpen((x) => !x)}
      data-testid="link-preview-why"
    >
      <span data-role="name">{why}</span>
    </button>
  );
}

export default function LinkPreview({ link, variant, onDone, embedded = false, dongName }: LinkPreviewProps) {
  const profile = useConditionProfile();
  // 처음 연 순간의 프로필로 줄을 정한다(적용 뒤 다시 그려도 바뀌지 않게)
  const [base] = useState(profile);
  const rows = useMemo(() => previewRows(link, base, dongName), [link, base, dongName]);
  const counts = previewCounts(rows);
  const [all, setAll] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const title =
    variant === 'paste' ? LINK_COPY.pasteTitle : variant === 'connect' ? LINK_COPY.connectTitle : isAiLink(link) ? LINK_COPY.aiTitle : LINK_COPY.sharedTitle;
  const lockedKept = rows.some((r) => r.outcome === 'kept' && r.locked);

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
  }, []);

  const apply = (mode: ApplyMode) => {
    if (variant === 'paste' && mode === 'fill' && Object.values(link.entries).every((e) => e.s !== 'user')) {
      // P40 runPasteFlow(said·llm, 덮어쓰기 표 그대로) → 규칙표 → 빈 칸 팝업 → 안내 한 줄(+ 10초 되돌리기)
      // P48 D129 역 가까움 기준(m)이 있으면 함께(링크 경로 applyLinkConditions와 같은 함수)
      applyLinkStation(link);
      const r = runPasteFlow(Object.entries(link.entries).map(([key, e]) => ({ key, value: e.value, said: e.s === 'said', ...(e.why ? { why: e.why } : {}) })));
      // 안내 한 줄은 10초 [되돌리기]와 함께 한 번만 보인다
      useConditionUi.setState({ pasteNotice: null });
      showUndo(r.notice, r.batchId);
    } else applyLinkConditions(link, mode);
    onDone(true);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onDone(false);
      return;
    }
    if (embedded || e.key !== 'Tab' || !ref.current) return;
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

  const shown = all ? rows : rows.slice(0, LINK_PREVIEW_ROWS);
  const none = rows.length === 0;
  const content = (
    <div
      ref={ref}
      role={embedded ? 'group' : 'dialog'}
      aria-modal={embedded ? undefined : true}
      aria-labelledby={titleId}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className={embedded ? 'w-full' : 'max-h-[85vh] w-full max-w-[520px] overflow-y-auto rounded-card bg-white p-5 shadow-lg focus:outline-none'}
      data-testid="link-preview"
      data-variant={variant}
      data-version={link.version}
      data-text-budget="link-preview"
    >
      <h2 id={titleId} className="text-lg font-bold text-ink" data-testid="link-preview-title" data-role="title">
        {title}
      </h2>
      {counts.inferred > 0 && (
        <p className="mt-1 text-sm text-ink-sub" data-testid="link-preview-inferred-head" data-role="summary">
          {LINK_COPY.inferredHead(counts.inferred)}
        </p>
      )}
      {/* P42d 4칸: 넓으면 한 줄, 좁으면(창 1000px 미만 — 900px 포함) 2×2 */}
      <div className="mt-3 grid grid-cols-2 gap-2 min-[1000px]:grid-cols-4" data-testid="link-stats">
        <StatTile label={LINK_COPY.statNew} value={<span data-role="name">{counts.new}</span>} testId="link-stat-new" />
        <StatTile label={LINK_COPY.statChanged} value={<span data-role="name">{counts.changed}</span>} testId="link-stat-changed" />
        <StatTile
          label={LINK_COPY.statKept}
          value={<span data-role="name">{counts.kept}</span>}
          sub={lockedKept ? LINK_COPY.keptWhy : undefined}
          testId="link-stat-kept"
        />
        <StatTile label={LINK_COPY.statInferred} value={<span data-role="name">{counts.inferred}</span>} testId="link-stat-inferred" />
      </div>
      {none ? (
        <p className="mt-3 text-sm text-ink-sub" data-testid="link-preview-nothing">
          {LINK_COPY.nothing}
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-border rounded-control border border-border" data-testid="link-preview-rows">
          {shown.map((r) => (
            <li key={r.key} className="flex flex-wrap items-center gap-x-2 gap-y-1 px-3 py-2 text-sm" data-testid="link-preview-row" data-key={r.key} data-outcome={r.outcome}>
              <span className="min-w-[6rem] font-medium text-ink">{r.label}</span>
              <span className="min-w-0 flex-1 text-ink-sub" data-role="name">
                {r.currentText} <span aria-hidden="true">{LINK_COPY.arrow}</span>
                <span className="sr-only">에서</span> <span className="text-ink">{r.linkText}</span>
              </span>
              <SourceBadge source={r.source} testId="link-preview-source" />
              {r.why && <WhyLine why={r.why} />}
            </li>
          ))}
        </ul>
      )}
      {rows.length > LINK_PREVIEW_ROWS && (
        <button type="button" className="mt-2 text-sm text-primary-ink underline" onClick={() => setAll((x) => !x)} data-testid="link-preview-more">
          {all ? LINK_COPY.less : LINK_COPY.more(rows.length - LINK_PREVIEW_ROWS)}
        </button>
      )}
      {link.dropped.length > 0 && (
        <div className="mt-2">
          <Accordion title={LINK_COPY.dropped(link.dropped.length)} testId="link-preview-dropped">
            <ul className="space-y-1 text-sm text-ink-sub" data-role="name">
              {link.dropped.map((d, i) => (
                <li key={`${d.key}-${i}`}>
                  {conditionLabel(d.key)}: {DROP_REASON_TEXT[d.reason]}
                </li>
              ))}
            </ul>
          </Accordion>
        </div>
      )}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" className="rounded-control px-3 py-1.5 text-sm text-ink-sub hover:bg-surface" onClick={() => onDone(false)} data-testid="link-cancel">
          {LINK_COPY.cancel}
        </button>
        <button type="button" className="rounded-control border border-border px-3 py-1.5 text-sm" disabled={none} onClick={() => apply('replace')} data-testid="link-replace">
          {variant === 'paste' ? LINK_COPY.replacePaste : variant === 'connect' ? LINK_COPY.replaceConnect : LINK_COPY.replace}
        </button>
        <button
          type="button"
          className="rounded-control bg-brand-indigo px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-40"
          disabled={none}
          onClick={() => apply('fill')}
          data-autofocus=""
          data-testid="link-fill"
        >
          {LINK_COPY.fill}
        </button>
      </div>
    </div>
  );
  if (embedded) return content;
  const body = (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4" data-testid="link-preview-backdrop">
      {content}
    </div>
  );
  return typeof document === 'undefined' ? body : createPortal(body, document.body);
}
