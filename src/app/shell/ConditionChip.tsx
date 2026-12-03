/**
 * A02-2 상단 '내 조건' 칩(요약 + 확인 안 된 값 점). store를 읽으므로 따로 받는다(lazyScreens HomeConditionChipLazy) —
 * `/` 첫 화면 묶음에 store(분석 상태)를 넣지 않으려고. 받는 동안은 HomeShell의 "조건 없음" 칩(StaticConditionChip)이 보인다.
 */
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAnalysisStore } from '../../store/analysis';
import { APP_PATHS, SHELL_COPY } from '../copy';
import { chipSummaryOf } from './conditionChipSummary';

const CHIP_LINK_CLASS = 'inline-flex min-h-11 min-w-0 items-center gap-1 rounded-full px-2 text-xs text-ink-sub';

export default function ConditionChip() {
  const profile = useAnalysisStore((s) => s.profile);
  const cond = useAnalysisStore((s) => s.conditionProfile);
  const chip = useMemo(() => chipSummaryOf(profile, cond?.fields ?? null), [profile, cond]);
  const text = chip ? chip.text : SHELL_COPY.conditionChipEmpty;
  return (
    <Link
      to={APP_PATHS.profile}
      className={CHIP_LINK_CLASS}
      aria-label={`${SHELL_COPY.conditionChipLabel}: ${text}${chip?.unconfirmed ? ` (${SHELL_COPY.conditionChipUnconfirmed})` : ''}`}
      data-testid="home-condition-chip"
    >
      <span
        className={`inline-flex min-w-0 items-center gap-1 rounded-full border bg-surface px-2.5 py-1 ${chip ? 'border-border text-ink' : 'border-dashed border-border'}`}
        data-testid="home-condition-chip-text"
      >
        <span className="truncate">{text}</span>
        {chip?.unconfirmed ? <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-warn-dot" aria-hidden="true" data-testid="home-condition-chip-dot" /> : null}
      </span>
    </Link>
  );
}
