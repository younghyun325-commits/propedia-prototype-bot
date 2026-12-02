/** DS3 "지금 맞는 단지 N곳"(숫자 하나 — 카드 줄 한도) — 질문·직접 고르기 공용 */
import { plain } from '../../copy/plain';

const S = plain.start;

export function CountLine({ n, label = S.count, unit = S.countUnit, testId = 'live-count' }: { n: number | null; label?: string; unit?: string; testId?: string }) {
  return (
    <p className="v2-count" data-copy="card-line" data-testid={testId} data-n={n ?? undefined} aria-live="polite">
      {n === null ? (
        S.countWait
      ) : (
        <>
          {label}{' '}
          <strong>
            {n.toLocaleString('ko-KR')}
            {unit}
          </strong>
        </>
      )}
    </p>
  );
}
