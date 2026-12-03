/**
 * P18 A 화면 묶음을 받는 동안 본문 자리에 두는 표시: 화면 제목 + 짧은 회색 줄.
 * 사이드바·상단 바는 그대로 보인다(AppShell의 Suspense가 본문만 감싼다).
 */
import StepHeader from './StepHeader';
import type { ScreenDef } from '../screens';

export default function ScreenSkeleton({ screen }: { screen: ScreenDef | undefined }) {
  return (
    <div className="mx-auto max-w-[1320px]" role="status" aria-busy="true" data-testid="screen-skeleton">
      {screen ? (
        <StepHeader step={screen.step} badge={screen.badge} title={screen.title} />
      ) : (
        <div className="mb-10 h-8 w-64 animate-pulse rounded bg-border" />
      )}
      <span className="sr-only">화면을 불러오는 중이에요</span>
      <div className="space-y-3" aria-hidden="true">
        <div className="h-4 w-3/4 animate-pulse rounded bg-border/70" />
        <div className="h-4 w-1/2 animate-pulse rounded bg-border/70" />
        <div className="h-4 w-2/3 animate-pulse rounded bg-border/70" />
        <div className="mt-6 h-32 w-full animate-pulse rounded-card bg-border/40" />
      </div>
    </div>
  );
}
