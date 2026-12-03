/**
 * P31 C 조건 칩 바(S12·S13·S14 맨 위). 칩 = 이름 · 값 · 출처(아이콘 + 글자), 점선/실선, 잠기면 자물쇠 + "고정".
 * 칩은 줄바꿈하지 않고(whitespace-nowrap), 넘치면 가로 스크롤 + 가려진 쪽 흐린 가장자리 + "전체 보기".
 * 칩 바 폭이 1100px 미만이면(@container) 요약 버튼 "조건 n개 · 고정 m개 ▾"로 접는다.
 * 칩 사이 ←/→(Home·End) 이동(roving tabindex). 칩은 button + aria-haspopup="dialog".
 * compact: 요약 패널(S01~S11·S15~S17)의 작은 칩 목록(개수를 세지 않음).
 * P30 규제 칩(RegulationChips)과 섞지 않는다.
 */
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import {
  HISTORY_TITLE,
  VIA_LABEL,
  buildChips,
  chipLine,
  chipSummary,
  fieldValueText,
  type ChipItem,
} from '../../lib/conditionChips';
import { useConditionCalc, useConditionNotice, NOTICE_MS, type ConditionCalc } from '../../lib/useConditionCalc';
import {
  acceptSuggestion,
  applyConditionChanges,
  dismissSuggestion,
  revertConditionBatch,
} from '../../lib/conditionProfileStore';
import {
  RELAX_LOCKED_CLOSED_TITLE,
  RELAX_LOCKED_LINE,
  RELAX_LOCKED_OPEN_TITLE,
  RELAX_SORT_TEXT,
  lockedOpenByDefault,
  type RelaxOption,
} from '../../engine/conditions/relax';
import { MATCH_COUNT_LABEL } from '../../engine/conditions/notice';
import { fieldDef } from '../../engine/conditions/fields';
import type { Source } from '../../engine/conditions/types';
import { IconCalc, IconChat, IconChevronDown, IconCircleDashed, IconHistory, IconLock, IconSpark, IconUser } from '../Icons';
import ConditionEditor from './ConditionEditor';
import SourceBadge from '../dash/SourceBadge';
import { getScreen } from '../../screens';
import { useEdgeFade } from '../../features/map/panel/useEdgeFade';
import RuleMark from '../RuleMark';
import { useChipEditorRequest } from '../../lib/chipEditorRequest';

export function SourceIcon({ source }: { source: Source }) {
  const p = { width: 13, height: 13, className: 'shrink-0' };
  switch (source) {
    case 'user':
      return <IconUser {...p} />;
    case 'said':
      return <IconChat {...p} />;
    case 'derived':
      return <IconCalc {...p} />;
    case 'llm':
      return <IconSpark {...p} />;
    default:
      return <IconCircleDashed {...p} />;
  }
}

function ChipButton({
  c,
  idx,
  active,
  onOpen,
  onKey,
  compact,
  rules,
}: {
  c: ChipItem;
  idx: number;
  active: boolean;
  onOpen: (c: ChipItem, el: HTMLElement) => void;
  onKey?: (e: KeyboardEvent<HTMLButtonElement>, i: number) => void;
  compact?: boolean;
  rules?: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      tabIndex={onKey ? (active ? 0 : -1) : 0}
      data-chip-index={idx}
      data-testid={`condition-chip-${c.key}`}
      data-source={c.source}
      data-dashed={c.dashed ? 'true' : 'false'}
      data-locked={c.locked ? 'true' : 'false'}
      onClick={(e) => onOpen(c, e.currentTarget)}
      onKeyDown={onKey ? (e) => onKey(e, idx) : undefined}
      className={`inline-flex items-center gap-1.5 rounded-full border bg-white text-left ${
        compact ? 'max-w-full flex-wrap gap-y-0.5 break-keep px-2.5 py-1 text-xs' : 'min-h-9 shrink-0 whitespace-nowrap px-3 py-1 text-sm'
      } ${c.dashed ? 'border-dashed border-ink-muted/60' : 'border-solid border-primary-border'} hover:bg-surface`}
    >
      <span className="text-ink-muted">{c.label}</span>
      <span className="font-semibold text-ink">{c.value}</span>
      {rules}
      {/* P39 A-4 출처·잠금은 SourceBadge 하나(이름 표 lib/dashCopy SOURCE_BADGE_LABEL, 질문 3개 값은 "질문 3개에서 고름") */}
      <SourceBadge
        source={c.source}
        label={c.sourceText}
        solid={!c.dashed}
        locked={c.locked}
        lockTestId="chip-locked"
        labelTestId="chip-source"
        testId="chip-source-badge"
      />
    </button>
  );
}

function useEditor() {
  const [open, setOpen] = useState<{ key: ChipItem['key']; el: HTMLElement } | null>(null);
  const close = () => {
    const el = open?.el;
    setOpen(null);
    // 닫으면 칩으로 포커스를 돌려준다
    if (el) setTimeout(() => el.isConnected && el.focus(), 0);
  };
  return { open, setOpen, close };
}

/** 요약 패널용 작은 칩 목록(개수를 세지 않음) */
export function ConditionChipList() {
  const calc = useConditionCalc({ count: false });
  const chips = buildChips(calc.profile, { dongName: calc.dongName, limitTarget: calc.limitTarget });
  const ed = useEditor();
  const cur = ed.open ? chips.find((c) => c.key === ed.open!.key) : null;
  return (
    <section aria-label="내 조건" data-testid="condition-chip-list" className="space-y-2">
      <h3 className="text-xs font-semibold text-ink-muted">내 조건</h3>
      <div className="flex flex-wrap gap-1.5">
        {chips.map((c, i) => (
          <ChipButton key={c.key} c={c} idx={i} active compact onOpen={(x, el) => ed.setOpen({ key: x.key, el })} />
        ))}
      </div>
      {cur && <ConditionEditor chip={cur} calc={calc} anchor={ed.open!.el} onClose={ed.close} />}
    </section>
  );
}

export function NoticeLine() {
  const notice = useConditionNotice((s) => s.notice);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => {
      if (useConditionNotice.getState().notice?.id === notice.id) useConditionNotice.setState({ notice: null });
    }, NOTICE_MS);
    return () => clearTimeout(t);
  }, [notice]);
  return (
    <div aria-live="polite" role="status" data-testid="condition-notice" className="min-h-0">
      {notice && (
        <p className="mt-2 flex flex-wrap items-center gap-2 rounded-control bg-primary-soft-gradient px-3 py-2 text-sm text-primary-ink">
          <span>{notice.message}</span>
          {notice.batchId && (
            <button
              type="button"
              className="font-semibold underline underline-offset-2"
              data-testid="condition-notice-undo"
              onClick={() => {
                revertConditionBatch(notice.batchId!);
                useConditionNotice.setState({ notice: null });
              }}
            >
              되돌리기
            </button>
          )}
        </p>
      )}
    </div>
  );
}

function Suggestions({ calc }: { calc: ConditionCalc }) {
  const s = calc.profile.suggestions[0];
  if (!s) return null;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 rounded-control border border-warn-dot/40 bg-warn-bg px-3 py-2 text-sm text-warn-text" data-testid="condition-suggestion">
      <span>{s.message || `${fieldDef(s.key)?.label ?? s.key}을(를) 바꿀까요?`}</span>
      <button type="button" className="rounded-control bg-white px-2 py-1 font-semibold text-ink ring-1 ring-border" onClick={() => acceptSuggestion(s.id)}>
        바꾸기
      </button>
      <button type="button" className="rounded-control px-2 py-1 text-ink-sub hover:bg-white" onClick={() => dismissSuggestion(s.id)}>
        그대로 두기
      </button>
    </div>
  );
}

export function RelaxPanel({ relax }: { relax: { options: RelaxOption[]; locked: RelaxOption[] } }) {
  const openLocked = lockedOpenByDefault(relax);
  const item = (o: RelaxOption) => (
    <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 rounded-control bg-white px-3 py-2 ring-1 ring-border">
      <span className="text-ink">
        {o.sentence}
        {o.locked && (
          <span className="ml-2 inline-flex items-center gap-0.5 text-xs font-medium text-ink-sub" data-testid="relax-locked-line">
            <IconLock width={12} height={12} />
            {RELAX_LOCKED_LINE}
          </span>
        )}
      </span>
      <button
        type="button"
        className="shrink-0 rounded-control border border-primary-border px-3 py-1 text-sm font-medium text-primary-ink hover:bg-primary-soft-gradient"
        data-testid="relax-apply"
        onClick={() => applyConditionChanges(o.changes, 'relax')}
      >
        이렇게 바꾸기
      </button>
    </li>
  );
  return (
    <section className="mt-2 rounded-card border border-border bg-surface p-3 text-sm" aria-label="조건 넓혀 보기" data-testid="relax-panel">
      <h3 className="font-semibold text-ink">초록·파랑 단지가 0곳이에요 · 조건 넓혀 보기</h3>
      {relax.options.length ? (
        <>
          <p className="mt-1 text-xs text-ink-muted">{RELAX_SORT_TEXT}. 고정하지 않은 조건을 한 칸씩 넓혀 다시 셌어요.</p>
          <ul className="mt-2 space-y-2">{relax.options.map(item)}</ul>
        </>
      ) : (
        <p className="mt-1 text-xs text-ink-muted">고정하지 않은 조건을 한 칸 넓혀도 0곳이에요. 가격 기준은 자동으로 넓히지 않아요.</p>
      )}
      {relax.locked.length > 0 &&
        (openLocked ? (
          <div className="mt-2" data-testid="relax-locked" data-open="true">
            <h4 className="text-xs font-semibold text-ink-sub">{RELAX_LOCKED_OPEN_TITLE}</h4>
            <ul className="mt-2 space-y-2">{relax.locked.map(item)}</ul>
          </div>
        ) : (
          <details className="mt-2" data-testid="relax-locked" data-open="false">
            <summary className="cursor-pointer text-xs font-medium text-ink-sub">{RELAX_LOCKED_CLOSED_TITLE}</summary>
            <ul className="mt-2 space-y-2">{relax.locked.map(item)}</ul>
          </details>
        ))}
    </section>
  );
}

function HistoryDialog({ calc, onClose, anchor }: { calc: ConditionCalc; onClose: () => void; anchor: HTMLElement | null }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    el?.querySelector<HTMLElement>('button')?.focus();
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && el) {
        const list = Array.from(el.querySelectorAll<HTMLElement>('button'));
        const i = list.indexOf(document.activeElement as HTMLElement);
        const n = e.shiftKey ? (i <= 0 ? list.length - 1 : i - 1) : i >= list.length - 1 ? 0 : i + 1;
        e.preventDefault();
        list[n]?.focus();
      }
    };
    el?.addEventListener('keydown', onKey);
    return () => {
      el?.removeEventListener('keydown', onKey);
      if (anchor?.isConnected) anchor.focus();
    };
  }, [onClose, anchor]);
  const batches = [...calc.profile.history].reverse();
  const time = (iso: string) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? '' : `${String(d.getMonth() + 1)}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  return createPortal(
    <>
      <div className="fixed inset-0 z-40 bg-ink/20" aria-hidden="true" onClick={onClose} />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="condition-history-title"
        data-testid="condition-history"
        className="fixed left-1/2 top-16 z-50 max-h-[80vh] w-[min(560px,calc(100vw-32px))] -translate-x-1/2 overflow-y-auto rounded-card bg-white p-5 shadow-xl"
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 id="condition-history-title" className="text-lg font-semibold text-ink">
            {HISTORY_TITLE}
          </h2>
          <button type="button" onClick={onClose} className="rounded-control px-2 py-1 text-sm text-ink-muted hover:bg-surface">
            닫기
          </button>
        </div>
        {batches.length === 0 ? (
          <p className="text-sm text-ink-muted">아직 바꾼 조건이 없어요.</p>
        ) : (
          <ol className="space-y-2">
            {batches.map((b) => (
              <li key={b.id} className="rounded-control border border-border px-3 py-2 text-sm" data-testid="history-batch">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-ink-muted">
                    {time(b.at)} · {b.revertOf ? '되돌리기' : VIA_LABEL[b.via]}
                  </span>
                  {b.lines.length > 0 && (
                    <button
                      type="button"
                      className="text-xs font-semibold text-primary-ink underline-offset-2 hover:underline"
                      data-testid="history-revert"
                      onClick={() => revertConditionBatch(b.id)}
                    >
                      되돌리기
                    </button>
                  )}
                </div>
                {b.note && <p className="mt-1 text-ink-sub">{b.note}</p>}
                <ul className="mt-1 space-y-0.5">
                  {b.lines.map((l, i) => (
                    <li key={`${l.key}-${i}`} className="text-ink">
                      {fieldDef(l.key)?.label ?? l.key}: {fieldValueText(l.key, l.before?.value ?? null, calc.dongName)} → {fieldValueText(l.key, l.after.value, calc.dongName)}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </div>
    </>,
    document.body,
  );
}

/** 조건에 맞는 단지 수(칩 바 오른쪽) */
function CountText({ calc }: { calc: ConditionCalc }) {
  if (!calc.count) return <span className="text-xs text-ink-muted" data-testid="condition-count">개수를 세는 중이에요</span>;
  if (calc.unknown)
    return (
      <span className="text-xs text-ink-muted" data-testid="condition-count">
        가격 기준이 정해지면 세어요
      </span>
    );
  return (
    <span
      className="whitespace-nowrap text-sm text-ink"
      data-testid="condition-count"
      data-count={calc.count.value.total}
      data-by-dong={JSON.stringify(calc.count.value.byDong)}
      data-by-status={JSON.stringify(calc.count.value.byStatus)}
    >
      {MATCH_COUNT_LABEL} <strong>{calc.count.value.total}곳</strong>
      {/* P46 D117 "초록 n곳 · 파랑 m곳 · 노랑 k곳"(파랑·노랑은 0이면 생략) */}
      {calc.count.value.byStatus.blue > 0 && (
        <span className="ml-1 text-xs text-ink-muted" data-testid="condition-count-blue">· 파랑 {calc.count.value.byStatus.blue}곳</span>
      )}
      {calc.count.value.byStatus.yellow > 0 && (
        <span className="ml-1 text-xs text-ink-muted" data-testid="condition-count-yellow">· 노랑 {calc.count.value.byStatus.yellow}곳</span>
      )}
    </span>
  );
}

/**
 * P40 내 조건 패널 아래 접힌 섹션: 칩 없이 개수·바뀐 기록·알림(되돌리기)·제안·조건 넓혀 보기(P31·P32 그대로).
 * 대시보드에서는 상단 바 '내 조건'이 이 칩 바 팝오버 대신 패널을 연다(같은 항목을 두 번 보이지 않게).
 */
export function ConditionChipTools() {
  const calc = useConditionCalc();
  const [hist, setHist] = useState<HTMLElement | null>(null);
  const historyN = calc.profile.history.filter((b) => b.lines.length > 0).length;
  return (
    <div data-testid="condition-tools" className="space-y-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CountText calc={calc} />
        <button
          type="button"
          aria-haspopup="dialog"
          className="inline-flex items-center gap-1 whitespace-nowrap rounded-control px-2 py-1 text-xs font-medium text-ink-sub hover:bg-surface"
          onClick={(e) => setHist(e.currentTarget)}
          data-testid="condition-history-open"
        >
          <IconHistory width={14} height={14} />
          기록 {historyN}
        </button>
      </div>
      <NoticeLine />
      <Suggestions calc={calc} />
      {calc.relax && <RelaxPanel relax={calc.relax} />}
      {hist && <HistoryDialog calc={calc} anchor={hist} onClose={() => setHist(null)} />}
    </div>
  );
}

/** wrap: 칩을 여러 줄로 모두 보임(질문 3개 확인 화면 — 요약 버튼으로 접지 않음) */
export default function ConditionChipBar({ screen, wrap = false }: { screen: 'S12' | 'S13' | 'S14' | 'quick3'; wrap?: boolean }) {
  const calc = useConditionCalc();
  const navigate = useNavigate();
  const chips = buildChips(calc.profile, { dongName: calc.dongName, limitTarget: calc.limitTarget });
  const ed = useEditor();
  const [active, setActive] = useState(0);
  const [hist, setHist] = useState<HTMLElement | null>(null);
  const [allOpen, setAllOpen] = useState<HTMLElement | null>(null);
  const { ref: rowRef, edge: fadeEdge, style: fadeStyle } = useEdgeFade<HTMLDivElement>();
  const cur = ed.open ? chips.find((c) => c.key === ed.open!.key) : null;
  const historyN = calc.profile.history.filter((b) => b.lines.length > 0).length;

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const n = chips.length;
    const to = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    setActive(to);
    rowRef.current?.querySelector<HTMLElement>(`[data-chip-index="${to}"]`)?.focus();
  };
  // P32 C-3 범례 [넣기] 같은 바깥 요청: 그 칩(좁으면 요약 버튼)을 기준으로 편집 창을 연다
  const reqKey = useChipEditorRequest((st) => st.key);
  useEffect(() => {
    if (!reqKey) return;
    const el =
      rowRef.current?.querySelector<HTMLElement>(`[data-testid="condition-chip-${reqKey}"]`) ??
      document.querySelector<HTMLElement>('[data-testid="condition-chip-summary"]');
    if (el && chips.some((c) => c.key === reqKey)) ed.setOpen({ key: reqKey, el });
    useChipEditorRequest.setState({ key: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reqKey]);
  const loanChip = chips.find((c) => c.key === 'loan' && c.loanPending);
  const open = (c: ChipItem, el: HTMLElement) => ed.setOpen({ key: c.key, el });

  return (
    <section
      aria-label="내 조건"
      data-testid="condition-chip-bar"
      data-screen={screen}
      className="@container rounded-card border border-border bg-white/95 px-3 py-2 shadow-sm backdrop-blur"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {/* 넓을 때: 칩 줄 */}
        <div className={wrap ? 'flex min-w-0 flex-1 items-center gap-2' : 'hidden min-w-0 flex-1 items-center gap-2 @[1100px]:flex'}>
          <div
            ref={rowRef}
            role="toolbar"
            aria-label="조건 칩"
            aria-orientation="horizontal"
            className={`flex min-w-0 flex-1 items-center gap-1.5 ${wrap ? 'flex-wrap' : 'overflow-x-auto'}`}
            style={fadeStyle}
            data-testid="condition-chip-row"
          >
            {chips.map((c, i) => (
              <ChipButton
                key={c.key}
                c={c}
                idx={i}
                active={i === active}
                onOpen={open}
                onKey={onKey}
                rules={c.key === 'price.limit' && calc.limitTarget === 'max_purchase' && calc.limitTrace ? <RuleMark rules={calc.limitTrace.rules} /> : undefined}
              />
            ))}
          </div>
          {(fadeEdge.left || fadeEdge.right) && (
            <button type="button" className="shrink-0 rounded-control px-2 py-1 text-xs font-medium text-ink-sub hover:bg-surface" onClick={(e) => setAllOpen(e.currentTarget)} data-testid="condition-chip-all">
              전체 보기
            </button>
          )}
        </div>
        {/* 좁을 때: 요약 버튼 */}
        {!wrap && (
        <button
          type="button"
          aria-haspopup="dialog"
          className="inline-flex min-w-0 items-center gap-1 whitespace-nowrap rounded-full border border-border px-3 py-1 text-sm font-medium text-ink hover:bg-surface @[1100px]:hidden"
          onClick={(e) => setAllOpen(e.currentTarget)}
          data-testid="condition-chip-summary"
          title={chipLine(chips)}
        >
          {chipSummary(chips)}
          <IconChevronDown width={14} height={14} />
        </button>
        )}
        {loanChip && (
          <button
            type="button"
            className="shrink-0 whitespace-nowrap rounded-full border border-primary-border px-2.5 py-1 text-xs font-semibold text-primary-ink hover:bg-primary-soft-gradient"
            data-testid="condition-loan-add"
            onClick={() => {
              applyConditionChanges([{ key: 'funding.loanChoice', value: 'use', source: 'user' }], 'chip');
              navigate(getScreen('S03').path);
            }}
          >
            대출 넣기
          </button>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <CountText calc={calc} />
          <button
            type="button"
            aria-haspopup="dialog"
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-control px-2 py-1 text-xs font-medium text-ink-sub hover:bg-surface"
            onClick={(e) => setHist(e.currentTarget)}
            data-testid="condition-history-open"
          >
            <IconHistory width={14} height={14} />
            기록 {historyN}
          </button>
        </div>
      </div>
      <NoticeLine />
      <Suggestions calc={calc} />
      {calc.relax && <RelaxPanel relax={calc.relax} />}
      {cur && <ConditionEditor chip={cur} calc={calc} anchor={ed.open!.el} onClose={ed.close} />}
      {hist && <HistoryDialog calc={calc} anchor={hist} onClose={() => setHist(null)} />}
      {allOpen && <AllChipsDialog chips={chips} anchor={allOpen} onClose={() => setAllOpen(null)} onOpen={(c, el) => ed.setOpen({ key: c.key, el })} />}
    </section>
  );
}

function AllChipsDialog({
  chips,
  anchor,
  onClose,
  onOpen,
}: {
  chips: ChipItem[];
  anchor: HTMLElement;
  onClose: () => void;
  onOpen: (c: ChipItem, el: HTMLElement) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    el?.querySelector<HTMLElement>('button')?.focus();
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && el) {
        const list = Array.from(el.querySelectorAll<HTMLElement>('button'));
        const i = list.indexOf(document.activeElement as HTMLElement);
        const n = e.shiftKey ? (i <= 0 ? list.length - 1 : i - 1) : i >= list.length - 1 ? 0 : i + 1;
        e.preventDefault();
        list[n]?.focus();
      }
    };
    el?.addEventListener('keydown', onKey);
    return () => {
      el?.removeEventListener('keydown', onKey);
      if (anchor.isConnected) anchor.focus();
    };
  }, [onClose, anchor]);
  const r = anchor.getBoundingClientRect();
  return createPortal(
    <>
      <div className="fixed inset-0 z-40" aria-hidden="true" onClick={onClose} />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label="조건 전체"
        data-testid="condition-chip-all-dialog"
        className="fixed z-50 max-h-[70vh] w-[min(420px,calc(100vw-16px))] overflow-y-auto rounded-card border border-border bg-white p-3 shadow-xl"
        style={{ top: r.bottom + 6, left: Math.max(8, Math.min(r.left, (window.innerWidth || 1280) - 428)) }}
      >
        <ul className="flex flex-col gap-1.5">
          {chips.map((c, i) => (
            <li key={c.key}>
              <ChipButton
                c={c}
                idx={i}
                active
                onOpen={(x, el) => {
                  onClose();
                  onOpen(x, el.isConnected ? anchor : el);
                }}
              />
            </li>
          ))}
        </ul>
      </div>
    </>,
    document.body,
  );
}
