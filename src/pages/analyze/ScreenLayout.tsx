import { lazy, Suspense, type ReactNode } from 'react';
import StepHeader from '../../components/StepHeader';
import DataError from '../../components/DataError';
import { getScreen, type ScreenId } from '../../screens';

/** P31 C-1 조건 칩 바: S12·S14 맨 위에 고정(S13은 지도 위, MapScreen). 다른 화면은 요약 패널의 작은 칩 목록 */
const ConditionChipBar = lazy(() => import('../../components/conditions/ConditionChipBar'));
const CHIP_BAR_SCREENS: readonly ScreenId[] = ['S12', 'S14'];

/** 화면 머리(STEP 배지·제목·설명) + 두 열(넓은 화면) 본문 */
export default function ScreenLayout({
  id,
  title,
  description,
  left,
  right,
  top,
  children,
}: {
  /** P31 머리 아래·두 열 위 전체 폭(S01 시작 카드) */
  top?: ReactNode;
  id: ScreenId;
  /** 계산 결과로 바뀌는 제목(S09) */
  title?: string;
  description?: string;
  left?: ReactNode;
  right?: ReactNode;
  children?: ReactNode;
}) {
  const s = getScreen(id);
  return (
    <div className="mx-auto max-w-[1320px]">
      {CHIP_BAR_SCREENS.includes(id) && (
        <div className="sticky top-0 z-20 -mt-4 mb-4 pt-2" data-testid="condition-chip-bar-slot">
          <Suspense fallback={<div className="h-12" aria-hidden="true" />}>
            <ConditionChipBar screen={id as 'S12' | 'S14'} />
          </Suspense>
        </div>
      )}
      <StepHeader
        step={s.step}
        badge={s.badge}
        title={title ?? s.title}
        description={description ?? s.description}
      />
      {top}
      {(left || right) && (
        <div className="grid items-start gap-6 min-[1400px]:grid-cols-2">
          <div className="min-w-0 space-y-6">{left}</div>
          <div className="min-w-0 space-y-6">{right}</div>
        </div>
      )}
      {children}
    </div>
  );
}

/** 규칙 데이터를 불러오는 중·실패(P11 C-3 실패는 공통 오류 화면) */
export function LoadingNote({ error }: { error?: string | null }) {
  if (error) return <DataError detail={error} />;
  return (
    <p
      className="rounded-card border border-border bg-surface px-5 py-4 text-sm text-ink-muted"
      role="status"
    >
      {error
        ? `계산에 쓰는 데이터를 불러오지 못했어요 (${error})`
        : '계산에 쓰는 규칙을 불러오는 중이에요…'}
    </p>
  );
}
