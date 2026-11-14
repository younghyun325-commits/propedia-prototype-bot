import { DEPOSIT_NOTES, NO_JEONSE_INDEX_NOTE } from '../lib/depositNotes';

/** P9 B-7 전세·월세 모드 문구 묶음(S11·S12가 같은 상수를 쓴다) */
export default function DepositNotes({ testId = 'deposit-notes' }: { testId?: string }) {
  return (
    <ul
      className="list-disc space-y-1 rounded-card border border-border bg-white py-3 pl-9 pr-5 text-sm text-ink-sub"
      data-testid={testId}
    >
      {DEPOSIT_NOTES.map((t, i) => (
        <li key={t}>
          {t}
          {i === 1 && <span className="ml-1 text-xs text-ink-muted">{NO_JEONSE_INDEX_NOTE}</span>}
        </li>
      ))}
    </ul>
  );
}
