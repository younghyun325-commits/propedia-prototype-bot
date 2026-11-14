import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useRules } from '../../data/loadRules';
import { useRates } from '../../data/loadRates';
import { useCreditProducts } from '../../data/loadProducts';
import { formatMonthKo, latestRate, listProducts } from '../../engine/products';
import { formatManWon } from '../../data/format';
import type { Rule } from '../../data/types';
import SourceChip from '../../components/SourceChip';
import { EXAMPLE_AS_OF, EXAMPLE_INPUT } from '../../engine/example';
import { fundingPlan, type FundingPlanInput, type FundingPlanValue } from '../../engine/loan';
import { maxAffordablePrice, type MaxPriceValue } from '../../engine/maxPrice';
import { buildPath, skippedScreens, type FlowState, type LoanType } from '../../engine/flow';
import {
  isPending,
  type Binding,
  type Homes,
  type RateType,
  type Calc,
  type Region,
  type Tier,
  type Trace,
} from '../../engine/types';

/** 개발용: 대출 엔진 숫자 확인 화면. 사이드바에 넣지 않는다. 입력은 이 화면 안에만 있다. */

const BINDING_LABEL: Record<Binding, string> = {
  ltv: 'LTV',
  price_band: '가격 구간',
  dsr: 'DSR',
};

function amount(n: number): string {
  const v = Math.round(n);
  return v === 0 ? '0원' : `${formatManWon(v)} (${v.toLocaleString('ko-KR')})`;
}

// ── 입력 ─────────────────────────────────────────────────────

const inputCls =
  'w-full rounded-control border border-border bg-white px-2.5 py-1.5 text-sm text-ink focus:border-primary focus:outline-none';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-ink-sub">{label}</span>
      {children}
    </label>
  );
}

function NumInput({
  label,
  value,
  onChange,
  step = 1,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  step?: number;
}) {
  return (
    <Field label={label}>
      <input
        type="number"
        className={inputCls}
        value={Number.isFinite(value) ? value : ''}
        step={step}
        aria-label={label}
        onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))}
      />
    </Field>
  );
}

function Select<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
}) {
  return (
    <Field label={label}>
      <select
        className={inputCls}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(e.target.value as T)}
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </Field>
  );
}

// ── 결과 ─────────────────────────────────────────────────────

function RuleChips({ trace }: { trace: Trace }) {
  if (trace.rules.length === 0) return null;
  return (
    <div className="mt-1.5 flex flex-wrap gap-1.5">
      {trace.rules.map((r) => (
        <span
          key={`${r.rule_key}@${r.version}`}
          className="inline-flex items-center gap-1 rounded border border-border bg-white px-1.5 py-0.5 text-[11px] text-ink-sub"
          title={`${r.source_title} · 확인 ${r.checked_on}`}
        >
          <code>
            {r.rule_key} v{r.version}
          </code>
          {r.verified ? (
            <span className="rounded bg-emerald-50 px-1 text-emerald-700">확인</span>
          ) : (
            <span className="rounded bg-yellow-100 px-1 font-medium text-yellow-800">확인 전</span>
          )}
        </span>
      ))}
    </div>
  );
}

function Row({
  label,
  value,
  trace,
  testId,
}: {
  label: string;
  value: ReactNode;
  trace?: Trace;
  /** 규칙 칩은 trace에서 그린다(호출 쪽 일관성을 위해 받기만 한다) */
  rules?: readonly Rule[];
  testId?: string;
}) {
  return (
    <div className="border-b border-border py-3 last:border-0">
      <div className="flex items-baseline gap-3">
        <span className="w-40 shrink-0 text-sm text-ink-sub">{label}</span>
        <span className="text-[15px] font-semibold text-ink" data-testid={testId}>
          {value}
        </span>
      </div>
      {trace && (
        <div className="ml-[172px]">
          <p className="text-xs text-ink-muted">{trace.formula}</p>
          <RuleChips trace={trace} />
        </div>
      )}
    </div>
  );
}

function PendingBox({ r }: { r: { rule_key: string; message: string } }) {
  return (
    <div
      role="status"
      className="rounded-card border border-amber-200 bg-warn-bg px-4 py-3 text-sm text-warn-text"
    >
      아직 확인되지 않은 규칙이 있어 계산하지 않았어요. {r.message}{' '}
      <code className="text-xs">({r.rule_key})</code>
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-card border border-border bg-white px-5 py-4">
      <h2 className="mb-1 text-sm font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}

function PlanResult({ plan, rules }: { plan: FundingPlanValue; rules: readonly Rule[] }) {
  const ex = plan.existing;
  const m = plan.mortgage;
  return (
    <>
      <Card title="기존 대출과 DSR 여유">
        <Row
          label="기존 연 원리금"
          value={
            ex.value.parts
              ? `${amount(ex.value.totalMan)} · 신용 ${ex.value.parts.credit.man} · 기타 ${ex.value.parts.other.man} · 주담대 ${ex.value.parts.mortgage.man}`
              : amount(ex.value.totalMan)
          }
          trace={ex.trace}
          rules={rules}
          testId="existing"
        />
        <Row
          label="DSR 여유"
          value={amount(plan.headroom.value.headroomMan)}
          trace={plan.headroom.trace}
          rules={rules}
          testId="headroom"
        />
      </Card>

      <Card title="대출 한도">
        {m ? (
          <>
            <Row
              label="주담대 한도"
              value={
                <>
                  {amount(m.value.limitMan)}{' '}
                  <span className="ml-1 rounded bg-primary-softer px-1.5 py-0.5 text-xs font-medium text-primary-ink">
                    binding {BINDING_LABEL[m.value.binding]}
                  </span>
                </>
              }
              trace={m.trace}
              rules={rules}
              testId="mortgage"
            />
            <div className="ml-[172px] grid grid-cols-3 gap-2 pb-3 text-xs text-ink-sub">
              <span data-testid="cand-ltv">
                LTV {Math.round(m.value.candidates.ltv * 100) / 100}
              </span>
              <span data-testid="cand-band">
                가격 구간 {m.value.candidates.priceBand ?? '해당 없음'}
              </span>
              <span data-testid="cand-dsr">DSR {m.value.candidates.dsr.toFixed(2)}</span>
            </div>
            <Row
              label="주담대 월 상환액"
              value={`월 ${m.value.monthlyPaymentMan.toLocaleString('ko-KR')}만`}
              rules={rules}
              testId="monthly"
            />
          </>
        ) : (
          <Row label="주담대 한도" value="보지 않음" rules={rules} />
        )}
        {plan.credit ? (
          <>
            <Row
              label="신용 계산용 남은 여유"
              value={amount(plan.creditHeadroom?.value.headroomMan ?? 0)}
              trace={plan.creditHeadroom?.trace}
              rules={rules}
            />
            <Row
              label="신용대출 한도"
              value={amount(plan.credit.value.limitMan)}
              trace={plan.credit.trace}
              rules={rules}
              testId="credit"
            />
          </>
        ) : (
          <Row label="신용대출 한도" value="보지 않음" rules={rules} />
        )}
      </Card>
    </>
  );
}

function MaxPriceRow({
  label,
  r,
  rules,
  testId,
}: {
  label: string;
  r: Calc<MaxPriceValue>;
  rules: readonly Rule[];
  testId: string;
}) {
  const v = r.value;
  return (
    <Row
      label={label}
      value={
        <>
          {amount(v.priceMan)}
          <span className="ml-2 text-xs font-normal text-ink-sub">
            {v.binding ? `binding ${BINDING_LABEL[v.binding]} · ` : ''}주담대 {v.mortgageMan} · 연
            원리금(스트레스) {v.mortgageAnnualStressMan} / DSR 여유 {v.headroomMan}{' '}
            {v.withinDsr ? '이내' : '초과'} · 신용 {v.creditMan}
          </span>
        </>
      }
      trace={r.trace}
      rules={rules}
      testId={testId}
    />
  );
}

function TraceLists({ trace }: { trace: Trace }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <Card title="가정">
        {trace.assumptions.length === 0 ? (
          <p className="text-sm text-ink-muted">쓴 가정이 없어요.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {trace.assumptions.map((a) => (
              <li key={a.key}>
                {a.label}: <strong>{a.value}</strong>{' '}
                <code className="text-xs text-ink-muted">{a.key}</code>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="경고">
        {trace.warnings.length === 0 ? (
          <p className="text-sm text-ink-muted">경고가 없어요.</p>
        ) : (
          <ul className="space-y-1.5 text-sm" data-testid="warnings">
            {trace.warnings.map((w) => (
              <li key={w.code} className="rounded bg-warn-bg px-2 py-1 text-warn-text">
                <code className="text-xs">{w.code}</code> {w.message}
                {w.source && <span className="text-xs"> ({w.source})</span>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function UsedRules({ trace, rules }: { trace: Trace; rules: readonly Rule[] }) {
  return (
    <Card title="쓴 규칙과 출처">
      <ul className="space-y-1.5">
        {trace.rules.map((r) => {
          const full = rules.find((x) => x.rule_key === r.rule_key && x.version === r.version);
          return (
            <li
              key={`${r.rule_key}@${r.version}`}
              className="flex flex-wrap items-center gap-2 text-sm"
            >
              <span>{r.label}</span>
              {!r.verified && (
                <span className="rounded bg-yellow-100 px-1.5 py-0.5 text-[11px] font-medium text-yellow-800">
                  확인 전
                </span>
              )}
              <SourceChip
                title={full?.source_title ?? null}
                url={full?.source_url ?? null}
                checkedOn={r.checked_on}
              />
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

// ── flow 확인 ─────────────────────────────────────────────────

function FlowCheck() {
  const [choice, setChoice] = useState<'use' | 'none' | 'undecided'>('use');
  const [types, setTypes] = useState<LoanType[]>(['mortgage', 'credit']);
  const state: FlowState =
    choice === 'undecided' ? { loanTypes: types } : { loanChoice: choice, loanTypes: types };
  const { screens: path, pendingAfter } = buildPath(state);
  const skipped = skippedScreens(state);
  const toggle = (t: LoanType) =>
    setTypes((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));

  return (
    <Card title="화면 흐름(flow) 확인">
      <div className="flex flex-wrap items-center gap-4 py-2 text-sm">
        {(['undecided', 'none', 'use'] as const).map((c) => (
          <label key={c} className="flex items-center gap-1.5">
            <input
              type="radio"
              name="loanChoice"
              checked={choice === c}
              onChange={() => setChoice(c)}
            />
            {c === 'undecided' ? '선택 전' : c === 'none' ? '대출 없음' : '대출 함께 보기'}
          </label>
        ))}
        <span className="text-border">|</span>
        {(
          [
            ['mortgage', '주담대'],
            ['credit', '신용대출'],
            ['unknown', '아직 모르겠어요'],
          ] as const
        ).map(([t, l]) => (
          <label key={t} className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={types.includes(t)}
              disabled={choice !== 'use'}
              onChange={() => toggle(t)}
            />
            {l}
          </label>
        ))}
      </div>
      <p className="text-[15px] font-semibold tracking-wide text-ink" data-testid="flow-path">
        {path.join(' → ')}
        {pendingAfter && ' → (선택 전)'}
      </p>
      <p className="mt-1 text-xs text-ink-muted">건너뜀: {skipped.join(', ') || '없음'}</p>
    </Card>
  );
}

// ── 화면 ─────────────────────────────────────────────────────

export default function CalcPage() {
  const rulesState = useRules();
  const [asOf, setAsOf] = useState(EXAMPLE_AS_OF);
  const [inp, setInp] = useState<FundingPlanInput>(EXAMPLE_INPUT);
  const [overrideText, setOverrideText] = useState('');
  /** 사용자가 기본 금리를 바꾸면 그 값(연 비율). null이면 한국은행 최신 평균(없으면 예시 값) */
  const [rateOverride, setRateOverride] = useState<number | null>(null);
  /** 신용대출 상품 선택(product_id). ''이면 직접 입력 */
  const [creditProductId, setCreditProductId] = useState('');
  const ratesState = useRates();
  const productsState = useCreditProducts();
  const mortgageLatest = useMemo(
    () => (ratesState.status === 'ready' ? latestRate(ratesState.data, 'loan.mortgage') : null),
    [ratesState],
  );
  const baseRate =
    rateOverride ?? (mortgageLatest ? mortgageLatest.value / 100 : EXAMPLE_INPUT.mortgage.baseRate);
  const rateChip =
    rateOverride !== null
      ? { text: '직접 입력', tone: 'manual' as const }
      : mortgageLatest
        ? {
            text: `한국은행 · ${formatMonthKo(mortgageLatest.month)} 신규취급 평균`,
            tone: 'source' as const,
          }
        : { text: '예시 값 · 금리 수집 전', tone: 'warn' as const };
  const creditProducts = useMemo(
    () =>
      productsState.status === 'ready'
        ? listProducts(productsState.data.products, { kind: 'credit', tier: inp.creditTier })
        : [],
    [productsState, inp.creditTier],
  );
  const selectedCredit = creditProducts.find((p) => p.product_id === creditProductId) ?? null;

  const set = (patch: Partial<FundingPlanInput>) => setInp((c) => ({ ...c, ...patch }));
  const setEx = (patch: Partial<FundingPlanInput['existing']>) =>
    setInp((c) => ({ ...c, existing: { ...c.existing, ...patch } }));
  const setM = (patch: Partial<FundingPlanInput['mortgage']>) =>
    setInp((c) => ({ ...c, mortgage: { ...c.mortgage, ...patch } }));

  const rules = useMemo(
    () => (rulesState.status === 'ready' ? rulesState.data.rules : null),
    [rulesState],
  );

  const results = useMemo(() => {
    if (!rules || !/^\d{4}-\d{2}-\d{2}$/.test(asOf)) return null;
    const input: FundingPlanInput = {
      ...inp,
      mortgage: { ...inp.mortgage, baseRate },
      credit: {
        productMaxMan: selectedCredit?.max_amount_man ?? inp.credit.productMaxMan,
      },
      existing: {
        ...inp.existing,
        monthlyPaymentOverrideMan: overrideText.trim() === '' ? null : Number(overrideText),
      },
    };
    const { priceMan: _p, ...mNoPrice } = input.mortgage;
    void _p;
    const base = { ...input, mortgage: mNoPrice };
    return {
      plan: fundingPlan(input, rules, asOf),
      tier2: fundingPlan({ ...input, tier: 2 }, rules, asOf),
      max: maxAffordablePrice(base, rules, asOf),
      atExampleRate: fundingPlan(
        { ...input, mortgage: { ...input.mortgage, baseRate: EXAMPLE_INPUT.mortgage.baseRate } },
        rules,
        asOf,
      ),
    };
  }, [rules, asOf, inp, overrideText, baseRate, selectedCredit]);

  return (
    <div className="min-h-screen bg-surface px-10 py-8 font-sans text-ink">
      <div className="mx-auto max-w-[1400px]">
        <div className="flex items-baseline gap-3">
          <h1 className="text-2xl font-bold">대출 엔진 계산 확인</h1>
          <span className="rounded bg-ink px-1.5 py-0.5 text-xs text-white">dev</span>
          <Link to="/dev/rules" className="ml-auto text-sm text-primary-ink underline">
            룰 테이블
          </Link>
          <Link to="/analyze/conditions" className="text-sm text-primary-ink underline">
            분석 화면으로
          </Link>
        </div>
        <p className="mt-1 text-sm text-ink-sub">
          기본값은 목업 예시 값이에요. 금액 단위는 만 원. 입력은 이 화면 안에만 있고 저장하지
          않아요.
        </p>

        <div className="mt-6 grid grid-cols-[320px_1fr] gap-6">
          {/* 좌측 입력 */}
          <aside className="space-y-4 rounded-card border border-border bg-white px-5 py-4">
            <Field label="기준일">
              <input
                type="date"
                className={inputCls}
                value={asOf}
                aria-label="기준일"
                onChange={(e) => setAsOf(e.target.value)}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <NumInput
                label="자기자본"
                value={inp.equityMan}
                onChange={(v) => set({ equityMan: v })}
              />
              <NumInput
                label="연소득"
                value={inp.incomeMan}
                onChange={(v) => set({ incomeMan: v })}
              />
              <Select<string>
                label="주담대 금융권"
                value={String(inp.tier)}
                options={[
                  ['1', '1금융권'],
                  ['2', '2금융권'],
                ]}
                onChange={(v) => set({ tier: Number(v) as Tier })}
              />
              <Select<string>
                label="신용대출 금융권"
                value={String(inp.creditTier)}
                options={[
                  ['1', '1금융권'],
                  ['2', '2금융권'],
                ]}
                onChange={(v) => set({ creditTier: Number(v) as Tier })}
              />
            </div>

            <p className="pt-1 text-xs font-semibold text-ink">기존 대출</p>
            <div className="grid grid-cols-3 gap-3">
              <NumInput
                label="주담대 잔액"
                value={inp.existing.mortgageBalanceMan}
                onChange={(v) => setEx({ mortgageBalanceMan: v })}
              />
              <NumInput
                label="신용 한도"
                value={inp.existing.creditLimitTotalMan}
                onChange={(v) => setEx({ creditLimitTotalMan: v })}
              />
              <NumInput
                label="기타 잔액"
                value={inp.existing.otherBalanceMan}
                onChange={(v) => setEx({ otherBalanceMan: v })}
              />
            </div>
            <Field label="월 상환액 직접 입력(비우면 가정 사용)">
              <input
                type="number"
                className={inputCls}
                value={overrideText}
                placeholder="비움"
                aria-label="월 상환액 직접 입력"
                onChange={(e) => setOverrideText(e.target.value)}
              />
            </Field>

            <p className="pt-1 text-xs font-semibold text-ink">살 집과 주담대</p>
            <div className="grid grid-cols-2 gap-3">
              <NumInput
                label="시세"
                value={inp.mortgage.priceMan}
                onChange={(v) => setM({ priceMan: v })}
              />
              <Select<Region>
                label="지역"
                value={inp.mortgage.region}
                options={[
                  ['regulated', '규제지역'],
                  ['capital_nonregulated', '수도권 비규제'],
                  ['non_capital', '비수도권'],
                ]}
                onChange={(v) => setM({ region: v })}
              />
              <Select<Homes>
                label="주택 수"
                value={inp.mortgage.homes}
                options={[
                  ['none_or_disposal', '무주택·처분조건부'],
                  ['first_buyer', '생애최초'],
                  ['keep_one_or_more', '1주택 이상 유지'],
                ]}
                onChange={(v) => setM({ homes: v })}
              />
              <Select<RateType>
                label="금리 유형"
                value={inp.mortgage.rateType}
                options={[
                  ['variable', '변동금리'],
                  ['mixed', '혼합형'],
                  ['periodic', '주기형'],
                  ['fixed', '고정형'],
                ]}
                onChange={(v) => setM({ rateType: v })}
              />
              <NumInput
                label="만기(년)"
                value={inp.mortgage.termMonths / 12}
                onChange={(v) => setM({ termMonths: Math.max(1, Math.round(v * 12)) })}
              />
              <NumInput
                label="기본 금리(%)"
                value={Math.round(baseRate * 10000) / 100}
                step={0.01}
                onChange={(v) => setRateOverride(v / 100)}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                data-testid="rate-chip"
                className={`rounded border px-2 py-0.5 text-xs ${
                  rateChip.tone === 'source'
                    ? 'border-border bg-surface text-ink-sub'
                    : rateChip.tone === 'manual'
                      ? 'border-primary-border bg-primary-softer text-primary-ink'
                      : 'border-amber-200 bg-warn-bg text-warn-text'
                }`}
                title={
                  mortgageLatest
                    ? `${mortgageLatest.source.title} (${mortgageLatest.source.url})`
                    : undefined
                }
              >
                {rateChip.text}
              </span>
              {rateOverride !== null && mortgageLatest && (
                <button
                  type="button"
                  className="text-xs text-primary-ink underline"
                  onClick={() => setRateOverride(null)}
                >
                  한국은행 평균으로
                </button>
              )}
            </div>

            <p className="pt-1 text-xs font-semibold text-ink">신용대출</p>
            <Select<string>
              label={`신용대출 상품(${inp.creditTier}금융권 · 금리 낮은 순)`}
              value={selectedCredit ? selectedCredit.product_id : ''}
              options={[
                ['', productsState.status === 'ready' ? '직접 입력' : '직접 입력 · 상품 수집 전'],
                ...creditProducts.map((p): [string, string] => [
                  p.product_id,
                  `${p.bank} · ${p.name} · 최대 ${p.max_amount_man === null ? '상품 설명 참고' : formatManWon(p.max_amount_man)}`,
                ]),
              ]}
              onChange={setCreditProductId}
            />
            {selectedCredit && selectedCredit.max_amount_man !== null ? (
              <p className="text-xs text-ink-sub" data-testid="credit-max-source">
                상품 최대 한도 {formatManWon(selectedCredit.max_amount_man)} · 금융감독원
                금융상품통합비교공시
              </p>
            ) : (
              <NumInput
                label={
                  selectedCredit
                    ? '상품 최대 한도(공시에 숫자 없음 · 상품 설명 참고, 직접 입력)'
                    : '상품 최대 한도(직접 입력)'
                }
                value={inp.credit.productMaxMan ?? 0}
                onChange={(v) => set({ credit: { productMaxMan: v } })}
              />
            )}
            <div className="flex gap-4 text-sm">
              {(['mortgage', 'credit'] as const).map((k) => (
                <label key={k} className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={inp.include[k]}
                    onChange={(e) => set({ include: { ...inp.include, [k]: e.target.checked } })}
                  />
                  {k === 'mortgage' ? '주담대 포함' : '신용대출 포함'}
                </label>
              ))}
            </div>
            <button
              type="button"
              className="w-full rounded-control border border-border py-1.5 text-sm text-ink-sub hover:bg-surface"
              onClick={() => {
                setInp(EXAMPLE_INPUT);
                setRateOverride(null);
                setCreditProductId('');
                setOverrideText('');
                setAsOf(EXAMPLE_AS_OF);
              }}
            >
              목업 예시 값으로 되돌리기
            </button>
          </aside>

          {/* 우측 결과 */}
          <div className="min-w-0 space-y-4">
            {rulesState.status === 'loading' && (
              <p className="text-sm text-ink-muted">불러오는 중…</p>
            )}
            {rulesState.status === 'error' && (
              <p role="alert" className="text-sm text-warn-text">
                rules.json을 불러오지 못했어요: {rulesState.error}
              </p>
            )}
            {rules && !results && <p className="text-sm text-ink-muted">기준일을 넣어 주세요.</p>}
            {rules && results && (
              <>
                {isPending(results.plan) ? (
                  <PendingBox r={results.plan} />
                ) : (
                  <>
                    <Card title="조달 가능 금액">
                      <Row
                        label="조달 가능 합계"
                        value={amount(results.plan.value.totalMan)}
                        trace={results.plan.trace}
                        rules={rules}
                        testId="total"
                      />
                      <Row
                        label="시세 대비 부족액"
                        value={amount(results.plan.value.shortfallMan)}
                        rules={rules}
                        testId="shortfall"
                      />
                      {!isPending(results.tier2) && (
                        <Row
                          label={`참고: 주담대 2금융권 + 신용 ${inp.creditTier}금융권`}
                          value={`주담대 ${results.tier2.value.mortgageMan.toLocaleString('ko-KR')}${
                            results.tier2.value.mortgage
                              ? ` (binding ${BINDING_LABEL[results.tier2.value.mortgage.value.binding]})`
                              : ''
                          } · 합계 ${results.tier2.value.totalMan.toLocaleString('ko-KR')}`}
                          rules={rules}
                          testId="tier2"
                        />
                      )}
                      {!isPending(results.atExampleRate) && (
                        <Row
                          label={`참고: 예시 금리 ${Math.round(EXAMPLE_INPUT.mortgage.baseRate * 10000) / 100}% 가정`}
                          value={`주담대 ${results.atExampleRate.value.mortgageMan.toLocaleString('ko-KR')} → 지금 금리 ${(Math.round(baseRate * 10000) / 100).toString()}%에서 ${results.plan.value.mortgageMan.toLocaleString('ko-KR')}`}
                          rules={rules}
                          testId="mortgage-at-example"
                        />
                      )}
                    </Card>
                    <PlanResult plan={results.plan.value} rules={rules} />
                  </>
                )}

                <Card title="최대 시세">
                  {isPending(results.max) ? (
                    <PendingBox r={results.max} />
                  ) : (
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="pt-2 text-xs font-medium text-primary-ink">
                          주 표시 · 선택한 대출 모두(
                          {[inp.include.mortgage && '주담대', inp.include.credit && '신용대출']
                            .filter(Boolean)
                            .join(' + ') || '대출 없음'}
                          )
                        </p>
                        <MaxPriceRow
                          label="선택한 대출 기준"
                          r={results.max.value.withSelectedLoans}
                          rules={rules}
                          testId="max-selected"
                        />
                      </div>
                      <div>
                        <p className="pt-2 text-xs font-medium text-ink-muted">비교용</p>
                        {results.max.value.mortgageOnly ? (
                          <MaxPriceRow
                            label="주담대만"
                            r={results.max.value.mortgageOnly}
                            rules={rules}
                            testId="max-mortgage-only"
                          />
                        ) : (
                          <Row label="주담대만" value="주담대를 고르지 않음" rules={rules} />
                        )}
                      </div>
                    </div>
                  )}
                </Card>

                {!isPending(results.plan) && (
                  <>
                    <TraceLists trace={results.plan.trace} />
                    <UsedRules trace={results.plan.trace} rules={rules} />
                  </>
                )}
              </>
            )}
          </div>
        </div>

        <div className="mt-6">
          <FlowCheck />
        </div>
      </div>
    </div>
  );
}
