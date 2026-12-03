import { useEffect, useState } from 'react';
import { STEPS, type ScreenDef } from '../screens';
import { useAnalysisStore, useFlowState } from '../store/analysis';
import { pathPosition, progressLength, progress as flowProgress } from '../engine/flow';
import { formatSavedAgo } from '../data/format';
import { IconCheck, IconChevronRight, IconHistory, IconMore, IconShare } from './Icons';
import FontScaleControl from './FontScaleControl';
import TermInlineToggle from './TermInlineToggle';

function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export default function TopBar({ current }: { current: ScreenDef | undefined }) {
  const updatedAt = useAnalysisStore((s) => s.updatedAt);
  const now = useNow(30_000);
  const saved = formatSavedAgo(updatedAt, now);
  const [shareMsg, setShareMsg] = useState<string | null>(null);

  const flow = useFlowState();
  const pathLength = progressLength(flow);
  const idx = current ? pathPosition(flow, current.id) : -1;
  const progress = current ? flowProgress(flow, current.id) * 100 : 0;
  const stepCrumb = current ? STEPS[current.step - 1]?.crumb : undefined;

  return (
    <header className="@container relative flex h-topbar shrink-0 items-center border-b border-border bg-white px-6 lg:px-8">
      {/* P29 A: 자리가 모자라면 빵부스러기가 먼저 줄고(…), 잘린 글은 title로 전체 이름. 오른쪽 버튼 묶음은 줄지 않는다(shrink-0) */}
      <nav aria-label="현재 위치" className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden whitespace-nowrap text-sm" data-testid="topbar-crumb">
        {current ? (
          <>
            <span className="min-w-0 shrink-[2] truncate text-ink-muted" title={stepCrumb}>
              {stepCrumb}
            </span>
            <IconChevronRight width={14} height={14} className="shrink-0 text-ink-muted" />
            <span className="min-w-0 truncate font-medium text-ink" title={`${idx + 1}. ${current.navLabel}`}>
              {idx + 1}. {current.navLabel}
            </span>
          </>
        ) : (
          <span className="text-ink-muted">새 분석</span>
        )}
      </nav>

      <div className="ml-auto flex shrink-0 items-center gap-1 pl-3 text-sm text-ink-muted" data-testid="topbar-actions">
        <FontScaleControl />
        <TermInlineToggle />
        {/* P29 A-2 3단계: 상단 바가 좁으면(@container 720px 미만) 저장 글은 화면에서 숨기고(읽기 프로그램에는 남김) 아이콘만 */}
        <span
          className="mr-3 flex min-w-0 items-center gap-1.5 truncate whitespace-nowrap border-r border-border pr-4"
          aria-live="polite"
          title={saved ? `자동 저장됨 · ${saved}` : '이 브라우저에만 자동 저장돼요'}
          data-testid="topbar-saved"
        >
          <IconCheck width={14} height={14} className={`shrink-0 ${saved ? 'text-emerald-600' : 'text-ink-muted @[720px]:hidden'}`} />
          <span className="sr-only @[720px]:not-sr-only @[720px]:truncate">{saved ? `자동 저장됨 · ${saved}` : '이 브라우저에만 자동 저장돼요'}</span>
        </span>
        <button type="button" className="rounded-control p-2 hover:bg-surface" aria-label="기록">
          <IconHistory />
        </button>
        <button
          type="button"
          className="rounded-control p-2 hover:bg-surface"
          aria-label="공유"
          title="조건 링크 복사"
          onClick={() => {
            // P41 C-2: 누를 때만 받는다(첫 화면 묶음에 엔진을 넣지 않음). 클립보드에 조건 링크 v2만, 돈·대출 정보는 넣지 않는다
            void import('../lib/shareLink').then(async (m) => {
              const r = await m.copyConditionLink();
              setShareMsg(r.text);
              setTimeout(() => setShareMsg(null), 3000);
            });
          }}
          data-testid="topbar-share"
        >
          <IconShare />
        </button>
        {shareMsg && (
          <span role="status" className="hidden whitespace-nowrap text-xs text-ink-muted @[720px]:inline" data-testid="topbar-share-status">
            {shareMsg}
          </span>
        )}
        <button type="button" className="rounded-control p-2 hover:bg-surface" aria-label="더 보기">
          <IconMore />
        </button>
      </div>

      <div
        className="absolute bottom-[-1px] left-0 h-0.5 bg-primary-gradient transition-[width] duration-300"
        style={{ width: `${progress}%` }}
        role="progressbar"
        aria-label="분석 진행"
        aria-valuemin={0}
        aria-valuemax={pathLength}
        aria-valuenow={idx + 1}
      />
    </header>
  );
}
