import { Suspense, useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ConfirmDialog from './ConfirmDialog';
import { FUNDING_SUBSTEPS, SCREENS, STEPS, type ScreenDef } from '../screens';
import { skippedScreens, undecidedScreens } from '../engine/flow';
import { useAnalysisStore, useFlowState } from '../store/analysis';
import { useSearchDialog } from '../store/searchDialog';
import { QUICK3_FLOW_NOTE } from '../lib/quickStart';
import { DataDatesLazy } from '../proLazyScreens';
import { SOURCES_LINK_TEXT } from './Disclaimer';
import { GLOSSARY_LINK_TEXT, GLOSSARY_PATH } from '../lib/termCopy';
import {
  IconCheck,
  IconEdit,
  IconHistory,
  IconPanel,
  IconSearch,
  IconSettings,
} from './Icons';

interface Props {
  current: ScreenDef | undefined;
  collapsed: boolean;
  onToggle: () => void;
}

function StepMark({ state }: { state: 'done' | 'active' | 'todo' }) {
  if (state === 'done') {
    return (
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary-gradient text-white">
        <IconCheck width={12} height={12} strokeWidth={3} />
      </span>
    );
  }
  if (state === 'active') {
    return (
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary-gradient">
        <span className="h-3 w-3 rounded-full border-[3px] border-white bg-primary" />
      </span>
    );
  }
  return <span className="h-5 w-5 rounded-full border border-dashed border-ink-muted/50" />;
}

function firstScreenOfStep(step: number): ScreenDef | undefined {
  return SCREENS.find((s) => s.step === step);
}

/** 최근 분석 날짜: 오늘이면 "오늘", 아니면 "MM.DD" */
function recentDate(savedAt: number, now: number): string {
  const d = new Date(savedAt);
  const n = new Date(now);
  if (d.toDateString() === n.toDateString()) return '오늘';
  return `${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

/** 데이터 기준일 묶음을 받는 동안의 자리(높이 유지) */
function DataDatesShell() {
  return (
    <div className="rounded-card border border-border bg-white px-3.5 py-3" data-testid="data-dates">
      <p className="text-sm font-medium text-ink">데이터 기준일</p>
      <p className="mt-1 text-xs text-ink-muted">불러오는 중</p>
    </div>
  );
}

export default function Sidebar({ current, collapsed, onToggle }: Props) {
  const navigate = useNavigate();
  const recent = useAnalysisStore((s) => s.recent);
  const reset = useAnalysisStore((s) => s.reset);
  const restoreRecent = useAnalysisStore((s) => s.restoreRecent);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const openSearch = useSearchDialog((s) => s.openDialog);
  // 최근 분석 날짜 표시 기준 시각(화면을 연 시각)
  const [now] = useState(() => Date.now());
  const closeConfirm = useCallback(() => setConfirmOpen(false), []);
  const flow = useFlowState();
  const flowQuick = flow.quickStart === true;
  const skipped = new Set(skippedScreens(flow));
  const undecided = new Set(undecidedScreens(flow));
  /** 하위 항목의 화면이 모두 경로에서 빠졌으면 "건너뜀" */
  const isSubSkipped = (key: string) =>
    SCREENS.filter((s) => s.substep === key).every((s) => skipped.has(s.id));
  /** 대출 여부 선택 전이라 하위 항목의 화면이 모두 미정이면 "선택 전" */
  const isSubUndecided = (key: string) =>
    SCREENS.filter((s) => s.substep === key).every((s) => undecided.has(s.id));
  const currentStep = current?.step ?? 0;
  const currentSubIdx = current?.substep
    ? FUNDING_SUBSTEPS.findIndex((x) => x.key === current.substep)
    : -1;

  if (collapsed) {
    return (
      <aside
        className="flex h-full w-16 shrink-0 flex-col items-center gap-4 border-r border-border bg-surface py-5"
        aria-label="사이드바"
      >
        <button
          type="button"
          onClick={onToggle}
          className="rounded-control p-1.5 text-ink-muted hover:bg-white"
          aria-label="사이드바 펼치기"
        >
          <IconPanel />
        </button>
        <span className="bg-primary-gradient bg-clip-text text-lg font-bold text-transparent">
          p
        </span>
      </aside>
    );
  }

  return (
    <aside
      className="flex h-full w-full flex-col border-r border-border bg-surface"
      aria-label="사이드바"
    >
      <div className="flex items-center justify-between px-6 pb-4 pt-6">
        <Link
          to="/analyze/conditions"
          className="bg-gradient-to-r from-[#5070C5] to-primary-to bg-clip-text text-2xl font-semibold leading-none tracking-tight text-transparent"
        >
          propedia
        </Link>
        <button
          type="button"
          onClick={onToggle}
          className="rounded-control p-1.5 text-ink-muted hover:bg-white"
          aria-label="사이드바 접기"
        >
          <IconPanel />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4">
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          className="flex w-full items-center gap-2.5 rounded-control px-2 py-2 text-sm text-ink hover:bg-white"
        >
          <IconEdit className="text-ink-sub" /> 새 분석 시작
        </button>
        <ConfirmDialog
          open={confirmOpen}
          title="새 분석 시작"
          body="입력한 값을 모두 지우고 새로 시작할까요? 최근 분석은 남아요"
          confirmLabel="새로 시작"
          onCancel={closeConfirm}
          onConfirm={() => {
            reset();
            setConfirmOpen(false);
            navigate('/analyze/conditions');
          }}
        />
        <button
          type="button"
          onClick={() => openSearch('browse')}
          aria-keyshortcuts="Control+K"
          className="flex w-full items-center gap-2.5 rounded-control px-2 py-2 text-sm text-ink-sub hover:bg-surface"
        >
          <IconSearch /> 지역·단지 검색
          <kbd className="ml-auto hidden whitespace-nowrap rounded border border-border bg-white px-1.5 py-0.5 font-sans text-xs text-ink-muted @[248px]:inline">
            Ctrl K
          </kbd>
        </button>

        <p className="mb-2 mt-6 px-2 text-xs text-ink-muted">투자 흐름</p>
        {flowQuick && (
          <p className="mb-2 px-2 text-xs leading-5 text-primary-ink" data-testid="quick-start-note">
            {QUICK3_FLOW_NOTE}
          </p>
        )}
        <nav aria-label="투자 흐름">
          <ol className="space-y-1">
            {STEPS.map((st) => {
              const state =
                st.step < currentStep ? 'done' : st.step === currentStep ? 'active' : 'todo';
              const label = (
                <>
                  <StepMark state={state} />
                  {/* P28 사이드바를 좁히면(248px 미만) 번호 + 짧은 이름 */}
                  <span className="hidden @[248px]:inline">
                    {st.step} {st.label}
                  </span>
                  <span className="@[248px]:hidden" title={st.label}>
                    {st.step} {st.short}
                  </span>
                </>
              );
              const cls = `flex items-center gap-2.5 rounded-control px-2.5 py-2.5 text-sm ${
                state === 'active'
                  ? 'bg-white font-medium text-ink shadow-[0_1px_3px_rgba(31,35,40,0.08)] ring-1 ring-border'
                  : state === 'done'
                    ? 'text-ink hover:bg-white'
                    : 'text-ink-sub hover:bg-white'
              }`;
              const first = firstScreenOfStep(st.step);
              return (
                <li key={st.step}>
                  {first ? (
                    <Link
                      to={first.path}
                      className={cls}
                      aria-current={state === 'active' ? 'step' : undefined}
                    >
                      {label}
                    </Link>
                  ) : null}

                  {st.step === 2 && currentStep === 2 && (
                    <ul className="mt-1 space-y-0.5">
                      {FUNDING_SUBSTEPS.map((sub, i) => {
                        const subState =
                          i === currentSubIdx
                            ? 'active'
                            : isSubUndecided(sub.key)
                              ? 'undecided'
                              : isSubSkipped(sub.key)
                                ? 'skipped'
                                : i < currentSubIdx
                                  ? 'done'
                                  : 'todo';
                        return (
                          <li
                            key={sub.key}
                            className={`flex items-center gap-2.5 rounded-control py-2 pl-10 pr-2 text-sm ${
                              subState === 'active'
                                ? 'bg-primary-softer font-medium text-ink'
                                : subState === 'skipped' || subState === 'undecided'
                                  ? 'text-ink-muted'
                                  : 'text-ink-sub'
                            }`}
                            data-substep={sub.key}
                            data-state={subState}
                          >
                            {subState === 'done' ? (
                              <IconCheck width={14} height={14} className="-ml-1 text-primary" />
                            ) : (
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  subState === 'active' ? 'bg-primary' : 'bg-ink-muted/30'
                                }`}
                              />
                            )}
                            <span className={subState === 'skipped' ? 'line-through' : ''}>
                              {sub.label}
                            </span>
                            {subState === 'skipped' && (
                              <span className="ml-auto rounded bg-surface px-1.5 py-0.5 text-xs text-ink-muted ring-1 ring-border">
                                건너뜀
                              </span>
                            )}
                            {subState === 'undecided' && (
                              <span className="ml-auto rounded bg-surface px-1.5 py-0.5 text-xs text-ink-muted">
                                선택 전
                              </span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>

        <p className="mb-2 mt-6 px-2 text-xs text-ink-muted">최근 분석</p>
        {recent.length === 0 ? (
          <p className="px-2 text-sm text-ink-muted">아직 저장된 분석이 없어요.</p>
        ) : (
          <ul className="space-y-0.5" aria-label="최근 분석" data-testid="recent-list">
            {recent.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (restoreRecent(r.id)) navigate('/analyze/funding/result');
                  }}
                  className="flex w-full items-center gap-2.5 rounded-control px-2 py-2 text-left text-sm text-ink-sub hover:bg-white"
                  title={`${r.label} 분석으로 돌아가기`}
                >
                  <IconHistory width={16} height={16} className="shrink-0 text-ink-muted" />
                  <span className="min-w-0 flex-1 truncate">{r.label}</span>
                  <span className="shrink-0 text-xs text-ink-muted">
                    {recentDate(r.savedAt, now)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="px-4 pb-3">
        <Suspense fallback={<DataDatesShell />}>
          <DataDatesLazy.Component />
        </Suspense>
        {!collapsed && (
          <Link to="/sources" className="mt-1 block text-xs text-ink-muted underline" data-testid="sidebar-sources-link">
            {SOURCES_LINK_TEXT}
          </Link>
        )}
        {!collapsed && (
          <Link to={GLOSSARY_PATH} className="mt-1 block text-xs text-ink-muted underline" data-testid="sidebar-glossary-link">
            {GLOSSARY_LINK_TEXT}
          </Link>
        )}
      </div>

      <div className="flex items-center gap-2.5 border-t border-border px-6 py-3.5">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary-gradient text-xs font-semibold text-white">
          내
        </span>
        <span className="text-sm text-ink">내 분석</span>
        <button
          type="button"
          disabled
          className="ml-auto cursor-not-allowed text-ink-muted"
          aria-label="설정 (준비 중)"
        >
          <IconSettings />
        </button>
      </div>
    </aside>
  );
}
