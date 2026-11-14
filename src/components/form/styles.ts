/** 입력 컴포넌트 공통 클래스(디자인 토큰만 쓴다) */
export const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-border focus-visible:ring-offset-2';

/** 선택된 카드·칩: 보라 테두리 + 옅은 그라데이션 배경 */
export const selectedBox =
  'border-primary-border bg-primary-soft-gradient ring-1 ring-primary-border';
export const idleBox = 'border-border bg-white hover:border-ink-muted/40';
export const disabledBox = 'cursor-not-allowed border-border bg-surface text-ink-muted';

export const readyBadge =
  'rounded bg-surface px-1.5 py-0.5 text-[11px] font-normal text-ink-muted ring-1 ring-border';
