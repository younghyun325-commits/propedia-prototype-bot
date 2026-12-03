import { useState } from 'react';
import NumMark from '../../components/NumMark';
import RuleMark from '../../components/RuleMark';
import {
  Card,
  ChipGroup,
  FieldLabel,
  InfoNote,
  MoneyInput,
  OptionCardGroup,
  Segmented,
} from '../../components/form';
import { USE_MODE_LABEL } from '../../lib/depositNotes';
import ChangeConditionsLink from '../../components/ChangeConditionsLink';
import { focusRing } from '../../components/form/styles';
import { IconCalendar, IconHome, IconKey, IconPercent, IconWallet } from '../../components/Icons';
import { gangnamLoaders } from '../../data/loadGangnam';
import { anyBandLabel } from '../../engine/areaBand';
import { formatMan } from '../../lib/money';
import {
  DEFAULT_HOLD_YEARS,
  HOLD_YEAR_CHIPS,
  afterTaxPct,
  type OpportunityModel,
} from '../../lib/opportunityModel';
import { useOpportunity } from '../../lib/useOpportunity';
import {
  DEFAULT_INDEX_YEARS,
  INDEX_CHOICES,
  INDEX_LABEL,
  INDEX_NOTES,
  indexBenchmarkOf,
  indexOptionLine,
  indexSeries,
  indexSourceLine,
  medianBenchmarkOf,
  medianDescription,
  medianLabel,
  rollingRangeLine,
} from '../../lib/benchmark';
import type { IndexSeriesKey, IndexYears, IndicesFile } from '../../data/indices';
import type { Rule } from '../../data/types';
import { pct } from '../../engine/trace';
import {
  useAnalysisStore,
  type BenchmarkChoice,
  type DepositRateSource,
  type OpportunityInput,
  type UseKind,
} from '../../store/analysis';
import ScreenLayout, { LoadingNote } from './ScreenLayout';
import { FundingFirstNote } from './parts';
import { ChosenFundingLine } from './FundingMixSection';
import MoneyTermsNote from '../../components/MoneyTermsNote';
import TermText from '../../components/TermText';

const fmtPct = (x: number) => x.toFixed(2);

function PctInput({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: number | null | undefined;
  onChange: (v: number | null) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? (value === null || value === undefined ? '' : String(value));
  return (
    <span className="inline-flex items-center gap-1.5">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        value={text}
        placeholder="0.00"
        onChange={(e) => {
          const t = e.target.value.replace(/[^\d.]/g, '');
          setDraft(t);
          if (t === '') onChange(null);
          else if (/^\d{1,2}(\.\d{1,2})?$/.test(t) && Number(t) <= 30) onChange(Number(t));
        }}
        onBlur={() => setDraft(null)}
        className={`h-9 w-20 rounded-control border border-border px-2 text-right text-sm ${focusRing}`}
      />
      <span className="text-sm">%</span>
    </span>
  );
}

function DepositTab({
  opp,
  rules,
  asOf,
}: {
  opp: Extract<OpportunityModel, { ready: true }>;
  rules: readonly Rule[];
  asOf: string;
}) {
  const set = useAnalysisStore((s) => s.setSection);
  const o = useAnalysisStore((s) => s.opportunity);
  const after = opp.rate.ratePct !== null ? afterTaxPct(opp.rate.ratePct, rules, asOf) : null;
  return (
    <div data-testid="deposit-tab">
      <OptionCardGroup<DepositRateSource>
        label="비교할 예금 금리"
        columns={1}
        value={opp.rate.key}
        onChange={(v) =>
          set('opportunity', { benchmark: { kind: 'deposit', source: v }, depositSource: v })
        }
        options={opp.rateOptions.map((r) => ({
          value: r.key,
          label: r.label,
          disabled: r.key !== 'manual' && r.ratePct === null,
          badge: r.key === 'manual' ? '직접 입력' : '공식 통계',
          description: (
            <>
              {r.key === 'manual'
                ? '가입하려는 상품 금리를 직접 넣어요'
                : `${r.basis} 연 ${r.ratePct === null ? '—' : fmtPct(r.ratePct)}%`}
              <span className="block text-xs text-ink-muted">{r.source}</span>
            </>
          ),
        }))}
      />
      {opp.rate.key === 'manual' && (
        <div className="mt-3 flex items-center gap-3">
          <span className="text-sm text-ink-sub">연 금리(세전)</span>
          <PctInput
            id="manual-rate"
            label="직접 입력 예금 금리(연 %)"
            value={o.manualRatePct}
            onChange={(v) => set('opportunity', { manualRatePct: v })}
          />
        </div>
      )}
      <p className="mt-3 text-sm text-ink-sub" data-testid="after-tax">
        {opp.rate.ratePct === null
          ? '금리를 고르거나 넣으면 세후 금리를 보여 줘요'
          : after === null
            ? '이자소득세율 규칙이 확인 전이라 세후 금리를 계산하지 않았어요'
            : `세후 연 ${fmtPct(after.afterPct)}% (세전 ${fmtPct(opp.rate.ratePct)}% × (1 − ${after.label} ${pct(after.taxRate)}))`}
        {/* P20 A-2 이자소득세율 규칙이 원문 대조 전이면 같은 줄에 "확인 전" */}
        {after && <RuleMark rules={after.rules.map((k) => ({ rule_key: k, verified: after.verified }))} testId="after-tax-mark" />}
      </p>
    </div>
  );
}

/** P16 주가지수 탭: 지수 × 기간. 고지 문구는 늘 보인다 */
function IndexTab({
  choice,
  indices,
}: {
  choice: Extract<BenchmarkChoice, { kind: 'index' }>;
  indices: IndicesFile | null;
}) {
  const set = useAnalysisStore((s) => s.setSection);
  const pick = (series: IndexSeriesKey, years: IndexYears) =>
    set('opportunity', { benchmark: { kind: 'index', series, years } });
  const cur = indexSeries(indices, choice.series);
  const range = cur ? rollingRangeLine(cur) : null;
  return (
    <div data-testid="index-tab">
      <OptionCardGroup<IndexSeriesKey>
        label="지수"
        columns={1}
        value={choice.series}
        onChange={(v) => pick(v, choice.years)}
        testId="index-series"
        options={INDEX_CHOICES.map((k) => {
          const b = indexBenchmarkOf(indices, k, choice.years);
          const st = indices?.series[k];
          return {
            value: k,
            label: INDEX_LABEL[k],
            disabled: !b,
            badge: st?.status === 'unavailable' || !indices ? INDEX_NOTES.unavailable : '자료 없음',
            description: b
              ? `${choice.years}년 ${indexOptionLine(b)}${k === 'sp500_usd' ? ' · 환율 변동을 뺀 참고값' : ''}`
              : st?.status === 'unavailable'
                ? INDEX_NOTES.unavailable
                : '자료 없음',
          };
        })}
      />
      <div className="mt-4" data-testid="index-years">
        <FieldLabel>기간</FieldLabel>
        <OptionCardGroup<'3' | '5' | '10' | 'median'>
          label="기간"
          columns={1}
          value={
            choice.basis === 'rolling5_median'
              ? 'median'
              : (String(choice.years) as '3' | '5' | '10')
          }
          onChange={(v) =>
            v === 'median'
              ? set('opportunity', {
                  benchmark: {
                    kind: 'index',
                    series: choice.series,
                    years: 5,
                    basis: 'rolling5_median',
                  },
                })
              : pick(choice.series, Number(v) as IndexYears)
          }
          options={[
            ...([3, 5, 10] as const).map((y) => {
              const b = indexBenchmarkOf(indices, choice.series, y);
              return {
                value: String(y) as '3' | '5' | '10',
                label: `${y}년`,
                disabled: !b,
                badge: '자료 없음',
                description: b ? indexOptionLine(b) : '자료 없음',
              };
            }),
            // P17 A-1 KOSPI만: 5년 연평균의 과거 중앙값
            ...(choice.series === 'kospi' && cur && medianBenchmarkOf(indices, 'kospi')
              ? [
                  {
                    value: 'median' as const,
                    label: (medianLabel(cur) ?? '5년 연평균의 과거 중앙값').replace(/^KOSPI /, ''),
                    description: medianDescription(cur),
                  },
                ]
              : []),
          ]}
        />
      </div>
      {range && (
        <p className="mt-3 text-sm text-ink-sub" data-testid="rolling-range">
          {range}
        </p>
      )}
      <ul className="mt-3 space-y-0.5 text-xs text-ink-muted" data-testid="index-notes">
        <li>{INDEX_NOTES.past}</li>
        <li>{INDEX_NOTES.priceIndex}</li>
        <li>{INDEX_NOTES.usd}</li>
        {cur && <li data-testid="index-source">{indexSourceLine(cur)}</li>}
      </ul>
    </div>
  );
}

function BenchmarkCard({
  opp,
  rules,
  asOf,
  indices,
}: {
  opp: Extract<OpportunityModel, { ready: true }>;
  rules: readonly Rule[];
  asOf: string;
  indices: IndicesFile | null;
}) {
  const set = useAnalysisStore((s) => s.setSection);
  const o = useAnalysisStore((s) => s.opportunity);
  const choice = opp.benchmark.choice;
  const [lastIndex, setLastIndex] = useState<Extract<BenchmarkChoice, { kind: 'index' }>>(
    choice.kind === 'index'
      ? choice
      : { kind: 'index', series: 'kospi', years: DEFAULT_INDEX_YEARS },
  );
  return (
    <Card
      icon={<IconPercent />}
      title="비교 기준"
      subtitle="같은 돈을 예금에 두거나 주가지수를 샀을 때와 비교해요"
      testId="rate-card"
    >
      <div className="mb-4">
        <Segmented<'deposit' | 'index'>
          label="비교 기준 종류"
          testId="benchmark-tabs"
          value={choice.kind}
          onChange={(k) => {
            if (k === choice.kind) return;
            if (k === 'index') {
              set('opportunity', { benchmark: lastIndex });
            } else {
              if (choice.kind === 'index') setLastIndex(choice);
              set('opportunity', {
                benchmark: { kind: 'deposit', source: o.depositSource ?? 'ecos' },
              });
            }
          }}
          options={[
            { value: 'deposit', label: '예금' },
            { value: 'index', label: '주가지수' },
          ]}
        />
      </div>
      {choice.kind === 'deposit' ? (
        <DepositTab opp={opp} rules={rules} asOf={asOf} />
      ) : (
        <IndexTab choice={choice} indices={indices} />
      )}
    </Card>
  );
}

function YearsCard({ years }: { years: number }) {
  const set = useAnalysisStore((s) => s.setSection);
  const isChip = (HOLD_YEAR_CHIPS as readonly number[]).includes(years);
  const [custom, setCustom] = useState<string | null>(null);
  const value = isChip ? String(years) : 'custom';
  return (
    <Card
      icon={<IconCalendar />}
      title="보유기간"
      subtitle={`비우면 ${DEFAULT_HOLD_YEARS}년`}
      testId="years-card"
    >
      <ChipGroup
        mode="single"
        label="보유기간"
        columns={4}
        value={custom !== null ? 'custom' : value}
        onChange={(v) => {
          if (v === 'custom') setCustom(String(years));
          else {
            setCustom(null);
            set('opportunity', { holdYears: Number(v) });
          }
        }}
        options={[
          ...HOLD_YEAR_CHIPS.map((y) => ({ value: String(y), label: `${y}년` })),
          { value: 'custom', label: '직접 입력' },
        ]}
      />
      {(custom !== null || !isChip) && (
        <div className="mt-3 flex items-center gap-2">
          <label htmlFor="hold-years" className="text-sm text-ink-sub">
            보유기간(1~30년)
          </label>
          <input
            id="hold-years"
            type="text"
            inputMode="numeric"
            value={custom ?? String(years)}
            onChange={(e) => {
              const t = e.target.value.replace(/[^\d]/g, '').slice(0, 2);
              setCustom(t);
              if (t !== '') set('opportunity', { holdYears: Number(t) });
            }}
            className={`h-9 w-16 rounded-control border border-border px-2 text-right ${focusRing}`}
          />
          <span className="text-sm">년</span>
        </div>
      )}
    </Card>
  );
}

/** 활용 방식은 S01(매물 조건)에서만 고른다. 여기서는 읽기만 하고 보증금·월세를 입력한다 */
function UseCard({ use }: { use: UseKind }) {
  const set = useAnalysisStore((s) => s.setSection);
  const o = useAnalysisStore((s) => s.opportunity);
  const sel = useAnalysisStore((s) => s.mortgage.selectedComplex ?? null);
  const rc = gangnamLoaders.rentCompare.useData(!!sel && use !== 'live');
  const row =
    sel && rc.status === 'ready'
      ? (rc.data.rows.find((r) => r.complex_id === sel.complexId && r.area_band === sel.band) ??
        null)
      : null;
  const patch = (p: Partial<OpportunityInput>) => set('opportunity', p);
  return (
    <Card
      icon={<IconKey />}
      title="활용 방식"
      subtitle="매물 조건에서 고른 값이에요"
      testId="use-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-control bg-surface px-4 py-3">
        <p className="text-sm text-ink" data-testid="use-readonly">
          활용 방식:{' '}
          <span className="font-semibold">
            <TermText text={USE_MODE_LABEL[use]} />
          </span>
        </p>
        <ChangeConditionsLink from="S10" />
      </div>
      {use === 'jeonse' && (
        <div className="mt-4 space-y-2">
          <MoneyInput
            id="jeonse-deposit"
            label="받을 전세 보증금"
            value={o.jeonseDepositMan}
            onChange={(v) => patch({ jeonseDepositMan: v })}
          />
          {row?.jeonse_median_man ? (
            <button
              type="button"
              onClick={() => patch({ jeonseDepositMan: row.jeonse_median_man })}
              className="text-sm text-primary-ink underline"
              data-testid="fill-jeonse"
            >
              이 단지 최근 전세 중앙값(단지·평형대)으로 채우기 ({sel!.name} {anyBandLabel(sel!.band)} ·{' '}
              {formatMan(row.jeonse_median_man)} · 신규 {row.jeonse_n}건)
              <NumMark kind="jeonse-median" k={`${row.complex_id}|${row.area_band}`} lo={row.jeonse_median_man} />
            </button>
          ) : sel ? (
            <p className="text-xs text-ink-muted">
              이 단지·평형대 최근 12개월 신규 전세 거래가 없어요
            </p>
          ) : null}
        </div>
      )}
      {use === 'wolse' && (
        <div className="mt-4 space-y-4">
          <MoneyInput
            id="wolse-deposit"
            label="월세 보증금"
            value={o.wolseDepositMan}
            onChange={(v) => patch({ wolseDepositMan: v })}
          />
          <MoneyInput
            id="wolse-rent"
            label="월세"
            optional
            value={o.wolseRentMan}
            onChange={(v) => patch({ wolseRentMan: v })}
            hint="비우면 다음 화면에서 손익분기 월세만 계산해요"
          />
        </div>
      )}
    </Card>
  );
}

function CostCard() {
  const set = useAnalysisStore((s) => s.setSection);
  const o = useAnalysisStore((s) => s.opportunity);
  return (
    <Card
      icon={<IconWallet />}
      title="보유 비용"
      subtitle="넣은 값만 계산에 넣어요"
      testId="cost-card"
    >
      <div className="space-y-4">
        <MoneyInput
          id="holding-tax"
          label="연 보유세(재산세+종부세)"
          optional
          value={o.holdingTaxMan}
          onChange={(v) => set('opportunity', { holdingTaxMan: v })}
          hint="위택스 등에서 확인한 금액을 넣으면 반영돼요. 비우면 반영하지 않아요."
        />
        <MoneyInput
          id="other-cost"
          label="기타 연 비용"
          optional
          value={o.otherCostMan}
          onChange={(v) => set('opportunity', { otherCostMan: v })}
          hint="예: 수선비. 비우면 반영하지 않아요."
        />
      </div>
    </Card>
  );
}

function PriceCard({ opp }: { opp: Extract<OpportunityModel, { ready: true }> }) {
  const set = useAnalysisStore((s) => s.setSection);
  if (opp.priceBasis === 'chosen') {
    const loan = opp.price.loans.reduce((a, l) => a + l.principalMan, 0);
    return (
      <Card
        icon={<IconHome />}
        title="어느 가격을 기준으로 볼까요?"
        subtitle="S09 자금 구성 도우미에서 고른 대출"
        testId="price-card"
      >
        <p className="text-sm text-ink" data-testid="price-chosen">
          {formatMan(opp.price.priceMan)} · 대출 {formatMan(loan)}
          {opp.price.shortfallMan > 0
            ? ` · 보유 자산으로 ${formatMan(opp.price.shortfallMan)} 부족(따로 마련한다고 봐요)`
            : ''}
        </p>
      </Card>
    );
  }
  return (
    <Card
      icon={<IconHome />}
      title="어느 가격을 기준으로 볼까요?"
      subtitle="S09 결과에서 골라요"
      testId="price-card"
    >
      <OptionCardGroup
        label="기준 가격"
        columns={1}
        value={opp.priceBasis}
        onChange={(v) => v !== 'chosen' && set('opportunity', { priceBasis: v })}
        options={opp.priceOptions.map((p) => {
          const loan = p.loans.reduce((a, l) => a + l.principalMan, 0);
          return {
            value: p.key,
            label: `${formatMan(p.priceMan)} · ${p.key === 'max' ? '지금 조건 최대 시세' : '처음 입력한 시세'}`,
            description:
              p.shortfallMan > 0
                ? `부족한 ${formatMan(p.shortfallMan)}을 따로 마련할 때 · 대출 ${formatMan(loan)}`
                : `자기자본 ${formatMan(p.priceMan - loan)} + 대출 ${formatMan(loan)}`,
          };
        })}
      />
    </Card>
  );
}

export default function S10OpportunityPage() {
  const { view, opp, mix } = useOpportunity();
  if (!opp) {
    return (
      <ScreenLayout id="S10">
        <LoadingNote error={view.error} />
      </ScreenLayout>
    );
  }
  if (!opp.ready) {
    return (
      <ScreenLayout id="S10">
        <FundingFirstNote missing={opp.missing} />
      </ScreenLayout>
    );
  }
  return (
    <ScreenLayout
      id="S10"
      left={
        <>
          <ChosenFundingLine mix={mix} />
          <MoneyTermsNote testId="money-terms-s10" />
          <BenchmarkCard
            opp={opp}
            rules={view.rules ?? []}
            asOf={view.asOf}
            indices={view.indices}
          />
          <YearsCard years={opp.years} />
        </>
      }
      right={
        <>
          <PriceCard opp={opp} />
          <UseCard use={opp.use} />
          <CostCard />
          <div>
            <FieldLabel>참고</FieldLabel>
            <InfoNote>
              양도소득세·매도 중개보수·취득세는 규칙 확인 전이라 계산에 넣지 않아요. 다음 화면에서
              &quot;반영 안 된 항목&quot;으로 보여 줘요.
            </InfoNote>
          </div>
        </>
      }
    />
  );
}
