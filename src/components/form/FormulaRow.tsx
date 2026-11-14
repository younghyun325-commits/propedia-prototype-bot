import type { ReactNode } from 'react';
import { IconArrowRight } from '../Icons';

/** "연 소득 5,500만 원 × 40% → 연 2,200만 원까지". 계산식은 회색, 결과는 보라 굵게 */
export default function FormulaRow({
  formula,
  result,
  testId,
}: {
  formula: ReactNode;
  result: ReactNode;
  testId?: string;
}) {
  return (
    <div
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-card bg-surface px-5 py-4"
      data-testid={testId}
    >
      <span className="text-[15px] text-ink-sub">{formula}</span>
      <IconArrowRight width={16} height={16} className="text-ink-muted" />
      <strong className="text-xl font-bold text-primary-ink">{result}</strong>
    </div>
  );
}
