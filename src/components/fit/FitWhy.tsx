/**
 * P32 D "왜 이 색이에요?" — 상태 배지 + (빨강·노랑이면) 까닭 한 줄 + 항목 목록(✓ ✕ ! ? + 사실 문장) + 평형대별 결과(접힘) + 근거 보기.
 * 사실만 쓴다(권유 문구 없음). 항목 순서는 엔진 그대로(가격 → 평형대 → 규제 → 꼭 → 있으면 좋음 → 자료).
 * fold: S14처럼 "왜 이 색이에요?"를 접어 둘 때.
 */
import type { Trace } from '../../engine/types';
import { LOAN_BANK_NOTE, bandLabel } from '../../engine/fit';
import { LOAN_FIT_METHOD_TEXT, NO_INCOME_ASSUMPTION } from '../../engine/loanFit';
import { man } from '../../engine/trace';
import {
  FIT_LOAN_METHOD_PREFIX,
  FIT_WHY_TITLE,
  fitCashLine,
  fitLoanLine,
  VERDICT_ICON,
  VERDICT_SR,
  fitSummaryLine,
  fitStyle,
  type FitResult,
} from '../../lib/fitView';
import FitBadge, { FitDot } from './FitBadge';
import TraceButton from '../TraceButton';
import TermText from '../TermText';
import RuleMark from '../RuleMark';

export default function FitWhy({
  result,
  trace,
  testId = 'fit-why',
  fold = false,
}: {
  result: FitResult;
  trace: Trace | null;
  testId?: string;
  fold?: boolean;
}) {
  const summary = fitSummaryLine(result);
  const loan = result.loan ?? null;
  // P46 계산 줄: 파랑 = "내 돈 ○ + 대출 추정 ○ = ○까지", 초록(파랑 계산을 한 경우) = "내 돈 ○까지"
  const calcLine =
    result.status === 'blue' && loan ? (
      <div className="mt-1 rounded-control bg-surface px-2 py-1 text-xs" data-testid={`${testId}-loan`}>
        <p className="flex flex-wrap items-center gap-1 font-semibold text-ink">
          <TermText text={fitLoanLine(man(loan.cashMan), man(loan.loanMan), man(loan.limitMan))} />
          <RuleMark rules={loan.rules} testId={`${testId}-loan-rules`} />
        </p>
        <p className="text-ink-sub" data-testid={`${testId}-loan-method`}>
          {FIT_LOAN_METHOD_PREFIX} {LOAN_FIT_METHOD_TEXT[loan.method]}
          {loan.method === 'ltv_only' ? ` (${NO_INCOME_ASSUMPTION})` : ''}
        </p>
        {loan.overRule && loan.ruleLoanMan !== null && (
          <p className="text-ink-sub" data-testid={`${testId}-loan-over`}>
            규칙 한도(확인 전) {man(loan.ruleLoanMan)}보다 커요
          </p>
        )}
        <p className="text-ink-muted" data-testid={`${testId}-bank-note`}>
          {LOAN_BANK_NOTE}
        </p>
      </div>
    ) : result.status === 'green' && result.loan !== undefined && result.priceLimitMan !== null ? (
      <p className="mt-1 text-xs font-semibold text-ink" data-testid={`${testId}-cash`}>
        {fitCashLine(man(result.priceLimitMan))}
      </p>
    ) : result.loanNote ? (
      <p className="mt-1 text-xs text-ink-sub" data-testid={`${testId}-loan-note`}>
        {result.loanNote}
      </p>
    ) : null;
  const body = (
    <>
      {calcLine}
      {summary && (
        <p className="mt-1 text-xs font-semibold text-ink" data-testid={`${testId}-summary`}>
          <TermText text={summary} />
        </p>
      )}
      <ul className="mt-1 space-y-1" data-testid={`${testId}-items`}>
        {result.items.map((i, n) => (
          <li
            key={`${i.key}-${n}`}
            className="flex items-start gap-1.5 text-xs"
            data-testid="fit-item"
            data-key={i.key}
            data-verdict={i.verdict}
          >
            <span aria-hidden="true" className="w-3 shrink-0 text-center font-bold text-ink-sub">
              {VERDICT_ICON[i.verdict]}
            </span>
            <span className="sr-only">{VERDICT_SR[i.verdict]}: </span>
            <span className="text-ink">
              <TermText text={i.fact} />
              {i.source && (
                <span className="block text-ink-muted" data-testid="fit-item-source">
                  {i.source}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
      {result.perBand.length > 1 && (
        <details className="mt-1 text-xs" data-testid={`${testId}-bands`}>
          <summary className="cursor-pointer text-ink-sub">평형대별 결과</summary>
          <table className="mt-1">
            <caption className="sr-only">평형대별 조건 비교 결과</caption>
            <thead>
              <tr>
                <th scope="col" className="pr-3 text-left font-medium text-ink-muted">
                  평형대
                </th>
                <th scope="col" className="text-left font-medium text-ink-muted">
                  결과
                </th>
              </tr>
            </thead>
            <tbody>
              {result.perBand.map((b) => (
                <tr key={b.band}>
                  <td className="pr-3">{bandLabel(b.band)}</td>
                  <td>
                    <span className="inline-flex items-center gap-1">
                      <FitDot status={b.status} size={18} />
                      {fitStyle(b.status).label}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
      {trace && (
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <TraceButton trace={trace} label="근거 보기" testId={`${testId}-trace`} />
        </div>
      )}
    </>
  );
  return (
    <div
      role="group"
      className="rounded-control border border-border bg-white p-2"
      data-testid={testId}
      data-status={result.status}
      aria-label={FIT_WHY_TITLE}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <FitBadge status={result.status} band={result.band} testId={`${testId}-badge`} />
        {/* P32 A-6 가격 기준 숫자를 만든 규칙: 접혀 있어도 같은 카드에 "확인 전"·"반영 안 됨"이 보이게 */}
        {trace &&
          trace.rules.length > 0 &&
          result.items.some((i) => i.key === 'price' && i.ruleIds?.length) && (
            <RuleMark rules={trace.rules} />
          )}
      </div>
      {fold ? (
        <details className="mt-1" data-testid={`${testId}-fold`}>
          <summary className="cursor-pointer text-xs font-medium text-ink-sub">
            {FIT_WHY_TITLE}
          </summary>
          {body}
        </details>
      ) : (
        <>
          <p className="mt-1 text-xs font-semibold text-ink-sub">{FIT_WHY_TITLE}</p>
          {body}
        </>
      )}
    </div>
  );
}
