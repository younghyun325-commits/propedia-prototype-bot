/**
 * A05-2 I 완화 제안 — 묶음 1 "예산 안에서 맞는 단지"가 0~2곳일 때 그 위에. 엔진이 묶음 1(known_fit) 수로 센 제안(relaxBasis 'known_fit', D296) 최대 3개.
 * [이렇게 바꿔 보기] = 그 변경을 **확인된 사용자 값**으로 저장(lib/intakeStore saveIntake — 이전 프로필은 profileHistory로) → ListPage가 "조건을 바꿨어요 · 되돌리기" 띠.
 * 바꿀 값은 엔진 완화 후보(relaxCandidates — 같은 id)에서 그대로 가져온다(화면에서 새로 만들지 않음). 돈 조건 제안은 엔진이 만들지 않는다.
 */
import { Link } from 'react-router-dom';
import type { ListupData, ListupMoney, ListupResult } from '../../engine/listup/types';
import type { IntakeFields } from '../../domain/intakeProfile';
import { APP_PATHS } from '../copy';
import { LIST_COPY as C } from './listCopy';
import { applyRelax } from './relaxApply';

export default function RelaxPanel({
  result,
  fields,
  money,
  data,
  knownFit,
  onApplied,
}: {
  result: ListupResult;
  fields: IntakeFields;
  money: ListupMoney | null;
  data: ListupData;
  knownFit: number;
  onApplied: () => void;
}) {
  const anyCommuteOk = result.items.some((x) => x.conds.some((c) => c.id === 'commute' && c.state !== 'unknown'));
  if (result.relax.length)
    return (
      <div className="space-y-2 rounded-card border border-border bg-surface p-3" data-testid="relax-panel">
        {knownFit === 0 && <p className="text-sm font-medium">{C.none}</p>}
        <p className="text-sm font-semibold">{C.relaxTitle}</p>
        <ul className="space-y-2">
          {result.relax.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-2 text-sm" data-testid="relax-row" data-relax={s.id}>
              <span className="min-w-0 flex-1">{s.sentence}</span>
              <button
                type="button"
                onClick={() => applyRelax(s.id, fields, money, data, anyCommuteOk) && onApplied()}
                className="inline-flex min-h-11 shrink-0 items-center rounded-control border border-primary-border px-3 font-medium text-primary-ink"
                data-testid="relax-apply"
              >
                {C.relaxApply}
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  if (knownFit > 0 && !result.relaxNote) return null;
  return (
    <div className="space-y-2 rounded-card border border-border bg-surface p-3 text-sm" data-testid="relax-panel">
      {knownFit === 0 && <p className="font-medium">{C.none}</p>}
      {result.relaxNote && <p data-testid="relax-note">{result.relaxNote}</p>}
      <Link to={APP_PATHS.profile} className="inline-flex min-h-11 items-center font-medium text-primary-ink underline" data-testid="relax-review">
        {C.relaxReview}
      </Link>
    </div>
  );
}
