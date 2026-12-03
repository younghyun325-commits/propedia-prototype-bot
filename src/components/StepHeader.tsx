import { STEPS } from '../screens';
import TermText from './TermText';
import HowCalcSlot from './HowCalcSlot';
interface Props {
  step: number;
  totalSteps?: number;
  badge: string;
  title: string;
  description?: string;
}

/** "STEP 1 / 7 · 매물 조건" 배지 + 제목 + 설명(P14: 전체 단계 수는 screens.ts STEPS 길이) */
export default function StepHeader({ step, totalSteps = STEPS.length, badge, title, description }: Props) {
  return (
    <div className="mb-10">
      <span className="inline-block rounded bg-primary-soft px-2 py-0.5 text-badge font-medium text-primary-ink">
        STEP {step} / {totalSteps} · <TermText text={badge} />
      </span>
      <h1 className="mt-3 text-title text-ink">
        <TermText text={title} />
      </h1>
      {description && (
        // P39 A-3 설정 안에서는 접힌 "어떻게 계산했나요?"로 옮긴다(HowCalcSlot)
        <HowCalcSlot>
          <p className="mt-2 text-lead text-ink-sub">
            <TermText text={description} />
          </p>
        </HowCalcSlot>
      )}
    </div>
  );
}
