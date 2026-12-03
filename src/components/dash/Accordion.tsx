/**
 * P37 G 접히는 섹션(대시보드 부품). 머리 = 제목 + 한 줄 요약(접혀 있어도 보임), 기본 접힘.
 * 머리는 button이라 Enter·Space로 연다(aria-expanded·aria-controls). 본문은 접히면 hidden(읽기 프로그램에도 숨김).
 * 모양 상수는 config/dash.ts, 색은 Tailwind 토큰만.
 * P48 D133 `promote`: 카드 묶음(PromotableSections PromoteScope) 안이면 한 번에 하나만 펼치고, 펼친 섹션은 카드 머리 바로 아래 자리로 올라간다
 * (자리를 옮겨 그리면 포커스를 누른 머리로 돌려놓음). 묶음 밖이면 지금처럼 혼자 접고 편다.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { recheckAllTerms } from '../../lib/termRegistry';
import { ChevronRight } from 'lucide-react';
import { DASH } from '../../config/dash';
import { fadeIn, usePromote } from './promoteContext';

export interface AccordionProps {
  title: string;
  /** 접혀 있어도 보이는 한 줄 요약 */
  summary?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
  testId?: string;
  /** P39 A-3 접혀 있어도 본문을 DOM에 둔다(hidden만) — 설명 문단을 portal로 옮겨 넣는 자리(설정 "어떻게 계산했나요?") */
  keepMounted?: boolean;
  /** 본문 요소를 받는다(keepMounted일 때 portal 대상) */
  bodyRef?: (el: HTMLDivElement | null) => void;
  /** P48 D133 카드 묶음 안에서 펼치면 맨 위로(한 번에 하나만). 키는 testId */
  promote?: boolean;
}

export default function Accordion({ title, summary, defaultOpen = false, children, testId, keepMounted = false, bodyRef, promote = false }: AccordionProps) {
  const [localOpen, setLocalOpen] = useState(defaultOpen);
  const bodyId = useId();
  const g = usePromote();
  const key = promote && g && testId ? testId : null;
  const open = key && g ? g.openKey === key : localOpen;
  // P39 A-5 본문을 DOM에 둔 채 접고 펴면 쉬운 설명 첫 등장(보이는 쪽 우선)을 다시 판정한다
  useEffect(() => {
    if (keepMounted) recheckAllTerms();
  }, [open, keepMounted]);
  // P48 펼친 본문: opacity·transform 150ms(움직임 줄이기면 없음)
  const body = useRef<HTMLDivElement | null>(null);
  const wasOpen = useRef(open);
  useLayoutEffect(() => {
    if (key && g?.motion && open && !wasOpen.current && body.current) fadeIn(body.current);
    wasOpen.current = open;
  }, [open, key, g?.motion]);
  const setBody = useCallback(
    (el: HTMLDivElement | null) => {
      body.current = el;
      bodyRef?.(el);
    },
    [bodyRef],
  );
  const sectionEl = useRef<HTMLElement | null>(null);
  const register = g?.register;
  const sectionRef = useCallback(
    (el: HTMLElement | null) => {
      if (!key || !register) return;
      if (el) {
        sectionEl.current = el;
        register(key, el, true);
      } else if (sectionEl.current) register(key, sectionEl.current, false);
    },
    [key, register],
  );
  const onHead = (e: MouseEvent<HTMLButtonElement>) => {
    // 자리를 옮겨 다시 그리면 머리가 새 요소가 된다 — 누른 머리로 포커스를 돌려놓는다(마우스로 눌러도 같은 머리)
    if (key && g) g.toggle(key, e.currentTarget.isConnected);
    else setLocalOpen((v) => !v);
  };
  const promoted = !!(key && g && open && g.slot);
  const section = (
    <section
      ref={sectionRef}
      className="bg-white/60"
      style={{ borderRadius: DASH.radius }}
      data-testid={testId}
      data-open={open ? '1' : '0'}
      data-promoted={key ? (promoted ? '1' : '0') : undefined}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={onHead}
        className="flex w-full min-w-0 items-center gap-2 text-left hover:bg-white/70 focus-visible:outline-2 focus-visible:outline-brand-indigo"
        style={{ padding: `${DASH.headPadY}px ${DASH.headPadX}px`, borderRadius: DASH.radius }}
        data-testid={testId ? `${testId}-head` : undefined}
        data-promote-head={key ? '' : undefined}
      >
        <ChevronRight size={14} aria-hidden="true" className={`shrink-0 transition-transform ${open ? 'rotate-90' : ''}`} />
        <span className="shrink-0 text-xs font-semibold" data-role="title">
          {title}
        </span>
        {summary !== undefined && (
          <span className="ml-auto min-w-0 truncate text-xs text-ink-muted" data-role="summary" data-testid={testId ? `${testId}-summary` : undefined}>
            {summary}
          </span>
        )}
      </button>
      <div
        id={bodyId}
        ref={setBody}
        hidden={!open}
        style={{ padding: `0 ${DASH.bodyPad}px ${DASH.bodyPad}px` }}
        data-testid={testId ? `${testId}-body` : undefined}
      >
        {(open || keepMounted) && children}
      </div>
    </section>
  );
  return promoted ? createPortal(section, g!.slot!) : section;
}
