interface Props {
  step: number;
  totalSteps?: number;
  badge: string;
  title: string;
  description?: string;
}

/** "STEP 1 / 5 · 매물 조건" 배지 + 제목 + 설명 */
export default function StepHeader({ step, totalSteps = 5, badge, title, description }: Props) {
  return (
    <div className="mb-10">
      <span className="inline-block rounded bg-primary-soft px-2 py-0.5 text-badge font-medium text-primary-ink">
        STEP {step} / {totalSteps} · {badge}
      </span>
      <h1 className="mt-3 text-title text-ink">{title}</h1>
      {description && <p className="mt-2 text-lead text-ink-sub">{description}</p>}
    </div>
  );
}
