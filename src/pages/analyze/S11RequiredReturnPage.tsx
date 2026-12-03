import { Accordion, Card, InfoNote, PendingNote } from '../../components/form';
import NumMark from '../../components/NumMark';
import ConceptMark from '../../components/ConceptMark';
import { stockRuleKeys } from '../../engine/opportunity';
import RuleMark from '../../components/RuleMark';
import {
  IconCalc,
  IconInfo,
  IconKey,
  IconListCheck,
  IconMap,
  IconTrendUp,
} from '../../components/Icons';
import DepositNotes from '../../components/DepositNotes';
import TraceButton from '../../components/TraceButton';
import { DEPOSIT_UNREFLECTED_RULES } from '../../engine/funding';
import { getRule } from '../../engine/rules';
import { fundingCompositionLine } from '../../lib/depositAux';
import { USE_MODE_LABEL } from '../../lib/depositNotes';
import { gangnamLoaders } from '../../data/loadGangnam';
import type { RentCompareRow } from '../../data/rentCompare';
import { anyBandLabel } from '../../engine/areaBand';
import OfficetelNotes from '../../components/OfficetelNotes';
import { OFFICETEL_NO_LOAN_NOTE } from '../../lib/officetelNotes';
import { s11Cards } from '../../engine/flow';
import {
  SENSITIVITY_DELTAS,
  SENSITIVITY_YEARS,
  convertedRent,
  type OpportunityValue,
} from '../../engine/opportunity';
import { isPending, type Trace } from '../../engine/types';
import { pendingLabels } from '../../lib/fundingModel';
import { formatMan } from '../../lib/money';
import {
  benchmarkTable,
  shortfallAssumptionNote,
  type BenchmarkRow,
  type OpportunityModel,
} from '../../lib/opportunityModel';
import {
  INDEX_LABEL,
  INDEX_NOTES,
  benchmarkSentence,
  indexSeries,
  indexSourceLine,
  mddPct,
  principalMultipleNote,
  signedPct,
} from '../../lib/benchmark';
import type { IndicesFile } from '../../data/indices';
import { Link } from 'react-router-dom';
import { useOpportunity } from '../../lib/useOpportunity';
import { getScreen } from '../../screens';
import { useAnalysisStore } from '../../store/analysis';
import ScreenLayout, { LoadingNote } from './ScreenLayout';
import { FundingFirstNote, WarningsList } from './parts';
import { ChosenFundingLine } from './FundingMixSection';
import TermText from '../../components/TermText';

type Ready = Extract<OpportunityModel, { ready: true }>;

/** 비율 → "3.40%" (소수 둘째 자리) */
const pct2 = (r: number | null) => (r === null ? '—' : `${(r * 100).toFixed(2)}%`);
/** 비율 → "3.40"(단위는 열 머리) */
const num2 = (r: number) => (r * 100).toFixed(2);
/** 부호 있는 금액(연도별 순유출·예금 경로가 음수일 수 있다) */
const man = (n: number) => {
  const v = Math.round(n);
  return v < 0 ? `−${formatMan(-v)}` : formatMan(v);
};

const CONV_SCOPE_LABEL = { complex: '이 단지·평형대', dong: '같은 법정동·평형대로 넓힘' } as const;

/** P24 자기자본 숫자를 만든 계산식(기회비용 trace의 'equity' 가정) */
function equityFormula(trace: Trace): string {
  return trace.assumptions.find((a) => a.key === 'equity')?.value ?? '';
}

function CoreCard({
  v,
  opp,
  trace,
  indices,
}: {
  v: OpportunityValue;
  opp: Ready;
  trace: Trace;
  indices: IndicesFile | null;
}) {
  const b = v.benchmark;
  const series = b.kind === 'index' ? indexSeries(indices, b.series) : null;
  return (
    <Card
      icon={<IconTrendUp />}
      title={b.kind === 'index' ? '비교 기준과 같아지는 연 상승률' : '예금과 같아지는 연 상승률'}
      testId="core-card"
    >
      <p className="mb-2 text-xs text-ink-sub" data-testid="core-mode">
        <span className="rounded border border-border px-1.5 py-0.5 font-medium text-ink">
          활용 방식 <TermText text={USE_MODE_LABEL[opp.use]} />
        </span>{' '}
        활용 방식(매물 조건에서 고름)을 바꾸면 이 값이 달라져요.
      </p>
      {v.g === null ? (
        <p className="text-xl font-semibold leading-snug text-ink" data-testid="core-sentence">
          보유 {opp.years}년 기준, 손익분기 매도가가 0원 이하라 필요 상승률을 계산하지 않았어요
        </p>
      ) : (
        <p className="text-2xl font-bold leading-snug text-ink" data-testid="core-sentence">
          보유 {opp.years}년 기준, 집값이 연 <span className="text-primary-ink">{pct2(v.g)}</span>{' '}
          오르면 {benchmarkSentence(b)}와 같아져요
        </p>
      )}
      <div className="mt-2">
        <TraceButton trace={trace} testId="core-trace" />
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-control bg-surface px-3 py-2">
          <dt className="text-ink-muted">보유기간 총 필요 상승률</dt>
          <dd className="text-base font-semibold text-ink" data-testid="g-total">
            {pct2(v.g_total)}
            {principalMultipleNote(v.g_total) && (
              <span
                className="ml-1 text-sm font-normal text-ink-sub"
                data-testid="g-total-multiple"
              >
                {principalMultipleNote(v.g_total)}
              </span>
            )}
          </dd>
        </div>
        <div className="rounded-control bg-surface px-3 py-2">
          <dt className="text-ink-muted">손익분기 매도가</dt>
          <dd className="text-base font-semibold text-ink" data-testid="p-star">
            {man(v.P_N_star)}
          </dd>
        </div>
      </dl>
      {b.kind === 'index' ? (
        <>
          <p className="mt-3 text-xs text-ink-muted" data-testid="compare-basis">
            비교 기준: {INDEX_LABEL[b.series]} {b.years}년 연평균 {signedPct(b.rate)}
            {b.mdd !== null ? ` · 같은 기간 최대 하락 ${mddPct(b.mdd)}` : ''} · 기준 가격{' '}
            {man(opp.price.priceMan)} · 자기자본 {man(v.equity)} · 대출 {man(v.loan_total)}
            <ConceptMark concept="equity" formula={equityFormula(trace)} />
          </p>
          <p className="mt-1 text-xs text-ink-muted" data-testid="core-index-notes">
            {INDEX_NOTES.past} {INDEX_NOTES.priceIndex}
            {series ? ` ${indexSourceLine(series)}` : ''}
          </p>
        </>
      ) : (
        <p className="mt-3 text-xs text-ink-muted" data-testid="compare-basis">
          비교 기준: {opp.rate.label} · {opp.rate.basis} · 세전 {pct2(v.i_pre)} → 세후{' '}
          {pct2(v.i_after)} · 기준 가격 {man(opp.price.priceMan)} · 자기자본 {man(v.equity)} · 대출{' '}
          {man(v.loan_total)}
          <ConceptMark concept="equity" formula={equityFormula(trace)} />
        </p>
      )}
    </Card>
  );
}

function RentCard({
  v,
  opp,
  trace,
  row,
  complexLabel,
}: {
  v: OpportunityValue;
  opp: Ready;
  trace: Trace;
  row: RentCompareRow | null;
  complexLabel: string | null;
}) {
  const o = useAnalysisStore((s) => s.opportunity);
  const D = opp.use === 'jeonse' ? (o.jeonseDepositMan ?? 0) : (o.wolseDepositMan ?? 0);
  const conv =
    row && row.conv_rate !== null && row.jeonse_median_man !== null
      ? convertedRent(row.jeonse_median_man, D, row.conv_rate)
      : null;
  return (
    <Card
      icon={<IconKey />}
      title={opp.use === 'wolse' ? '월세로 줄 때' : '전세로 줄 때'}
      subtitle="숫자만 나란히 보여 줘요"
      testId="rent-card"
    >
      {opp.use === 'wolse' && v.R_star !== null && (
        <>
          <p className="text-base font-semibold text-ink" data-testid="r-star">
            {v.r_star_clamped
              ? `보증금 ${man(D)} 기준, 월세 0원 — 상승 없이도 예금 경로와 같아요`
              : `보증금 ${man(D)} 기준, 월 ${man(v.R_star)} 이상이면 집값이 그대로여도 예금 경로와 같아요`}
          </p>
          <TraceButton trace={trace} />
          {o.wolseRentMan !== null && o.wolseRentMan !== undefined && (
            <p className="mt-2 text-sm text-ink-sub" data-testid="g-at-rent">
              입력한 월세 {man(o.wolseRentMan)}에서는 집값이 연 {pct2(v.g)} 오르면 예금 경로와
              같아져요
            </p>
          )}
        </>
      )}
      {opp.use === 'jeonse' && (
        <p className="text-sm text-ink-sub" data-testid="jeonse-basis">
          받는 보증금 {man(D)}을 빼고 계산했어요(보유기간 끝에 돌려준다고 봐요).
          {row?.jeonse_median_man
            ? ` 이 단지 최근 12개월 신규 전세 중앙값(단지·평형대)은 ${man(row.jeonse_median_man)}(${row.jeonse_n}건)이에요.`
            : ''}
          {row && <NumMark kind="jeonse-median" k={`${row.complex_id}|${row.area_band}`} lo={row.jeonse_median_man} />}
        </p>
      )}
      {row && complexLabel ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2" data-testid="rent-compare">
          <div>
            <p className="text-xs text-ink-muted">
              {complexLabel} 최근 신규 월세(최근 12개월 {row.wolse_n}건 중 최근{' '}
              {row.wolse_recent.length}건)
            </p>
            {row.wolse_recent.length ? (
              <ul className="mt-1 space-y-1 text-sm" data-testid="recent-wolse">
                {row.wolse_recent.map((w) => (
                  <li key={`${w.contract_date}-${w.deposit_man}-${w.monthly_man}-${w.floor}`}>
                    {w.contract_date} · 보증금 {man(w.deposit_man)} · 월 {man(w.monthly_man)} ·{' '}
                    {w.floor}층
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-sm text-ink-muted">최근 신규 월세 거래가 없어요</p>
            )}
          </div>
          <div>
            <p className="text-xs text-ink-muted">같은 보증금 기준 환산 월세</p>
            {conv !== null ? (
              <>
                <p className="mt-1 text-base font-semibold text-ink" data-testid="converted-rent">
                  월 {man(conv)}
                </p>
                <p className="text-xs text-ink-muted" data-testid="conv-scope">
                  전환율 연 {pct2(row.conv_rate!)}({CONV_SCOPE_LABEL[row.conv_scope!]}, 월세{' '}
                  {row.conv_n}건) · (전세 중앙값(단지·평형대) {man(row.jeonse_median_man!)} − 보증금 {man(D)}) ×
                  전환율 ÷ 12
                </p>
              </>
            ) : (
              <p className="mt-1 text-sm text-ink-muted">
                전세·월세 거래가 적어 전환율을 계산하지 않았어요
              </p>
            )}
          </div>
        </div>
      ) : null}
    </Card>
  );
}

function YearlyTable({ v }: { v: OpportunityValue }) {
  return (
    <Accordion title="연도별 흐름" icon={<IconListCheck />} summary={`${v.yearly.length}년`}>
      <div className="overflow-x-auto">
        <table className="w-full whitespace-nowrap text-right text-sm" data-testid="yearly-table">
          <caption className="sr-only">연도별 현금 흐름(만 원)</caption>
          <thead className="text-ink-muted">
            <tr>
              {['연차', '대출 상환', '보유세', '기타', '임대수입', '순유출', '예금 경로 누적'].map(
                (h) => (
                  <th key={h} className="px-2 py-1 font-normal first:text-left">
                    {h}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {v.yearly.map((y) => (
              <tr key={y.t} className="border-t border-border">
                <td className="px-2 py-1 text-left">{y.t}년</td>
                <td className="px-2 py-1">{man(y.pay)}</td>
                <td className="px-2 py-1">{man(y.tax)}</td>
                <td className="px-2 py-1">{man(y.other)}</td>
                <td className="px-2 py-1">{man(y.rent)}</td>
                <td className="px-2 py-1">{man(y.c_t)}</td>
                <td className="px-2 py-1">{man(y.deposit_path_balance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Accordion>
  );
}

function IndexSensitivityCard({ v, years }: { v: OpportunityValue; years: number }) {
  const b = v.benchmark;
  if (b.kind !== 'index') return null;
  const periods = [...new Set(v.sensitivity.map((c) => c.periodYears))];
  return (
    <Card
      icon={<IconCalc />}
      title={`${INDEX_LABEL[b.series]} 기간·보유기간에 따라`}
      subtitle="필요 연 상승률"
      testId="sensitivity-card"
    >
      <p className="mb-2 text-xs text-ink-muted">{INDEX_NOTES.past}</p>
      <table className="w-full text-right text-sm" data-testid="sensitivity-table">
        <caption className="sr-only">
          {INDEX_LABEL[b.series]} 연평균 기간별 보유기간별 필요 연 상승률
        </caption>
        <thead className="text-ink-muted">
          <tr>
            <th className="px-2 py-1 text-left font-normal" data-testid="sensitivity-axis">
              {INDEX_LABEL[b.series]} 연평균(기간)
            </th>
            {SENSITIVITY_YEARS.map((n) => (
              <th key={n} className="px-2 py-1 font-normal">
                보유 {n}년
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {periods.map((p) => {
            const cells = v.sensitivity.filter((c) => c.periodYears === p);
            return (
              <tr key={p} className="border-t border-border">
                <th className="px-2 py-1 text-left font-normal text-ink-sub">
                  {p}년 {signedPct(cells[0]!.ratePre)}
                  {p === b.years ? ' (지금)' : ''}
                </th>
                {SENSITIVITY_YEARS.map((n) => {
                  const c = cells.find((x) => x.years === n)!;
                  const current = p === b.years && n === years;
                  return (
                    <td
                      key={n}
                      className={`px-2 py-1 ${current ? 'rounded bg-primary-soft font-semibold text-primary-ink' : ''}`}
                      data-current={current || undefined}
                    >
                      {pct2(c.g)}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}

/** P16 B-6 비교 기준별 필요 상승률(같은 가격·대출·보유기간, 기준만 바꿈) */
function BenchmarkTableCard({
  rows,
  years,
  stockRules = [],
}: {
  rows: BenchmarkRow[];
  years: number;
  /** P20 A-2 지수 행이 쓴 주식 세금·수수료 규칙(값 없음 → 반영 안 됨) */
  stockRules?: { rule_key: string; verified: boolean; value_null?: boolean }[];
}) {
  return (
    <Card
      icon={<IconListCheck />}
      title="비교 기준별 필요 상승률"
      subtitle={`보유 ${years}년 · 같은 가격과 대출로 비교 기준만 바꿨어요`}
      testId="benchmark-table-card"
    >
      <p className="mb-2 text-xs text-ink-muted" data-testid="benchmark-table-note">
        {INDEX_NOTES.past}
      </p>
      {stockRules.length > 0 && (
        <p className="mb-2 text-xs text-ink-muted" data-testid="benchmark-stock-note">
          주가지수 행은 주식 세금·수수료를 넣지 않았어요.
          <RuleMark rules={stockRules} testId="benchmark-stock-mark" />
        </p>
      )}
      <p className="mb-1 text-xs text-ink-muted">
        <TermText text="단위 %. 기준 연 수익률 = 예금 세후 금리 또는 지수 연평균, 최대 하락 = 같은 기간 월말 값 기준." />
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-right text-xs tabular-nums" data-testid="benchmark-table">
          <caption className="sr-only">비교 기준별 필요 연 상승률(%)</caption>
          <thead className="align-bottom text-xs leading-tight text-ink-muted">
            <tr>
              {[
                '비교 기준',
                '기준 연 수익률',
                '같은 기간 최대 하락',
                '필요 연 상승률',
                '보유기간 총 필요 상승률',
              ].map((h) => (
                <th key={h} className="px-1 py-1 font-normal first:text-left">
                  <TermText text={h} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.key}
                data-row={r.key}
                data-current={r.current || undefined}
                className={`border-t border-border ${r.current ? 'bg-primary-soft font-semibold text-primary-ink' : ''}`}
              >
                <th className="px-1 py-1 text-left font-normal">
                  <TermText text={r.label} />
                  {r.current ? ' (지금)' : ''}
                  {r.note && (
                    <span className="block text-xs font-normal text-ink-muted">{r.note}</span>
                  )}
                </th>
                {r.unavailable ? (
                  <td colSpan={4} className="px-1 py-1 text-ink-muted">
                    {r.unavailable}
                  </td>
                ) : (
                  <>
                    <td className="px-1 py-1">{r.rate === null ? '—' : num2(r.rate)}</td>
                    <td className="px-1 py-1">
                      {r.mdd === null ? '—' : `−${Math.round(r.mdd * 100)}`}
                    </td>
                    <td className="px-1 py-1">{r.g === null ? '—' : num2(r.g)}</td>
                    <td className="px-1 py-1">
                      {r.gTotal === null ? '—' : num2(r.gTotal)}
                      {principalMultipleNote(r.gTotal) && (
                        <span className="block text-xs font-normal text-ink-muted">
                          {principalMultipleNote(r.gTotal)}
                        </span>
                      )}
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-ink-muted" data-testid="benchmark-usd-note">
        {INDEX_NOTES.usd} S&amp;P500(달러 기준)은 이 표에 넣지 않았어요.
      </p>
      <p className="mt-1 text-xs text-ink-muted">
        예금은 세후 금리, 주가지수는 배당을 뺀 가격 지수의 과거 연평균이에요(세금·수수료 반영 안
        함).
      </p>
    </Card>
  );
}

function SensitivityCard({ v, years }: { v: OpportunityValue; years: number }) {
  if (v.benchmark.kind === 'index') return <IndexSensitivityCard v={v} years={years} />;
  return (
    <Card
      icon={<IconCalc />}
      title="예금 금리·보유기간에 따라"
      subtitle="필요 연 상승률"
      testId="sensitivity-card"
    >
      <table className="w-full text-right text-sm" data-testid="sensitivity-table">
        <caption className="sr-only">예금 금리(세전)별 보유기간별 필요 연 상승률</caption>
        <thead className="text-ink-muted">
          <tr>
            <th className="px-2 py-1 text-left font-normal">예금 금리(세전)</th>
            {SENSITIVITY_YEARS.map((n) => (
              <th key={n} className="px-2 py-1 font-normal">
                {n}년
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {SENSITIVITY_DELTAS.map((d, di) => (
            <tr key={d} className="border-t border-border">
              <th className="px-2 py-1 text-left font-normal text-ink-sub">
                {pct2(v.sensitivity[di * SENSITIVITY_YEARS.length]!.ratePre)}
                {d === 0 ? ' (지금)' : d < 0 ? ' (−1%p)' : ' (+1%p)'}
              </th>
              {SENSITIVITY_YEARS.map((n, ni) => {
                const c = v.sensitivity[di * SENSITIVITY_YEARS.length + ni]!;
                const current = d === 0 && n === years;
                return (
                  <td
                    key={n}
                    className={`px-2 py-1 ${current ? 'rounded bg-primary-soft font-semibold text-primary-ink' : ''}`}
                    data-current={current || undefined}
                  >
                    {pct2(c.g)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function HistoryCard({ bjd }: { bjd: string | null }) {
  const idx = gangnamLoaders.index.useData(!!bjd);
  if (!bjd) return null;
  const d = idx.status === 'ready' ? idx.data.dong_change_3y.find((x) => x.bjd_code === bjd) : null;
  return (
    <Card icon={<IconMap />} title="참고: 과거 기록" testId="history-card">
      {idx.status !== 'ready' ? (
        <p className="text-sm text-ink-muted">불러오는 중…</p>
      ) : !d || d.change_pct === null ? (
        <p className="text-sm text-ink-sub" data-testid="dong-change">
          {d?.dong_name ?? '이 법정동'}: 거래가 적어 계산하지 않았어요
        </p>
      ) : (
        <p className="text-sm text-ink-sub" data-testid="dong-change">
          {d.dong_name} 아파트 시점 지수 최근 3년 변동률 {d.change_pct > 0 ? '+' : ''}
          {d.change_pct}%(거래 {d.n}건, 기준월 {idx.data.base_month})
        </p>
      )}
      <p className="mt-1 text-xs text-ink-muted">과거 3년 기록이며 앞으로의 변동을 뜻하지 않아요</p>
    </Card>
  );
}

/** P8 A-4: S09 부족액을 따로 마련한다고 본 가정 + 자금 계획(S09)으로 돌아가는 링크 */
export function ShortfallNote({ shortfallMan }: { shortfallMan: number }) {
  const text = shortfallAssumptionNote(shortfallMan);
  if (!text) return null;
  return (
    <p
      className="-mt-3 rounded-control bg-warn-bg px-4 py-3 text-sm text-warn-text"
      data-testid="shortfall-note"
    >
      {text}{' '}
      <Link to={getScreen('S09').path} className="ml-1 font-medium underline">
        자금 계획 다시 보기
      </Link>
    </p>
  );
}

export default function S11RequiredReturnPage() {
  const { view, opp, mix } = useOpportunity();
  const sel = useAnalysisStore((s) => s.mortgage.selectedComplex ?? null);
  const cx = gangnamLoaders.complexes.useData(!!sel);
  const rc = gangnamLoaders.rentCompare.useData(!!sel && !!opp?.ready && opp.use !== 'live');
  if (!opp) {
    return (
      <ScreenLayout id="S11">
        <LoadingNote error={view.error} />
      </ScreenLayout>
    );
  }
  if (!opp.ready) {
    return (
      <ScreenLayout id="S11">
        <FundingFirstNote missing={opp.missing} />
      </ScreenLayout>
    );
  }
  const r = opp.result;
  if (!r) {
    const s10 = getScreen('S10');
    return (
      <ScreenLayout id="S11">
        <InfoNote testId="opp-missing">
          {s10.navLabel}에서 {opp.resultMissing.join(', ')}을(를) 정하면 계산해요.
        </InfoNote>
      </ScreenLayout>
    );
  }
  if (isPending(r)) {
    return (
      <ScreenLayout id="S11">
        <PendingNote labels={pendingLabels(r, view.rules ?? [])} testId="opp-pending" />
      </ScreenLayout>
    );
  }
  const v = r.value;
  const benchRows = benchmarkTable(opp, view.sections, {
    rules: view.rules ?? [],
    asOf: view.asOf,
    rates: view.rates,
    indices: view.indices,
  });
  const cards = s11Cards(opp.use);
  const complex =
    sel && cx.status === 'ready'
      ? (cx.data.complexes.find((c) => c.complex_id === sel.complexId) ?? null)
      : null;
  const row =
    sel && rc.status === 'ready'
      ? (rc.data.rows.find((x) => x.complex_id === sel.complexId && x.area_band === sel.band) ??
        null)
      : null;
  const complexLabel = sel ? `${sel.name} ${anyBandLabel(sel.band)}` : null;
  // P9 B-6 전세·월세를 골랐고 단지를 골랐으면 자금 구성 한 줄
  const rules = view.rules ?? [];
  const o = view.sections.opportunity;
  const D =
    opp.use === 'jeonse' ? o.jeonseDepositMan : opp.use === 'wolse' ? o.wolseDepositMan : null;
  const composition =
    opp.use !== 'live' && sel && D !== undefined && D !== null
      ? fundingCompositionLine(opp.price.priceMan, D, rules, view.asOf)
      : null;
  const depositRules =
    opp.use === 'live'
      ? []
      : DEPOSIT_UNREFLECTED_RULES.flatMap((k) => {
          const rule = getRule(rules, k, view.asOf);
          return rule
            ? [{ key: k, label: rule.label, reason: `${rule.note || '확인 전'}(반영 안 됨)` }]
            : [];
        });

  return (
    <ScreenLayout
      id="S11"
      left={
        <>
          <ChosenFundingLine mix={mix} />
          <CoreCard v={v} opp={opp} trace={r.trace} indices={view.indices} />
          <BenchmarkTableCard
            rows={benchRows}
            years={opp.years}
            stockRules={stockRuleKeys('kospi')
              .map((k) => getRule(rules, k, view.asOf))
              .filter((x): x is NonNullable<typeof x> => !!x)
              .map((x) => ({ rule_key: x.rule_key, verified: x.verified, value_null: x.value === null }))}
          />
          <ShortfallNote shortfallMan={opp.price.shortfallMan} />
          {composition && (
            <div
              className="rounded-control bg-surface px-4 py-3 text-sm text-ink"
              data-testid="funding-composition"
            >
              {composition.text} <TraceButton trace={composition.calc.trace} />
              <ConceptMark concept="netOutOfPocket" formula={composition.calc.trace.formula} />
            </div>
          )}
          {opp.use !== 'live' && <DepositNotes testId="s11-deposit-notes" />}
          {sel?.assetType === 'officetel' && (
            <OfficetelNotes testId="s11-officetel-notes" extra={[OFFICETEL_NO_LOAN_NOTE]} />
          )}
          {cards.rent && (
            <RentCard v={v} opp={opp} trace={r.trace} row={row} complexLabel={complexLabel} />
          )}
          <YearlyTable v={v} />
        </>
      }
      right={
        <>
          <SensitivityCard v={v} years={opp.years} />
          <HistoryCard bjd={complex?.bjd_code ?? null} />
          <Card icon={<IconInfo />} title="반영 안 된 항목" testId="excluded-card">
            <ul className="space-y-1 text-sm text-ink-sub" data-testid="excluded-list">
              {v.excluded.map((e) => (
                <li key={e.key} data-key={e.key}>
                  {e.label} — {e.reason}
                </li>
              ))}
              {depositRules.map((e) => (
                <li key={e.key} data-key={e.key}>
                  {e.label} — {e.reason}
                </li>
              ))}
            </ul>
            <WarningsList warnings={r.trace.warnings} testId="opp-warnings" />
          </Card>
          <div>
            <Link
              to={getScreen('S12').path}
              className="flex h-12 w-full items-center justify-center rounded-control bg-primary-gradient text-sm font-medium text-white"
              data-testid="regions-button"
            >
              조건에 맞는 지역 보기
            </Link>
          </div>
        </>
      }
    />
  );
}
