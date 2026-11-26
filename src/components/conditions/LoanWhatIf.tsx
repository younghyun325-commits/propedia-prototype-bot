/**
 * P46 D-2 "대출 더해 보기"(색 기준 패널의 '조건 비교' 안 · 내 조건 패널 '대출 정보' 묶음 — 같은 store 칸을 쓴다).
 * - 대출 계산 [자동(집값 기준) | 금액 고정] → store funding.loanEstimate(이 브라우저에만, 링크·연결 코드·MCP로 나가지 않음)
 * - (고정이면) 대출 금액(만 원)
 * - 연소득(선택) → 조건 칸 loanCommon.annualIncomeMan(setCondition, 출처 '내가 고름'). 넣으면 DSR까지(소득 반영)
 * - 기존 대출 월 상환액(선택) → store loanCommon.monthlyPaymentMan(+ monthlyOverrideOn, 설정 S03과 같은 칸)
 * 바꾸면 신호등이 300ms 뒤 다시 칠해진다(useConditionCalc 지금 규칙 — 스타일·자료는 다시 받지 않음).
 * 실거주가 아니거나 가격 기준을 고정했으면(D115) 안내 한 줄 + 단추만.
 * 문구는 lib/fitLegendCopy 한 곳.
 */
import { useAnalysisStore } from '../../store/analysis';
import { listingUse } from '../../store/sections';
import { setCondition, resetFieldToAuto, useConditionProfile } from '../../lib/conditionProfileStore';
import { LOAN_WHATIF_COPY as C } from '../../lib/fitLegendCopy';
import MoneyInput from '../form/MoneyInput';
import { PURPOSE_BLUE_NOTE } from '../../lib/purposeCopy';

export default function LoanWhatIf({ testId = 'loan-whatif', income = true }: { testId?: string; income?: boolean }) {
  const le = useAnalysisStore((s) => s.funding.loanEstimate ?? null);
  const loanCommon = useAnalysisStore((s) => s.loanCommon);
  const use = useAnalysisStore((s) => listingUse(s));
  const assetTypes = useAnalysisStore((s) => s.listing?.assetTypes ?? ['apartment']);
  const purpose = useAnalysisStore((s) => s.purpose);
  const profile = useConditionProfile();
  const setSection = useAnalysisStore((s) => s.setSection);
  const fixedBasis = !!profile.fields['price.limit']?.locked;
  const mode = le?.mode ?? 'auto';
  const btn = (on: boolean) =>
    `whitespace-nowrap rounded-control border px-2 py-1 text-xs ${on ? 'border-primary-border bg-primary-soft-gradient font-semibold text-primary-ink' : 'border-border bg-white text-ink hover:bg-surface'}`;

  // P53 2-4 원정 투자자면 같은 뜻의 안내를 목적 문구 한 줄로(두 줄이 나오지 않게). 판정은 그대로
  if (use !== 'live' || !assetTypes.includes('apartment'))
    return (
      <p className="text-xs text-ink-sub" data-testid={`${testId}-off`} data-purpose-note={purpose === 'remote_investor' ? '1' : undefined}>
        {purpose === 'remote_investor' ? PURPOSE_BLUE_NOTE : C.notLive}
      </p>
    );
  if (fixedBasis)
    return (
      <div className="flex flex-wrap items-center gap-1 text-xs text-ink-sub" data-testid={`${testId}-fixed-basis`}>
        <span>{C.fixedBasis}</span>
        <button type="button" className={btn(false)} onClick={() => resetFieldToAuto('price.limit')} data-testid={`${testId}-unfix`}>
          {C.unfix}
        </button>
      </div>
    );

  const monthly = loanCommon.monthlyOverrideOn ? (loanCommon.monthlyPaymentMan ?? null) : null;
  return (
    <div className="space-y-2 text-xs" data-testid={testId} data-mode={mode}>
      <div role="group" aria-label={C.modeGroup} className="flex flex-wrap items-center gap-1">
        <span className="text-ink-muted">{C.modeGroup}</span>
        {(['auto', 'fixed'] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            className={btn(mode === m)}
            onClick={() => setSection('funding', { loanEstimate: { mode: m, fixedMan: le?.fixedMan ?? null } })}
            data-testid={`${testId}-mode-${m}`}
          >
            {C.mode[m]}
          </button>
        ))}
      </div>
      {mode === 'fixed' && (
        <MoneyInput
          id={`${testId}-fixed`}
          label={C.fixedLabel}
          value={le?.fixedMan ?? null}
          onChange={(v) => setSection('funding', { loanEstimate: { mode: 'fixed', fixedMan: v } })}
        />
      )}
      {income && (
        <MoneyInput
          id={`${testId}-income`}
          label={C.incomeLabel}
          optional
          value={(profile.fields['loanCommon.annualIncomeMan']?.value as number | null | undefined) ?? null}
          hint={C.incomeHint}
          onChange={(v) => {
            if (v === null) resetFieldToAuto('loanCommon.annualIncomeMan');
            else setCondition('loanCommon.annualIncomeMan', v, 'user', 'panel');
          }}
        />
      )}
      <MoneyInput
        id={`${testId}-monthly`}
        label={C.monthlyLabel}
        optional
        value={monthly}
        onChange={(v) => setSection('loanCommon', { monthlyOverrideOn: v !== null, monthlyPaymentMan: v })}
      />
      <p className="text-ink-muted">{C.privacy}</p>
    </div>
  );
}
