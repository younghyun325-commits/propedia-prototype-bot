import { useEffect, useState } from 'react';
import NumMark from '../../components/NumMark';
import RuleMark from '../../components/RuleMark';
import { OFFICETEL_S09_WARN } from '../../lib/officetelNotes';
import { useNavigate } from 'react-router-dom';
import {
  Card,
  HeaderChip,
  InfoNote,
  LimitTable,
  MoneyInput,
  PendingNote,
  RuleChips,
  toChipRule,
  type LimitRow,
} from '../../components/form';
import { focusRing } from '../../components/form/styles';
import { IconEdit, IconHome, IconLayers, IconSliders, IconTrendUp } from '../../components/Icons';
import { percentOf, roundRatePct } from '../../engine/finance';
import type { FundingPlanValue, MortgageValue } from '../../engine/loan';
import type { MaxPriceValue } from '../../engine/maxPrice';
import { formatMonthKo } from '../../engine/products';
import { getRule } from '../../engine/rules';
import { pct, term } from '../../engine/trace';
import { isPending, type Calc, type TraceWarning } from '../../engine/types';
import { pendingLabels, type FundingModel } from '../../lib/fundingModel';
import { formatMan } from '../../lib/money';
import { useFundingMix } from '../../lib/useOpportunity';
import FundingMixSection from './FundingMixSection';
import { useAnalysisStore, type AnalysisSections } from '../../store/analysis';
import { gangnamLoaders } from '../../data/loadGangnam';
import type { Rule } from '../../data/types';
import { AUX_SOURCE_TEXT, s09DepositAux } from '../../lib/depositAux';
import { S09_DEPOSIT_NO_LOAN, S09_DEPOSIT_RETURN, S09_DEPOSIT_TITLE } from '../../lib/depositNotes';
import ScreenLayout, { LoadingNote } from './ScreenLayout';
import { KV, KVBox, RateSourceChip, WarningsList } from './parts';
import { ASSETS_TOTAL_AS_EQUITY_NOTE, ASSETS_TOTAL_LABEL } from '../../config/glossary';
import TermText from '../../components/TermText';

const BINDING_LABEL = { ltv: 'LTV', price_band: '가격 구간', dsr: 'DSR' } as const;

function bindingText(v: MortgageValue): string {
  if (v.blocked) return '구입 목적 주택담보대출 제한';
  if (v.binding === 'dsr') return `LTV ${formatMan(v.candidates.ltv)}보다 DSR 한도가 작아 DSR 적용`;
  if (v.binding === 'price_band')
    return `가격 구간 한도 ${formatMan(v.candidates.priceBand ?? 0)} 적용`;
  return `LTV ${pct(v.ltvRatio)} 한도 적용`;
}

function Bar({
  parts,
  total,
}: {
  parts: { key: string; value: number; cls: string; label: string }[];
  total: number;
}) {
  if (!(total > 0)) return null;
  return (
    <div
      className="mt-5 flex h-3 w-full overflow-hidden rounded-full bg-surface"
      role="img"
      aria-label={parts.map((p) => `${p.label} ${formatMan(p.value)}`).join(', ')}
    >
      {parts
        .filter((p) => p.value > 0)
        .map((p) => (
          <span
            key={p.key}
            className={`h-full ${p.cls}`}
            style={{ width: `${(p.value / total) * 100}%` }}
          />
        ))}
    </div>
  );
}

function Line({
  dot,
  label,
  sub,
  value,
  tone,
  testId,
}: {
  dot: string;
  label: string;
  sub?: string;
  value: string;
  tone?: 'warn';
  testId?: string;
}) {
  return (
    <li className="flex items-start gap-3 border-b border-border py-4 last:border-b-0">
      <span className={`mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} />
      <span className="min-w-0 flex-1">
        <span
          className={`block text-sm font-medium ${tone === 'warn' ? 'text-warn-dot' : 'text-ink'}`}
        >
          <TermText text={label} />
        </span>
        {sub && (
          <span className="block text-sm text-ink-muted">
            <TermText text={sub} />
          </span>
        )}
      </span>
      <span
        className={`shrink-0 text-base font-semibold ${tone === 'warn' ? 'text-warn-dot' : 'text-ink'}`}
        data-testid={testId}
      >
        {value}
      </span>
    </li>
  );
}

/** 주담대 금리(%) 직접 입력 */
function RateEditor({ m }: { m: FundingModel }) {
  const set = useAnalysisStore((s) => s.setSection);
  const current = roundRatePct(m.baseRate.rate);
  // 입력 중인 글자(없으면 지금 금리를 보여 준다). 칸을 벗어나면 비운다.
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? String(current);
  return (
    <span className="flex flex-wrap items-center gap-2">
      <label htmlFor="rate-input" className="sr-only">
        주택담보대출 기본 금리(연 %)
      </label>
      <input
        id="rate-input"
        type="text"
        inputMode="decimal"
        value={text}
        onChange={(e) => {
          const t = e.target.value.replace(/[^\d.]/g, '');
          setDraft(t);
          if (/^\d{1,2}(\.\d{1,2})?$/.test(t)) {
            const v = Number(t);
            if (v > 0 && v <= 30) set('assumptions', { mortgageRatePct: v });
          }
        }}
        onBlur={() => setDraft(null)}
        className={`h-9 w-20 rounded-control border border-border px-2 text-right text-sm ${focusRing}`}
      />
      <span className="text-sm text-ink">%</span>
      <RateSourceChip source={m.baseRate.source} month={m.baseRate.latest?.month} />
      {m.baseRate.source === 'override' && (
        <button
          type="button"
          onClick={() => set('assumptions', { mortgageRatePct: null })}
          className="text-xs text-ink-sub underline"
        >
          {m.baseRate.latest ? '최신 평균으로 되돌리기' : '기본값으로 되돌리기'}
        </button>
      )}
    </span>
  );
}

const TERM_CHOICES = [120, 180, 240, 300, 360, 420, 480];

/**
 * P9 B-4 최대 시세 카드 아래 접힌 줄 "전세나 월세를 놓는 경우". 기존 최대 시세(실거주)는 바꾸지 않고 보조로만 보인다.
 * 보증금: 이 자리 입력 → S10 입력값 → S06에서 고른 단지의 전세 중앙값 → 0. 대출은 0(전세를 놓은 상태의 대출 조건 미확인).
 */
function DepositAux({
  m,
  rules,
  asOf,
  sections,
}: {
  m: FundingModel;
  rules: readonly Rule[];
  asOf: string;
  sections: AnalysisSections;
}) {
  const rents = gangnamLoaders.rentCompare.useData();
  const [inputMan, setInputMan] = useState<number | null>(null);
  const sel = sections.mortgage.selectedComplex ?? null;
  const row =
    sel && rents.data
      ? (rents.data.rows.find((r) => r.complex_id === sel.complexId && r.area_band === sel.band) ??
        null)
      : null;
  const aux = s09DepositAux({
    sections,
    equityMan: m.equityMan,
    complexRow: row,
    inputMan,
    rules,
    asOf,
  });
  return (
    <details
      className="mt-4 rounded-control border border-border px-4 py-3"
      data-testid="deposit-aux"
    >
      <summary className="cursor-pointer text-sm font-medium text-ink">{S09_DEPOSIT_TITLE}</summary>
      <div className="mt-3 space-y-2 text-sm">
        <p className="font-semibold text-ink" data-testid="deposit-aux-text">
          <TermText text={aux.text} />
        </p>
        <p className="text-xs text-ink-muted" data-testid="deposit-aux-source">
          보증금: <TermText text={AUX_SOURCE_TEXT[aux.source]} />
          {aux.source === 'complex' && sel ? ` (${sel.name})` : ''} · {aux.calc.trace.formula}
        </p>
        <p className="text-ink-sub">
          <TermText text={S09_DEPOSIT_RETURN} />
        </p>
        <p className="text-ink-sub">
          <TermText text={S09_DEPOSIT_NO_LOAN} />
        </p>
        {aux.calc.value.excluded.map((e) => (
          <p key={e.key} className="text-xs text-ink-muted">
            반영 안 됨: {e.label}
          </p>
        ))}
        <MoneyInput
          id="aux-deposit"
          label="받을 보증금 직접 넣기"
          value={inputMan}
          onChange={setInputMan}
          optional
        />
      </div>
    </details>
  );
}

export default function S09FundingResultPage() {
  const { view, mix } = useFundingMix();
  const m = view.model;
  const rules = view.rules ?? [];
  const set = useAnalysisStore((s) => s.setSection);
  const saveRecent = useAnalysisStore((s) => s.saveRecent);
  const navigate = useNavigate();

  // 처음 도달하면 최근 분석에 스냅샷 저장(같은 분석이면 갱신)
  useEffect(() => {
    saveRecent();
  }, [saveRecent]);

  if (!m) {
    return (
      <ScreenLayout id="S09">
        <LoadingNote error={view.error} />
      </ScreenLayout>
    );
  }

  const usesLoans = m.include.mortgage || m.include.credit;
  const plan = m.plan;
  const planOk: Calc<FundingPlanValue> | null = plan && !isPending(plan) ? plan : null;
  const price = m.priceMan;

  // ── 제목 ──
  let title: string | undefined;
  if (!usesLoans) {
    const short = price !== null ? Math.max(0, price - m.equityMan) : 0;
    title =
      price === null
        ? `자기자본 ${formatMan(m.equityMan)}으로 계산할게요`
        : short > 0
          ? `${formatMan(price)} 집에는 ${formatMan(short)}이 모자라요`
          : `${formatMan(price)} 집을 지금 조건으로 마련할 수 있어요`;
  } else if (planOk) {
    const v = planOk.value;
    title =
      price === null || price === 0
        ? `${formatMan(v.totalMan)}을 마련할 수 있어요`
        : v.shortfallMan > 0
          ? `${formatMan(price)} 집에는 ${formatMan(v.shortfallMan)}이 모자라요`
          : `${formatMan(price)} 집을 지금 조건으로 마련할 수 있어요`;
  }

  // ── 좌측: 시세 기준 ──
  const total = usesLoans ? (planOk?.value.totalMan ?? null) : m.equityMan;
  const mortgageMan = planOk?.value.mortgageMan ?? 0;
  const creditMan = planOk?.value.creditMan ?? 0;
  const shortfall = usesLoans
    ? (planOk?.value.shortfallMan ?? 0)
    : price !== null
      ? Math.max(0, price - m.equityMan)
      : 0;
  const warnings: TraceWarning[] = planOk ? planOk.trace.warnings : [];

  let leftBody: JSX.Element;
  if (usesLoans && !plan) {
    leftBody = (
      <p className="text-sm text-ink-muted">{m.planMissing.join(', ')}을(를) 넣으면 계산해요.</p>
    );
  } else if (plan && isPending(plan)) {
    leftBody = <PendingNote labels={pendingLabels(plan, rules)} testId="plan-pending" />;
  } else {
    const t = total ?? 0;
    const denom = Math.max(price ?? 0, t);
    const share = price ? percentOf(t, price) : null;
    const mv = planOk?.value.mortgage?.value ?? null;
    const ch = planOk?.value.creditHeadroom?.value ?? null;
    const t2 = m.tier2Plan && !isPending(m.tier2Plan) ? m.tier2Plan.value : null;
    const cap2 = getRule(rules, 'dsr.cap.tier2', view.asOf);
    leftBody = (
      <>
        <p className="text-3xl font-bold leading-tight text-ink" data-testid="result-total">
          {formatMan(t)} 마련 가능
        </p>
        <p className="mt-1 text-sm text-ink-muted">
          {price
            ? `필요 금액 ${formatMan(price)} 중 ${share ?? 0}%`
            : '시세를 넣지 않아 필요 금액과 비교하지 않았어요'}
          {' · '}
          <TermText text="부대비용 제외" />
        </p>
        <Bar
          total={denom}
          parts={[
            { key: 'equity', value: m.equityMan, cls: 'bg-chart-equity', label: '자기자본' },
            {
              key: 'mortgage',
              value: mortgageMan,
              cls: 'bg-chart-mortgage',
              label: '주택담보대출',
            },
            { key: 'credit', value: creditMan, cls: 'bg-chart-credit', label: '신용대출' },
            {
              key: 'short',
              value: shortfall,
              cls: 'border border-dashed border-warn-dot bg-warn-bg',
              label: '부족한 금액',
            },
          ]}
        />
        <ul className="mt-4">
          <Line
            dot="bg-chart-equity"
            label="자기자본"
            sub="S02에서 입력한 값"
            value={formatMan(m.equityMan)}
            testId="row-equity"
          />
          {usesLoans && m.include.mortgage && (
            <Line
              dot="bg-chart-mortgage"
              label={`주택담보대출${m.mortgageProduct ? ` · ${m.mortgageProduct.bank}` : ''}`}
              sub={mv ? bindingText(mv) : undefined}
              value={formatMan(mortgageMan)}
              testId="row-mortgage"
            />
          )}
          {usesLoans && m.include.credit && (
            <Line
              dot="bg-chart-credit"
              label={`신용대출${m.creditProduct ? ` · ${m.creditProduct.bank}` : ''}`}
              sub={
                creditMan === 0
                  ? ch
                    ? `${m.include.mortgage ? '주담대 후 ' : ''}남은 DSR 여유 연 ${formatMan(ch.headroomMan)} → 받을 수 있는 금액 없음`
                    : '받을 수 있는 금액 없음'
                  : m.include.mortgage
                    ? '주담대 배정 후 남은 DSR 여유로 계산'
                    : 'DSR 여유로 계산'
              }
              value={formatMan(creditMan)}
              testId="row-credit"
            />
          )}
          {price !== null && price > 0 && (
            <Line
              dot="bg-warn-dot"
              tone="warn"
              label="부족한 금액"
              sub={`${formatMan(price)} − ${formatMan(t)}`}
              value={formatMan(shortfall)}
              testId="row-shortfall"
            />
          )}
        </ul>
        {t2 && planOk && (
          <InfoNote className="mt-4" testId="tier2-note">
            주택담보대출을 2금융권(DSR{' '}
            {cap2 && cap2.unit === 'ratio' && cap2.value ? pct(cap2.value.ratio) : '원문 확인 필요'}
            )에서 받으면{' '}
            {t2.mortgageMan > mortgageMan
              ? `주담대가 ${formatMan(t2.mortgageMan)}까지 늘어 합계 ${formatMan(t2.totalMan)}이에요`
              : `합계는 ${formatMan(t2.totalMan)}으로 같아요`}{' '}
            (신용대출이 1금융권일 때).
            <RuleMark rules={cap2 ? [toChipRule(cap2)] : []} testId="tier2-note-mark" />
          </InfoNote>
        )}
        <WarningsList warnings={warnings} testId="plan-warnings" />
      </>
    );
  }

  const left = (
    <Card
      icon={<IconHome />}
      title={price !== null && price > 0 ? `시세 ${formatMan(price)} 기준` : '자기자본 기준'}
      subtitle={
        price !== null && price > 0
          ? 'S06에서 입력한 집'
          : usesLoans
            ? '시세를 넣지 않았어요'
            : '대출 없이 자기자본만'
      }
      testId="result-card"
    >
      {leftBody}
    </Card>
  );

  // ── 우측: 최대 시세 ──
  let maxBody: JSX.Element;
  let maxSubtitle = '대출 한도를 모두 더한 금액으로 살 수 있는 가장 비싼 집';
  if (!usesLoans) {
    maxSubtitle = '대출 없이 자기자본만';
    maxBody = (
      <>
        <p className="text-3xl font-bold text-primary-ink" data-testid="max-selected">
          {formatMan(m.equityMan)}
        </p>
        <p className="mt-1 text-sm text-ink-muted">
          대출 없이 자기자본 {formatMan(m.equityMan)}이 곧 최대 시세예요(부대비용 제외).
        </p>
      </>
    );
  } else if (!m.maxPrice) {
    maxBody = (
      <p className="text-sm text-ink-muted">{m.planMissing.join(', ')}을(를) 넣으면 계산해요.</p>
    );
  } else if (isPending(m.maxPrice)) {
    maxBody = <PendingNote labels={pendingLabels(m.maxPrice, rules)} testId="max-pending" />;
  } else {
    const sel: MaxPriceValue = m.maxPrice.value.withSelectedLoans.value;
    const mo = m.maxPrice.value.mortgageOnly?.value ?? null;
    if (sel.binding) maxSubtitle = `${BINDING_LABEL[sel.binding]} 한도가 먼저 걸리는 금액`;
    maxBody = (
      <>
        <p className="text-3xl font-bold text-primary-ink" data-testid="max-selected">
          {formatMan(sel.priceMan)}
        </p>
        {mo && m.include.credit && (
          <p className="mt-1 text-sm text-ink-sub" data-testid="max-mortgage-only">
            주담대만 이용하면 {formatMan(mo.priceMan)}
          </p>
        )}
        <p className="mt-1 text-xs text-ink-muted">
          {m.maxPrice.value.withSelectedLoans.trace.formula}
        </p>
        <p className="mt-1 text-xs text-ink-muted" data-testid="max-equity-note">
          <TermText text={ASSETS_TOTAL_AS_EQUITY_NOTE} /> ({ASSETS_TOTAL_LABEL} {formatMan(m.equityMan)})
        </p>
        <div className="mt-4">
          <KVBox>
            {m.include.mortgage && (
              <KV
                label={`주택담보대출 (${formatMan(sel.priceMan)} 기준)`}
                value={formatMan(sel.mortgageMan)}
              />
            )}
            {m.include.mortgage && (
              <KV
                label="연 원리금 (스트레스 금리 포함)"
                value={formatMan(sel.mortgageAnnualStressMan)}
              />
            )}
            {m.include.credit && <KV label="신용대출" value={formatMan(sel.creditMan)} />}
            <KV
              label="DSR 여유 안에 들어오나요?"
              value={sel.withinDsr ? `예 · ${formatMan(sel.headroomMan)} 이내` : '아니요'}
            />
          </KVBox>
        </div>
        {shortfall > 0 && price !== null && (
          <InfoNote className="mt-3">
            다음 단계는 {formatMan(sel.priceMan)}을 기준으로 계산해요. {formatMan(price)}으로 보려면
            부족한 금액을 어떻게 마련할지 직접 입력해요.
          </InfoNote>
        )}
      </>
    );
  }
  const maxCard = (
    <Card
      icon={<IconTrendUp />}
      title="지금 조건으로 살 수 있는 최대 시세"
      subtitle={maxSubtitle}
      testId="max-card"
    >
      {maxBody}
      <DepositAux m={m} rules={rules} asOf={view.asOf} sections={view.sections} />
    </Card>
  );

  // ── 대출 한도 결정 ──
  let limitCard: JSX.Element | null = null;
  const mortgageCalc = planOk?.value.mortgage ?? null;
  if (usesLoans && m.include.mortgage && mortgageCalc) {
    const v = mortgageCalc.value;
    const h = planOk!.value.headroom.value;
    const rows: LimitRow[] = [
      {
        key: 'ltv',
        label: `LTV 한도 (${formatMan(price ?? 0)} × ${pct(v.ltvRatio)})`,
        value: formatMan(v.candidates.ltv),
        applied: v.binding === 'ltv',
      },
      ...(v.candidates.priceBand !== null
        ? [
            {
              key: 'price_band',
              label: '가격 구간 한도',
              value: formatMan(v.candidates.priceBand),
              applied: v.binding === 'price_band',
            },
          ]
        : []),
      {
        key: 'dsr',
        label: `DSR 한도 (연 여유 ${formatMan(h.headroomMan)})`,
        value: formatMan(v.candidates.dsr),
        applied: v.binding === 'dsr',
      },
    ];
    limitCard = (
      <Card
        icon={<IconLayers />}
        title="대출 한도는 이렇게 정해졌어요"
        subtitle="세 가지 한도 중 가장 작은 금액(100만 원 단위 내림)"
        chips={
          <RuleChips
            rules={mortgageCalc.trace.rules}
          />
        }
        testId="limit-card"
      >
        {v.blocked ? (
          <p className="text-sm text-warn-text">이 조건에서는 구입 목적 주택담보대출이 제한돼요.</p>
        ) : (
          <LimitTable rows={rows} caption="주택담보대출 한도 후보" testId="limit-table" />
        )}
        <p className="mt-2 text-xs text-ink-muted">{mortgageCalc.trace.formula}</p>
        {!v.blocked && <NumMark kind="loan-limit" k="mortgage" lo={mortgageCalc.value.limitMan} />}
      </Card>
    );
  }

  // ── 계산에 쓴 가정 ──
  const stressKey =
    (view.sections.mortgage.region ?? 'regulated') === 'non_capital'
      ? 'dsr.stress.non_capital'
      : 'dsr.stress.capital_variable';
  const stressRule = getRule(rules, stressKey, view.asOf);
  const existing = !isPending(m.existing) ? m.existing : null;
  const latest = m.baseRate.latest;
  const assumptionCard = (
    <Card
      icon={<IconSliders />}
      title="계산에 쓴 가정"
      subtitle="직접 바꿀 수 있어요"
      right={<HeaderChip>가정 {usesLoans ? 4 : 1}개</HeaderChip>}
      testId="assumption-card"
    >
      <dl className="divide-y divide-border">
        {usesLoans && m.include.mortgage && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
            <dt className="w-24 shrink-0 text-sm text-ink-sub">주택담보대출</dt>
            <dd className="flex flex-1 flex-wrap items-center gap-2 text-sm text-ink">
              <label htmlFor="term-select" className="sr-only">
                만기
              </label>
              <select
                id="term-select"
                value={m.termMonths}
                onChange={(e) => set('assumptions', { mortgageTermMonths: Number(e.target.value) })}
                className={`h-9 rounded-control border border-border bg-white px-2 ${focusRing}`}
              >
                {[...new Set([...TERM_CHOICES, m.termMonths])]
                  .sort((a, b) => a - b)
                  .map((t) => (
                    <option key={t} value={t}>
                      {term(t)}
                    </option>
                  ))}
              </select>
              <span>
                · <TermText text="원리금균등" /> · 금리
              </span>
              <RateEditor m={m} />
            </dd>
          </div>
        )}
        {usesLoans && m.include.mortgage && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
            <dt className="w-24 shrink-0 text-sm text-ink-sub">스트레스 금리</dt>
            <dd className="text-sm text-ink" data-testid="stress-assumption">
              <TermText
                text={
                  stressRule && stressRule.unit === 'pp' && stressRule.value
                    ? `+${stressRule.value.pp.toFixed(1)}%p (${stressRule.label})`
                    : `확인 전 (${stressRule?.label ?? stressKey})`
                }
              />
              <span className="ml-2 text-xs text-ink-muted">규칙 값 · 편집 불가</span>
            </dd>
          </div>
        )}
        {usesLoans && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
            <dt className="w-24 shrink-0 text-sm text-ink-sub">기존 대출</dt>
            <dd className="flex flex-1 items-center justify-between gap-2 text-sm text-ink">
              <span>
                {existing?.value.source === 'override'
                  ? `직접 입력한 월 상환액 ${formatMan(view.sections.loanCommon.monthlyPaymentMan ?? 0)}`
                  : existing && existing.trace.assumptions.length
                    ? existing.trace.assumptions.map((a) => `${a.label} ${a.value}`).join(' · ')
                    : '기존 대출 없음'}
              </span>
              <button
                type="button"
                aria-label="기존 대출 월 상환액 직접 입력하러 가기"
                onClick={() => {
                  set('loanCommon', { monthlyOverrideOn: true });
                  navigate('/analyze/funding/common#monthly');
                }}
                className={`rounded-control p-1.5 text-ink-muted hover:bg-surface ${focusRing}`}
              >
                <IconEdit width={16} height={16} />
              </button>
            </dd>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
          <dt className="w-24 shrink-0 text-sm text-ink-sub">부대비용</dt>
          <dd className="text-sm text-ink">
            포함하지 않음
            <span className="ml-2 rounded bg-surface px-1.5 py-0.5 text-xs text-ink-muted ring-1 ring-border">
              P7 이후
            </span>
          </dd>
        </div>
      </dl>
      {latest && (
        <InfoNote className="mt-3" testId="latest-rate-note">
          참고: {formatMonthKo(latest.month)} 신규 주택담보대출 평균 금리 {latest.value}% (한국은행
          가중평균금리)
        </InfoNote>
      )}
    </Card>
  );

  return (
    <ScreenLayout
      id="S09"
      title={title}
      left={
        <>
          {view.sections.mortgage.selectedComplex?.assetType === 'officetel' && (
            <p
              className="rounded-control bg-warn-bg px-4 py-3 text-sm text-warn-text"
              data-testid="s09-officetel-warn"
            >
              {OFFICETEL_S09_WARN}
            </p>
          )}
          {left}
          {limitCard}
          {assumptionCard}
        </>
      }
      right={<>{maxCard}</>}
    >
      {/* P15 B-3 자금 구성 도우미: 최대 매입가 카드 아래(좁은 화면) · 두 열 아래 전체 폭(넓은 화면) */}
      <FundingMixSection mix={mix} rules={rules} />
    </ScreenLayout>
  );
}
