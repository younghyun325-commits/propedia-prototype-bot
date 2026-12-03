import {
  Card,
  ChipGroup,
  InfoNote,
  OptionCardGroup,
  PendingNote,
  RuleChip,
  WarningBox,
  toChipRule,
} from '../../components/form';
import {
  IconApartment,
  IconBriefcase,
  IconBuilding,
  IconCalendar,
  IconCash,
  IconDoc,
  IconHome,
  IconListCheck,
  IconPercent,
  IconScale,
  IconShield,
} from '../../components/Icons';
import { JOBS, SCORE_BAND_OPTIONS, TENURES, labelOf, type Job } from '../../config/options';
import { getRule } from '../../engine/rules';
import { isPending } from '../../engine/types';
import { pendingLabels } from '../../lib/fundingModel';
import { formatMan } from '../../lib/money';
import { useFundingView } from '../../lib/useFundingModel';
import { useAnalysisStore, type CreditInfoInput } from '../../store/analysis';
import ScreenLayout from './ScreenLayout';
import TermText from '../../components/TermText';

const JOB_ICON: Record<Job, JSX.Element> = {
  employee_large: <IconApartment />,
  employee_general: <IconBuilding />,
  self_employed: <IconDoc />,
  no_income: <IconHome />,
};

function FactorRow({
  icon,
  title,
  sub,
  value,
  testId,
}: {
  icon: JSX.Element;
  title: string;
  sub: string;
  value: string;
  testId?: string;
}) {
  return (
    <li className="flex items-start gap-3 py-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-surface text-ink-sub">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-ink">
          <TermText text={title} inline />
        </span>
        <span className="block text-sm text-ink-muted">
          <TermText text={sub} />
        </span>
      </span>
      <span
        className="shrink-0 rounded bg-surface px-2 py-1 text-sm text-ink-sub ring-1 ring-border"
        data-testid={testId}
      >
        {value}
      </span>
    </li>
  );
}

export default function S05CreditPage() {
  const c = useAnalysisStore((s) => s.credit);
  const l = useAnalysisStore((s) => s.loanCommon);
  const set = useAnalysisStore((s) => s.setSection);
  const setC = (patch: Partial<CreditInfoInput>) => set('credit', patch);
  const view = useFundingView();
  const m = view.model;
  const rules = view.rules ?? [];
  const over = getRule(rules, 'credit.over_100m', view.asOf);

  const job = (
    <Card icon={<IconBriefcase />} title="직업과 고용 형태" subtitle="하나만 골라요">
      <OptionCardGroup
        label="직업과 고용 형태"
        value={c.job}
        onChange={(v) => setC({ job: v })}
        options={JOBS.map((j) => ({ ...j, icon: JOB_ICON[j.value] }))}
      />
      {c.job === 'no_income' && (
        <InfoNote className="mt-3" testId="no-income-note">
          소득 증빙이 없으면 받을 수 있는 한도가 크게 줄어요
        </InfoNote>
      )}
    </Card>
  );

  const tenure = (
    <Card
      icon={<IconCalendar />}
      title="현 직장 재직 기간"
      subtitle="사업자는 사업을 시작한 날부터 세요"
    >
      <ChipGroup
        mode="single"
        label="재직 기간"
        columns={4}
        options={TENURES}
        value={c.tenure}
        onChange={(v) => setC({ tenure: v })}
      />
      <InfoNote className="mt-3">
        금융회사마다 소득 대비 한도 배수와 최소 재직 기간이 달라요. 직업·재직 기간은 저장만 하고
        한도 계산에는 쓰지 않아요.
      </InfoNote>
    </Card>
  );

  const h = m?.headroomTier1 ?? null;
  const headroomValue = !h
    ? '소득 입력 전'
    : isPending(h)
      ? '확인 전 규칙'
      : `연 ${formatMan(h.value.headroomMan)}`;
  const ex = m && !isPending(m.existing) ? m.existing : null;

  const factors = (
    <Card
      icon={<IconListCheck />}
      title="신용대출 한도를 정하는 것"
      subtitle="앞에서 입력한 값과 함께 봐요"
    >
      <ul className="divide-y divide-border">
        <FactorRow
          icon={<IconCash />}
          title="연 소득"
          sub="공통 정보에서 입력한 세전 연 소득"
          value={
            l.annualIncomeMan === undefined || l.annualIncomeMan === null
              ? '입력 전'
              : formatMan(l.annualIncomeMan)
          }
        />
        <FactorRow
          icon={<IconBuilding />}
          title="직업·재직 기간"
          sub="금융회사마다 소득 대비 한도 배수와 최소 재직 기간이 달라요"
          value={
            [labelOf(JOBS, c.job)?.replace(/^직장인 \((.*)\)$/, '$1'), labelOf(TENURES, c.tenure)]
              .filter(Boolean)
              .join(' · ') || '입력 전'
          }
        />
        <FactorRow
          icon={<IconShield />}
          title="신용점수 구간"
          sub="점수 구간에 따라 금리 범위가 달라져요"
          value={labelOf(SCORE_BAND_OPTIONS, l.creditScoreBand) ?? '입력 전'}
        />
        <FactorRow
          icon={<IconPercent />}
          title="DSR 여유"
          sub={
            h && !isPending(h) && ex
              ? `연 원리금 한도 ${formatMan(h.value.capAnnualRaw)} − 기존 대출 원리금 ${formatMan(ex.value.totalMan)}${ex.value.source === 'assumption' && ex.trace.assumptions.length ? ' (가정 포함)' : ''}`
              : '연 원리금 한도 − 기존 대출 원리금'
          }
          value={headroomValue}
          testId="credit-headroom"
        />
      </ul>
      {h && isPending(h) && <PendingNote labels={pendingLabels(h, rules)} />}
    </Card>
  );

  const existingLimit = l.existingCreditLimitMan ?? 0;
  const rule = (
    <Card
      icon={<IconScale />}
      title="신용대출을 받을 때 확인할 규칙"
      subtitle="출처 문서와 함께 보여 줘요"
    >
      {over && over.unit === 'blocked' ? (
        <WarningBox
          testId="credit-over-warning"
          title={over.label}
          source={<RuleChip rule={toChipRule(over)} />}
        >
          <TermText text={over.value ? `${over.value.message}. ` : '규칙 내용은 원문 확인 필요. '} />
          <TermText text="지금 가진 신용대출·마이너스통장 한도 " />
          {formatMan(existingLimit)}과 새 신용대출을 합쳐서 확인해요.
        </WarningBox>
      ) : (
        <p className="text-sm text-ink-muted">
          {/* P20 C-5 실패면 계속 "불러오는 중"으로 두지 않는다(위 안내에서 다시 시도) */}
          {view.status === 'error' ? '규칙을 불러오지 못했어요. 위 안내에서 다시 시도해 주세요' : '규칙을 불러오는 중이에요…'}
        </p>
      )}
    </Card>
  );

  return (
    <ScreenLayout
      id="S05"
      left={
        <>
          {job}
          {tenure}
        </>
      }
      right={
        <>
          {factors}
          {rule}
        </>
      }
    />
  );
}
