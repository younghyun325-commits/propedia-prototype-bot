import type { ReactNode } from 'react';
import StepHeader from '../../components/StepHeader';
import DataError from '../../components/DataError';
import { getScreen, type ScreenId } from '../../screens';

/** 화면 머리(STEP 배지·제목·설명) + 두 열(넓은 화면) 본문 */
export default function ScreenLayout({
  id,
  title,
  description,
  left,
  right,
  children,
}: {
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
      <StepHeader
        step={s.step}
        badge={s.badge}
        title={title ?? s.title}
        description={description ?? s.description}
      />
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
