import {
  Card,
  ChipGroup,
  FormulaRow,
  HeaderChip,
  InfoNote,
  MoneyInput,
  PendingNote,
  RuleChip,
  Toggle,
  toChipRule,
} from '../../components/form';
import RuleMark from '../../components/RuleMark';
import { IconCalc, IconCash, IconLayers, IconPercent, IconShield } from '../../components/Icons';
import { SCORE_BAND_OPTIONS } from '../../config/options';
import { getRule } from '../../engine/rules';
import { pct } from '../../engine/trace';
import { isPending } from '../../engine/types';
import { pendingLabels } from '../../lib/fundingModel';
import { formatMan } from '../../lib/money';
import { useFundingView } from '../../lib/useFundingModel';
import { useAnalysisStore, type LoanCommonInput } from '../../store/analysis';
import ScreenLayout, { LoadingNote } from './ScreenLayout';
import { AssumptionChips } from './parts';
import TermText from '../../components/TermText';

export default function S03LoanCommonPage() {
  const l = useAnalysisStore((s) => s.loanCommon);
  const set = useAnalysisStore((s) => s.setSection);
  const setL = (patch: Partial<LoanCommonInput>) => set('loanCommon', patch);
  const view = useFundingView();
  const m = view.model;
  const rules = view.rules ?? [];
  const tier1 = getRule(rules, 'dsr.cap.tier1', view.asOf);
  const tier2 = getRule(rules, 'dsr.cap.tier2', view.asOf);
  const ratioText = (r: typeof tier1) =>
    r && r.unit === 'ratio' && r.value !== null ? pct(r.value.ratio) : '원문 확인 필요';

  const total =
    (l.existingMortgageMan ?? 0) + (l.existingCreditLimitMan ?? 0) + (l.existingOtherMan ?? 0);

  const income = (
    <Card icon={<IconCash />} title="소득" subtitle="세금을 떼기 전 1년 소득">
      <MoneyInput
        id="income"
        label="세전 연 소득"
        value={l.annualIncomeMan}
        onChange={(v) => setL({ annualIncomeMan: v })}
        hint="원천징수영수증·소득금액증명원의 연간 소득 기준이에요"
      />
    </Card>
  );

  const score = (
    <Card icon={<IconShield />} title="신용점수 구간" subtitle="하나만 골라요">
      <ChipGroup
        mode="single"
        label="신용점수 구간"
        columns={2}
        options={SCORE_BAND_OPTIONS}
        value={l.creditScoreBand}
        onChange={(v) => setL({ creditScoreBand: v })}
      />
      <InfoNote className="mt-4">
        신용대출 상품 비교에서 이 구간의 공시 금리를 보여 줘요. 모르면 신용평가사 앱에서 확인할 수
        있어요.
      </InfoNote>
    </Card>
  );

  const existing = (
    <Card
      icon={<IconLayers />}
      title="지금 있는 대출"
      subtitle="종류별 잔액만 적어도 돼요"
      right={<HeaderChip testId="existing-total">합계 {formatMan(total)}</HeaderChip>}
    >
      <div className="space-y-4">
        <MoneyInput
          id="ex-mortgage"
          label="① 주택담보대출 잔액"
          value={l.existingMortgageMan}
          onChange={(v) => setL({ existingMortgageMan: v })}
        />
        <MoneyInput
          id="ex-credit"
          label="② 신용대출 + 마이너스통장 총 한도"
          value={l.existingCreditLimitMan}
          onChange={(v) => setL({ existingCreditLimitMan: v })}
          hint="마이너스통장은 쓴 금액이 아니라 약정 한도를 적어요"
        />
        <MoneyInput
          id="ex-other"
          label="③ 기타 대출 잔액 (카드론·할부·학자금)"
          value={l.existingOtherMan}
          onChange={(v) => setL({ existingOtherMan: v })}
        />
        <div id="monthly">
          <Toggle
            id="monthly-toggle"
            icon={<IconCalc width={18} height={18} />}
            label="월 상환액을 직접 입력할게요"
            checked={!!l.monthlyOverrideOn}
            onChange={(on) => setL({ monthlyOverrideOn: on })}
          />
        </div>
        {l.monthlyOverrideOn && (
          <MoneyInput
            id="monthly-payment"
            label="지금 대출의 월 상환액 합계"
            value={l.monthlyPaymentMan}
            onChange={(v) => setL({ monthlyPaymentMan: v })}
            hint="원금과 이자를 합친 한 달 상환액"
          />
        )}
        <InfoNote>
          빈 칸은 0원으로 봐요. 금리·만기를 모르면 정해 둔 가정으로 연간 원리금을 추정해요. 월
          상환액을 직접 넣으면 더 정확해요.
        </InfoNote>
      </div>
    </Card>
  );

  let previewBody: JSX.Element;
  if (!m) {
    previewBody = <LoadingNote error={view.error} />;
  } else if (!m.headroomTier1) {
    previewBody = (
      <p className="rounded-card bg-surface px-5 py-4 text-sm text-ink-muted">
        세전 연 소득을 넣으면 바로 계산해요.
      </p>
    );
  } else if (isPending(m.headroomTier1)) {
    previewBody = <PendingNote labels={pendingLabels(m.headroomTier1, rules)} />;
  } else {
    const h = m.headroomTier1;
    const ex = isPending(m.existing) ? null : m.existing;
    previewBody = (
      <div className="space-y-3">
        <FormulaRow
          testId="dsr-cap"
          formula={`연 소득 ${formatMan(l.annualIncomeMan ?? 0)} × ${pct(h.value.capRatio)}`}
          result={`연 ${formatMan(h.value.capAnnualRaw)}까지`}
        />
        <p className="text-sm text-ink-sub" data-testid="dsr-headroom">
          기존 대출 연 원리금 {ex ? formatMan(ex.value.totalMan) : '-'} · <TermText text="DSR 여유" />{' '}
          <strong className="text-primary-ink">연 {formatMan(h.value.headroomMan)}</strong>
        </p>
        {ex && ex.trace.formula && <p className="text-xs text-ink-muted">{ex.trace.formula}</p>}
        {ex && <AssumptionChips assumptions={ex.trace.assumptions} />}
      </div>
    );
  }

  const preview = (
    <Card
      icon={<IconPercent />}
      title="연간 원리금 상환 한도 미리보기"
      subtitle="입력값으로 바로 계산해요"
      source={tier1 ? <RuleChip rule={toChipRule(tier1)} /> : undefined}
    >
      {previewBody}
      <InfoNote className="mt-4">
        DSR(모든 대출의 연간 원리금 ÷ 연 소득)은 1금융권 {ratioText(tier1)}, 2금융권{' '}
        {ratioText(tier2)} 이하로 정해져요.
        <RuleMark rules={[tier1, tier2].filter((r) => !!r).map((r) => toChipRule(r!))} testId="s03-dsr-note-mark" />{' '}
        <TermText text="스트레스 DSR 가산금리는 대출 종류·지역에 따라 다음 단계에서 반영해요." />
      </InfoNote>
    </Card>
  );

  return (
    <ScreenLayout
      id="S03"
      left={
        <>
          {income}
          {score}
        </>
      }
      right={
        <>
          {existing}
          {preview}
        </>
      }
    />
  );
}
