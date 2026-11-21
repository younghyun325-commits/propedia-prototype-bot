/**
 * P38 E 조건 값의 출처 표시(대시보드 부품): 내가 입력 / AI가 채움 / 답에서 정함 / 자료로 계산 / 기본값 (+ 잠금 아이콘 "고정").
 * 'AI가 채움'(llm_inferred)·'답에서 정함'은 P40·P41에서 쓴다(이번에는 부품과 테스트만). 지금 조건 칩의 출처 표시가 이 부품을 쓴다.
 * 아이콘 + 글자를 함께 둔다(색만으로 구분하지 않음). 실선 = 사용자가 정함(내가 입력·확인함), 점선 = 그 밖(P31 규칙).
 */
import { Lock, Pencil, Sparkles, MessageSquare, Calculator, Circle, type LucideIcon } from 'lucide-react';

import { LOCKED_LABEL, SOURCE_BADGE_LABEL, type SourceBadgeKind } from '../../lib/dashCopy';

const ICON: Record<SourceBadgeKind, LucideIcon> = {
  user_edited: Pencil,
  llm_inferred: Sparkles,
  answer_rule: MessageSquare,
  derived: Calculator,
  default: Circle,
  user_stated: MessageSquare,
};

export interface SourceBadgeProps {
  source: SourceBadgeKind;
  locked?: boolean;
  /** 이름 덮어쓰기(예: "질문 3개에서 고름") */
  label?: string;
  /** 실선(사용자가 정했거나 확인함) */
  solid?: boolean;
  testId?: string;
  /** P39 A-4 잠금 표시 부분 테스트 id(조건 칩 'chip-locked') */
  lockTestId?: string;
  /** 출처 이름 글자 부분 테스트 id(조건 칩 'chip-source') */
  labelTestId?: string;
}

export default function SourceBadge({ source, locked = false, label, solid, testId, lockTestId, labelTestId }: SourceBadgeProps) {
  const Icon = ICON[source];
  const isSolid = solid ?? source === 'user_edited';
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-1.5 text-xs text-ink-muted ${isSolid ? 'border-solid border-ink/30' : 'border-dashed border-ink/30'}`}
      data-testid={testId}
      data-source={source}
      data-locked={locked ? '1' : '0'}
    >
      <Icon size={12} aria-hidden={true} className="shrink-0" />
      <span data-testid={labelTestId}>{label ?? SOURCE_BADGE_LABEL[source]}</span>
      {locked && (
        <span className="inline-flex items-center gap-0.5 font-medium text-ink-sub" data-testid={lockTestId}>
          <Lock size={12} aria-hidden={true} className="shrink-0" />
          <span>{LOCKED_LABEL}</span>
        </span>
      )}
    </span>
  );
}
