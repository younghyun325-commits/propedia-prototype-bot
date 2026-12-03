/**
 * P29 C 쉬운 설명 <Term id="ltv">LTV</Term>. 자식이 없으면 사전의 이름(term)을 보여 준다.
 * - 같은 화면에서 같은 용어가 여러 번 나오면 문서 순서로 맨 앞 하나만 점선 밑줄 + ? 버튼(lib/termRegistry.ts), 나머지는 글자만.
 * - ? 버튼은 누르기·Enter·Space로만 연다(마우스를 올리기만 해서는 열지 않음). Esc·바깥 누르기로 닫고 ? 버튼으로 포커스를 돌린다.
 * - 설명 창: 이름·한 줄 설명·(있으면) 나에게 왜 중요한가·예시, "용어 사전에서 더 보기"(/glossary#id), 검토 전이면 "쉬운 설명(검토 전)".
 *   자세한 글(glossaryDetails.ts)은 창을 열 때 받는다(B-8).
 * - "쉬운 설명 항상 보기"(uiPrefs.termInline, 기본 끔)를 켜면 inline이 붙은 자리에서 한 줄 설명을 용어 밑에 작게 보여 준다.
 * - ? 버튼에는 글자가 없다(아이콘 + aria-label) — 화면 글(textContent)이 바뀌지 않게.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useGlossaryIndex } from './useGlossaryIndex';
import type { GlossaryIndexEntry } from '../config/glossary';
import { isFirstTerm, registerTerm, subscribeTerm } from '../lib/termRegistry';
import { useUiPrefs } from '../store/uiPrefs';
import type { GlossaryDetail } from '../config/glossary';
import { cachedTermDetails, loadTermDetails } from '../lib/termDetails';
import { TERM_DRAFT_NOTE, TERM_MORE_LINK, TERM_WHY_LABEL } from '../lib/termCopy';

function QuestionIcon() {
  return (
    <svg viewBox="0 0 16 16" width="1em" height="1em" aria-hidden="true" focusable="false">
      <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M6.1 6.2a2 2 0 1 1 2.9 1.8c-.6.3-1 .7-1 1.4v.4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="8" cy="11.9" r=".9" fill="currentColor" />
    </svg>
  );
}

export default function Term({ id, children, inline }: { id: string; children?: ReactNode; inline?: boolean }) {
  const entry = useGlossaryIndex()?.glossaryIndexEntry(id);
  const anchor = useRef<HTMLSpanElement>(null);
  const [isFirst, setFirst] = useState(false);
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const showInline = useUiPrefs((s) => s.termInline);

  // 표식을 등록하고, 같은 용어의 표식이 늘거나 줄 때마다 내가 문서 순서로 맨 앞인지 다시 본다
  useLayoutEffect(() => {
    const el = anchor.current;
    if (!el) return;
    const check = () => setFirst(isFirstTerm(id, el));
    const unsub = subscribeTerm(id, check);
    const unreg = registerTerm(id, el);
    check();
    return () => {
      unsub();
      unreg();
    };
  }, [id]);

  const text = children ?? entry?.term ?? id;
  const first = !!entry && isFirst;
  const close = useCallback(() => {
    setOpen(false);
    btn.current?.focus();
  }, []);

  return (
    <>
      <span ref={anchor} hidden data-term-anchor={id} />
      {first ? (
        <span data-term={id} className="whitespace-normal">
          <span className="underline decoration-ink-muted decoration-dotted underline-offset-4">{text}</span>
          <button
            ref={btn}
            type="button"
            aria-label={`${entry.term} 쉬운 설명`}
            aria-haspopup="dialog"
            aria-expanded={open}
            data-testid={`term-btn-${id}`}
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              setOpen((o) => !o);
            }}
            className="ml-0.5 inline-flex translate-y-[-0.05em] items-center justify-center rounded-full align-middle text-ink-muted hover:text-primary-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <QuestionIcon />
          </button>
          {inline && showInline && (
            <span data-term-inline={id} className="block text-xs font-normal leading-snug text-ink-muted">
              {entry.short}
            </span>
          )}
          {open && <TermDialog id={id} entry={entry} anchor={btn} onClose={close} />}
        </span>
      ) : (
        text
      )}
    </>
  );
}

function TermDialog({ id, entry, anchor, onClose }: { id: string; entry: GlossaryIndexEntry; anchor: RefObject<HTMLButtonElement | null>; onClose: () => void }) {
  const titleId = useId();
  const box = useRef<HTMLDivElement>(null);
  const [detail, setDetail] = useState<GlossaryDetail | null>(() => cachedTermDetails()?.[id] ?? null);
  const [pos, setPos] = useState<CSSProperties>({ visibility: 'hidden', top: 0, left: 0 });

  useEffect(() => {
    if (detail) return;
    let alive = true;
    loadTermDetails()
      .then((d) => alive && setDetail(d[id] ?? {}))
      .catch(() => alive && setDetail({}));
    return () => {
      alive = false;
    };
  }, [id, detail]);

  // 자리 잡기: 기본은 ? 버튼 아래, 화면 아래로 넘치면 위로 뒤집고, 좌우는 화면 안(8px 여백)으로
  useLayoutEffect(() => {
    const b = anchor.current?.getBoundingClientRect();
    const d = box.current;
    if (!b || !d) return;
    const vw = window.innerWidth || document.documentElement.clientWidth;
    const vh = window.innerHeight || document.documentElement.clientHeight;
    const w = d.offsetWidth;
    const h = d.offsetHeight;
    const gap = 6;
    const below = b.bottom + gap;
    const top = below + h > vh - 8 && b.top - gap - h >= 8 ? b.top - gap - h : Math.max(8, Math.min(below, vh - h - 8));
    const left = Math.max(8, Math.min(b.left - 16, vw - w - 8));
    setPos({ top, left, visibility: 'visible' });
  }, [anchor, detail]);

  useEffect(() => {
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    const onDown = (e: PointerEvent | MouseEvent) => {
      const t = e.target as Node;
      if (box.current?.contains(t) || anchor.current?.contains(t)) return;
      onClose();
    };
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('mousedown', onDown, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('mousedown', onDown, true);
    };
  }, [anchor, onClose]);

  return createPortal(
    <div
      ref={box}
      role="dialog"
      aria-labelledby={titleId}
      tabIndex={-1}
      data-testid={`term-dialog-${id}`}
      style={{ position: 'fixed', zIndex: 60, ...pos }}
      className="w-[min(22rem,calc(100vw-16px))] rounded-card border border-border bg-white p-4 text-left text-sm font-normal leading-relaxed text-ink shadow-lg outline-none"
      onClick={(e) => e.stopPropagation()}
    >
      <p id={titleId} className="text-base font-semibold">
        {entry.term}
      </p>
      <p className="mt-1">{entry.short}</p>
      {detail?.whyItMatters && (
        <p className="mt-2">
          <span className="font-semibold">{TERM_WHY_LABEL} </span>
          {detail.whyItMatters}
        </p>
      )}
      {detail?.example && <p className="mt-2 text-ink-sub">{detail.example}</p>}
      <p className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <Link to={`/glossary#${id}`} className="text-primary-ink underline" onClick={onClose}>
          {TERM_MORE_LINK}
        </Link>
        {entry.review === 'draft' && (
          <span className="text-xs text-ink-muted" data-testid="term-draft">
            {TERM_DRAFT_NOTE}
          </span>
        )}
      </p>
    </div>,
    document.body,
  );
}
