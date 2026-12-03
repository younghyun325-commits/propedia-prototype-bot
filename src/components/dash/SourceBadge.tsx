/**
 * P38 E 조건 값의 출처 표시(대시보드 부품). P40 0-C 출처 5가지만 받는다: 내가 고름 / 내가 말함 / AI가 추론(P42d, 옛 이름 'AI가 채움') / 답에서 정함 / 기본값 (+ 잠금 아이콘 "고정").
 * 아이콘 + 글자를 함께 둔다(색만으로 구분하지 않음). 실선 = 사용자가 정함(내가 고름·확인함), 점선 = 그 밖(P31 규칙).
 * explain을 주면 누르거나 포커스할 때 출처 설명이 보인다(E-2: 답에서 정함은 그 칸의 근거 문장, AI가 추론은 추론한 까닭 why — 없으면 "확인해 주세요").
 */
import { useId, useState } from 'react';
import { Lock, Pencil, Sparkles, MessageSquare, Calculator, Circle, type LucideIcon } from 'lucide-react';

import { LOCKED_LABEL, SOURCE_BADGE_LABEL, type SourceBadgeKind } from '../../lib/dashCopy';

const ICON: Record<SourceBadgeKind, LucideIcon> = {
  user: Pencil,
  said: MessageSquare,
  llm: Sparkles,
  derived: Calculator,
  default: Circle,
};

export interface SourceBadgeProps {
  source: SourceBadgeKind;
  locked?: boolean;
  /** 이름 덮어쓰기(쓰지 않는 것이 기본 — 출처 이름은 SOURCE_BADGE_LABEL 하나) */
  label?: string;
  /** 실선(사용자가 정했거나 확인함) */
  solid?: boolean;
  testId?: string;
  /** P39 A-4 잠금 표시 부분 테스트 id(조건 칩 'chip-locked') */
  lockTestId?: string;
  /** 출처 이름 글자 부분 테스트 id(조건 칩 'chip-source') */
  labelTestId?: string;
  /** P40 E-2 누르거나 포커스하면 보이는 설명(주면 배지가 버튼이 된다) */
  explain?: string;
  /** P42d 설명이 데이터(AI가 추론한 까닭 why)면 true — 글자 예산에서 뺀다(data-role="name") */
  explainIsData?: boolean;
}

export default function SourceBadge({ source, locked = false, label, solid, testId, lockTestId, labelTestId, explain, explainIsData = false }: SourceBadgeProps) {
  const Icon = ICON[source];
  const isSolid = solid ?? source === 'user';
  const [open, setOpen] = useState(false);
  const tipId = useId();
  const cls = `inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-1.5 text-xs text-ink-muted ${isSolid ? 'border-solid border-ink/30' : 'border-dashed border-ink/30'}`;
  const inner = (
    <>
      <Icon size={12} aria-hidden={true} className="shrink-0" />
      <span data-testid={labelTestId}>{label ?? SOURCE_BADGE_LABEL[source]}</span>
      {locked && (
        <span className="inline-flex items-center gap-0.5 font-medium text-ink-sub" data-testid={lockTestId}>
          <Lock size={12} aria-hidden={true} className="shrink-0" />
          <span>{LOCKED_LABEL}</span>
        </span>
      )}
    </>
  );
  if (!explain)
    return (
      <span className={cls} data-testid={testId} data-source={source} data-locked={locked ? '1' : '0'}>
        {inner}
      </span>
    );
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        className={`${cls} hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand-indigo`}
        data-testid={testId}
        data-source={source}
        data-locked={locked ? '1' : '0'}
        aria-expanded={open}
        aria-describedby={open ? tipId : undefined}
        onClick={() => setOpen((v) => !v)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false);
        }}
      >
        {inner}
      </button>
      {open && (
        <span
          id={tipId}
          role="tooltip"
          className="absolute right-0 top-full z-20 mt-1 w-56 whitespace-normal rounded-control border border-border bg-white p-2 text-xs text-ink shadow-md"
          data-testid={testId ? `${testId}-explain` : 'source-explain'}
          data-role={explainIsData ? 'name' : undefined}
        >
          {explain}
        </span>
      )}
    </span>
  );
}
