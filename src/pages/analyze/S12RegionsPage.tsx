import { Fragment, useMemo, useState } from 'react';
import { useConditionCalc } from '../../lib/useConditionCalc';
import { FitCell, FitDongCounts } from '../../components/fit/FitCell';
import BuiltYearCell, { BUILT_YEAR_HEAD } from '../../components/age/BuiltYearCell';
import { FIT_CHIP_COUNT_NOTE } from '../../lib/fitView';
import NumMark from '../../components/NumMark';
import { maxPurchaseRules } from '../../lib/regionsModel';
import RuleMark from '../../components/RuleMark';
import { Link, useNavigate } from 'react-router-dom';
import { Card, InfoNote, Segmented, Toggle } from '../../components/form';
import { IconInfo, IconMap } from '../../components/Icons';
import MapLink from '../../components/MapLink';
import FavoriteStar from '../../components/FavoriteStar';
import { favoriteKindOf } from '../../store/favorites';
import { s13Url } from '../../lib/s13Model';
import ChangeConditionsLink from '../../components/ChangeConditionsLink';
import RentRangeTable from '../../components/RentRangeTable';
import type { RentRangesFile } from '../../data/rentRanges';
import {
  NUMERIC_COLUMNS,
  REGION_COLUMN_IDS,
  REGION_COLUMN_LABEL,
  REGION_COLUMN_UNIT,
  columnAvailable,
  columnTier,
  toggleColumn,
  visibleColumns,
  type ColumnContext,
  type RegionColumnId,
} from '../../lib/regionColumns';
import { JIBUN_ONLY_NOTE, isJibunOnlyDisplay } from '../../lib/officetelNotes';
import { isDepositNear } from '../../engine/regionFlags';
import DepositNotes from '../../components/DepositNotes';
import TraceButton from '../../components/TraceButton';
import { gangnamLoaders } from '../../data/loadGangnam';
import {
  TIER_CLASS_LABEL,
  deadlineState,
  linkBasisText,
  type GosiDeadline,
  type GosiFile,
  type GosiItem,
  type GosiProject,
} from '../../data/gosi';
import {
  AREA_BAND_LABEL,
  OFFICETEL_BAND_LABEL,
  anyBandLabel,
  type AssetType,
} from '../../engine/areaBand';
import { JEONSE_BASIS_TEXT } from '../../engine/rentAdjust';
import OfficetelNotes from '../../components/OfficetelNotes';
import { GOSI_NO_DATA_TEXT, gosiCoverage, gosiCoverageLine } from '../../data/gosi';
import { OFFICETEL_GRADE_HEAD, OFFICETEL_NO_LOAN_NOTE } from '../../lib/officetelNotes';
import { DEPOSIT_BASIS_TEXT, type DepositMode } from '../../engine/funding';
import { FLAG_SHORT, type FlagNote, type RegionFlag } from '../../engine/regionFlags';
import {
  COMBINED_ROW_LIMIT,
  JEONSE_CHANGE_NULL_TEXT,
  NO_MATCHES_TEXT,
  REQUIRED_G_BASIS_TEXT,
  combinedRows,
  depositGeRows,
  type AssetRowItem,
  REGION_LOW_N,
  REGION_SORT_KEYS,
  REGION_SORT_LABEL,
  REQUIRED_G_HEAD_NOTE,
  areaWideItems,
  computeRegions,
  coverageLine,
  defaultSortDir,
  dongComplexes,
  dongItems,
  dongProjects,
  filterRegions,
  isDepositMode,
  lowestComplexes,
  noEstimateReason,
  noMatchesAnywhere,
  requiredGFlatNote,
  sortRegions,
  type ComplexMatch,
  type Metric,
  type RegionRow,
  type RegionSortKey,
  type RegionsInput,
  type RequiredG,
  type SortDir,
} from '../../engine/regions';
import type { Trace } from '../../engine/types';
import {
  DEPOSIT_GE_NOTES,
  PAST_RECORD_NOTE,
  USE_MODE_LABEL,
  depositGeTitle,
  depositNearText,
  jeonseDropNote,
  reverseJeonseNote,
  todaySeoul,
} from '../../lib/depositNotes';
import { GRADE_C_NOTE, OVER_HIGH_NOTE, formatRange, fundsRangeText } from '../../lib/estimateView';
import { formatManShort } from '../../lib/money';
import { DEFAULT_HOLD_YEARS } from '../../lib/opportunityModel';
import {
  OFFICETEL_BAND_CHIPS,
  REGION_BAND_CHIPS,
  buildOfficetelRegionsInput,
  buildRegionsInput,
  eduPrefsOf,
} from '../../lib/regionsModel';
import { useFundingView } from '../../lib/useFundingModel';
import { getScreen } from '../../screens';
import { DEFAULT_BENCHMARK, benchmarkShortName } from '../../lib/benchmark';
import { assetViewOf, useAnalysisStore, type RegionsAssetView } from '../../store/analysis';
import { useSearchDialog } from '../../store/searchDialog';
import ScreenLayout, { LoadingNote } from './ScreenLayout';
import {
  DongEducationSection,
  EduCells,
  EduColumnPicker,
  EduConditionLine,
  EducationEmpty,
  educationEmptied,
} from './S12Education';
import type { ComplexEducation, ComplexEducationFile } from '../../data/education';
import { visibleEduColumns, type EduColumnId } from '../../lib/educationView';
import TermText from '../../components/TermText';
import RegulationSummary from '../../components/RegulationSummary';
import { regulationsLoader } from '../../data/loadRegulations';
import { regulationById } from '../../data/regulations';
import { regulationIdForItem } from '../../config/regulationLinks';
import { todaySeoulIso } from '../../lib/regulationText';

export const S12_DISCLAIMER =
  '추정 시세는 실거래 기반 추정치이며, 계획·사업 고시는 공개된 고시 원문을 정리한 것이에요. 사업 일정·결과는 바뀔 수 있어요. 추정 없음 단지는 표에서 세지 않았어요.';
export const FUNDING_FIRST_S12 = '자금 계획을 먼저 해 주세요';
export const NO_MATCH_TEXT = '지금 조건으로 살 수 있는 단지가 없어요';
export const NO_OPEN_DEADLINE_TEXT = '지금 의견을 낼 수 있는 공람·공고는 없어요';

const pct2 = (r: number) => `${(r * 100).toFixed(2)}%`;
const pct1 = (r: number) => `${r >= 0 ? '+' : '−'}${Math.abs(r).toFixed(1)}%`;
/** P11 A-4 표 셀: 단위(%)는 열 머리로 옮기고 숫자만 */
const num2 = (r: number) => (r * 100).toFixed(2);
const num1 = (r: number) => `${r >= 0 ? '+' : '−'}${Math.abs(r).toFixed(1)}`;
const manS = (n: number) => formatManShort(n);

function requiredGText(r: RequiredG, dep: boolean, bare = false): string {
  switch (r.status) {
    case 'ok':
      return r.value === null
        ? '계산 안 함(손익분기 0 이하)'
        : bare
          ? num2(r.value)
          : `연 ${pct2(r.value)}`;
    case 'no_matches':
      return NO_MATCHES_TEXT;
    case 'over_max':
      return dep ? '보유 자산을 넘음' : '최대 매입가를 넘음';
    case 'no_price':
      return '—';
    case 'no_funding':
      return '자금 계획 전';
    case 'no_deposit_data':
      return '보증금 자료 없음';
    case 'pending':
      return '확인 전 규칙';
    case 'missing':
      return `입력 필요(${r.missing.join(', ')})`;
  }
}

/** flag 작은 표시: 누르면 사유와 쓰인 건수 */
function FlagMark({ flags, testId }: { flags: FlagNote[]; testId?: string }) {
  if (!flags.length) return null;
  return (
    <details className="inline-block align-middle text-xs" data-testid={testId ?? 'flag-mark'}>
      <summary
        className="inline-flex cursor-pointer list-none items-center rounded border border-warn-text/40 bg-warn-bg px-1.5 py-0.5 text-warn-text"
        aria-label={`표시 ${flags.length}개: ${flags.map((f) => FLAG_SHORT[f.flag]).join(', ')}`}
      >
        ! {flags.map((f) => FLAG_SHORT[f.flag]).join('·')}
      </summary>
      <ul className="mt-1 max-w-sm list-disc space-y-1 rounded-control border border-border bg-white p-3 pl-6 text-left text-ink-sub shadow-sm">
        {flags.map((f) => (
          <li key={f.flag} data-flag={f.flag}>
            <TermText text={f.reason} /> <span className="text-ink-muted">(쓰인 건수 {f.n})</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** P10 A-2 전세가율 옆 보정 방식(누르면 ㎡당·면적·보정 전후) */
function JeonseBasisMark({ r }: { r: RegionRow }) {
  const d = r.jeonse_detail;
  if (r.jeonse_ratio.value === null) return null;
  const label =
    d.basis_counts.median_fallback === 0
      ? JEONSE_BASIS_TEXT.per_m2
      : d.basis_counts.per_m2 === 0
        ? JEONSE_BASIS_TEXT.median_fallback
        : `${JEONSE_BASIS_TEXT.per_m2} ${d.basis_counts.per_m2} · ${JEONSE_BASIS_TEXT.median_fallback} ${d.basis_counts.median_fallback}`;
  return (
    <details className="inline-block align-middle text-xs" data-testid="jeonse-basis">
      <summary className="cursor-pointer list-none rounded border border-border px-1.5 py-0.5 text-ink-muted">
        {label}
      </summary>
      <dl
        className="mt-1 grid max-w-xs grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 rounded-control border border-border bg-white p-3 text-left text-ink-sub shadow-sm"
        data-testid="jeonse-basis-detail"
      >
        <dt>전세 ㎡당 중앙값</dt>
        <dd>{d.per_m2_median === null ? '—' : `${manS(Math.round(d.per_m2_median))}/㎡`}</dd>
        <dt>전세 거래 면적 중앙값</dt>
        <dd>{d.jeonse_area_median === null ? '—' : `${d.jeonse_area_median.toFixed(1)}㎡`}</dd>
        <dt>추정 대상 면적</dt>
        <dd>{d.target_area_median === null ? '—' : `${d.target_area_median.toFixed(1)}㎡`}</dd>
        <dt>보정 전 전세</dt>
        <dd>
          {d.unadjusted_median_man === null ? '—' : manS(Math.round(d.unadjusted_median_man))}
        </dd>
        <dt>보정 후 전세</dt>
        <dd>{d.adjusted_median_man === null ? '—' : manS(Math.round(d.adjusted_median_man))}</dd>
        <dd className="col-span-2 text-ink-muted">
          행 {r.jeonse_ratio.n}개의 중앙값. 시점 보정은 전세 지수, 면적 보정은 ㎡당 × 추정 대상 면적
          {d.area_gap_large_n > 0 ? ` · 대상 면적과 10㎡ 넘게 다른 행 ${d.area_gap_large_n}개` : ''}
        </dd>
      </dl>
    </details>
  );
}

/** 숫자 + 근거 버튼 + flag. 자료 수가 적으면(n < 3) 흐리게 */
function MetricCell({
  m,
  fmt,
  trace,
  flags = [],
  testId,
}: {
  m: Metric;
  fmt: (v: number) => string;
  trace: Trace;
  flags?: FlagNote[];
  testId?: string;
}) {
  const low = m.value !== null && m.n < REGION_LOW_N;
  const hasThin = flags.some((f) => f.flag === 'thin_data');
  return (
    <span className="inline-flex flex-wrap items-center gap-1" data-testid={testId}>
      <span className={low ? 'text-ink-muted opacity-60' : ''} data-low={low || undefined}>
        {m.value === null ? '—' : fmt(m.value)}
        {m.value !== null && <span className="ml-1 text-xs text-ink-muted">n {m.n}</span>}
      </span>
      {low && !hasThin && <span className="text-xs text-ink-muted">자료 적음</span>}
      <FlagMark flags={flags} />
      <TraceButton trace={trace} />
    </span>
  );
}

function MatchesText({
  r,
  officialConfirmed,
  unit = '개',
  withNoEstimate = true,
}: {
  r: RegionRow;
  officialConfirmed: boolean;
  /** 표에서는 열 머리에 단위가 있어 '' */
  unit?: string;
  /** 추정 없음을 이 칸에 함께(모바일 카드). 표에서는 '추정 없음' 열 */
  withNoEstimate?: boolean;
}) {
  const m = r.matches;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {m.mid_basis === null ? (
        <>
          추정 {m.estimated}
          {unit}
        </>
      ) : (
        <>
          {m.mid_basis}
          {unit} <span className="text-xs text-ink-muted">(하한 기준 {m.low_basis})</span>
        </>
      )}
      {withNoEstimate && <NoEstimateText r={r} officialConfirmed={officialConfirmed} />}
      {m.no_deposit_data > 0 && (
        <span className="text-xs text-ink-muted" data-testid="no-deposit-data">
          보증금 자료 없음 {m.no_deposit_data}
        </span>
      )}
      {m.deposit_ge_estimate > 0 && (
        <span className="text-xs text-ink-muted" data-testid="deposit-ge-count">
          보증금 ≥ 추정 시세 {m.deposit_ge_estimate}(따로 셈)
        </span>
      )}
    </span>
  );
}

function NoEstimateText({ r, officialConfirmed }: { r: RegionRow; officialConfirmed: boolean }) {
  const m = r.matches;
  if (m.no_estimate === 0) return null;
  return (
    <details className="inline-block text-xs" data-testid="no-estimate">
      <summary className="cursor-pointer list-none text-ink-muted underline">
        추정 없음 {m.no_estimate}
      </summary>
      <span className="mt-1 block max-w-xs rounded-control border border-border bg-white p-2 text-ink-sub shadow-sm">
        사유: {noEstimateReason(officialConfirmed)}
      </span>
    </details>
  );
}

function FundsCell({ r, limit }: { r: RegionRow; limit: number | null }) {
  if (!r.funds) return <span className="text-ink-muted">—</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-1" data-testid="funds-needed">
      <span className="font-medium">
        {fundsRangeText(r.funds.value, r.funds.low, r.funds.high)}
      </span>
      {limit !== null && r.funds.high > limit && (
        <span className="text-xs text-warn-text" data-testid="over-high">
          {OVER_HIGH_NOTE}
        </span>
      )}
      <span className="text-xs text-ink-muted">
        (보증금 {manS(r.funds.deposit_man)} 차감 · {DONG_BASIS_TEXT[r.funds.deposit_basis]})
      </span>
      <TraceButton trace={r.funds.trace} />
    </span>
  );
}

function RequiredGCell({
  r,
  dep,
  mode,
  bare = false,
}: {
  r: RegionRow;
  dep: boolean;
  mode: DepositMode;
  bare?: boolean;
}) {
  const g = r.required_g;
  return (
    <span data-testid="required-g">
      {requiredGText(g, dep, bare)} {g.status === 'ok' && <TraceButton trace={g.trace} />}
      {g.status === 'ok' && dep && g.deposit_man !== undefined && (
        <span className="block text-xs text-ink-muted">
          보증금 {manS(g.deposit_man)}(동 중앙값)
          {mode === 'wolse' &&
            (g.rent_basis === 'dong_converted' && g.rent_monthly_man != null
              ? ` · 월세 ${manS(Math.round(g.rent_monthly_man))}(동 환산 월세)`
              : g.rent_basis === 'user_input'
                ? ' · 월세 직접 입력'
                : ' · 월세 0으로 계산')}
        </span>
      )}
    </span>
  );
}

function GosiText({ r }: { r: RegionRow }) {
  const g = r.gosi;
  if (g.count === 0)
    return (
      <span className="text-ink-muted" data-testid="gosi-no-data">
        {GOSI_NO_DATA_TEXT}
      </span>
    );
  const stages = Object.entries(g.projects_by_stage)
    .map(([k, v]) => `${k} ${v}`)
    .join(', ');
  return (
    <span className="text-sm">
      항목 {g.item_keys.length}
      {g.item_keys.length > 0 && (
        <span className="text-xs text-ink-muted">
          {' '}
          (효력 {g.applies_by_class.a} · 수치 {g.applies_by_class.b} · 방향 {g.applies_by_class.c})
        </span>
      )}
      {g.project_keys.length > 0 && (
        <span className="block">
          사업 {g.project_keys.length} <span className="text-xs text-ink-muted">({stages})</span>
        </span>
      )}
      {g.open_deadlines > 0 && (
        <span className="block text-xs text-primary-ink">진행 중 기한 {g.open_deadlines}</span>
      )}
    </span>
  );
}

const SCOPE_TEXT = (i: GosiItem, saenghwal: string | null) =>
  i.scope_basis === 'sgg_all'
    ? '강남구 전체에 적용되는 항목이에요'
    : i.scope_basis === 'saenghwal'
      ? `${saenghwal ?? i.scope_ref.join('·')}생활권에 적용되는 항목이에요`
      : null;

function ItemLine({ i, gosi }: { i: GosiItem; gosi: GosiFile }) {
  const doc = gosi.documents.find((d) => d.doc_id === i.doc_id);
  const scope = SCOPE_TEXT(i, i.scope_ref[0] ?? null);
  const regs = regulationsLoader.useData();
  // P30 D-2: 세 규제 항목은 regulations.yaml 문구로(자료 파일 제목·근거 문장은 쓰지 않고 원문은 링크로만)
  const rid = regulationIdForItem(i.item_key);
  if (rid) {
    const reg = regulationById(regs.data, rid);
    return (
      <li className="rounded-control border border-border bg-white p-3 text-sm" data-testid="gosi-item" data-item={i.item_key}>
        {reg ? (
          <RegulationSummary reg={reg} variant="panel" today={todaySeoulIso()} className="!text-sm" />
        ) : (
          <p className="text-xs text-ink-muted">불러오는 중</p>
        )}
        {doc?.source_url && (
          <p className="mt-1 text-xs text-ink-muted">
            <a href={doc.source_url} target="_blank" rel="noreferrer" className="underline">
              원문 보기
            </a>
          </p>
        )}
      </li>
    );
  }
  return (
    <li
      className="rounded-control border border-border bg-white p-3 text-sm"
      data-testid="gosi-item"
    >
      <p className="font-medium text-ink">
        <span data-quote="gosi-title">{i.title}</span>
        {i.tier_class && (
          <span className="ml-2 rounded border border-border px-1.5 text-xs font-normal text-ink-sub">
            {TIER_CLASS_LABEL[i.tier_class]}
          </span>
        )}
      </p>
      {(i.effective_from || i.effective_to) && (
        <p className="text-xs text-ink-muted">
          효력 {i.effective_from ?? '—'} ~ {i.effective_to ?? '원문에 종료일 없음'}
        </p>
      )}
      {scope && <p className="text-xs text-ink-sub">{scope}</p>}
      <blockquote className="mt-1 border-l-2 border-border pl-2 text-xs text-ink-sub" data-quote="gosi-evidence">
        “{i.evidence}”
      </blockquote>
      <p className="mt-1 text-xs text-ink-muted">
        <span data-proper-noun="gosi-doc">{doc?.short_title ?? doc?.title ?? i.doc_id}</span>
        {doc?.gosi_no ? ` · ${doc.gosi_no}` : ''} · {i.pdf_page}쪽
        {doc?.source_url && (
          <>
            {' · '}
            <a href={doc.source_url} target="_blank" rel="noreferrer" className="underline">
              원문 보기
            </a>
          </>
        )}
      </p>
    </li>
  );
}

const period = (d: GosiDeadline) => `${d.starts_on ?? '—'} ~ ${d.due_on}`;

/** 지난 공람·공고(접어 둠): 제목, 기간, 종료일 */
function PastDeadlines({ list }: { list: { d: GosiDeadline; project: string }[] }) {
  if (!list.length) return null;
  return (
    <details className="text-xs text-ink-sub" data-testid="past-deadlines">
      <summary className="cursor-pointer">지난 공람·공고 {list.length}건</summary>
      <ul className="mt-1 space-y-0.5 pl-4">
        {list.map(({ d, project }) => (
          <li key={`${project}-${d.title}-${d.due_on}`}>
            {d.title} · {period(d)} · 종료일 {d.due_on}
          </li>
        ))}
      </ul>
    </details>
  );
}

function DeadlineLines({ projects, today }: { projects: GosiProject[]; today: string }) {
  const all = projects.flatMap((p) => p.deadlines.map((d) => ({ d, project: p.project_key })));
  const open = all.filter((x) => deadlineState(x.d, today) === 'open');
  const upcoming = all.filter((x) => deadlineState(x.d, today) === 'upcoming');
  const ended = all.filter((x) => deadlineState(x.d, today) === 'ended');
  return (
    <div className="space-y-1 text-xs" data-testid="deadline-lines">
      {open.length ? (
        open.map(({ d, project }) => (
          <p key={`${project}-${d.title}`} className="text-primary-ink" data-state="open">
            진행 중: {d.title} · {period(d)}
          </p>
        ))
      ) : (
        <p className="text-ink-sub" data-testid="no-open-deadline">
          {NO_OPEN_DEADLINE_TEXT}
        </p>
      )}
      {upcoming.map(({ d, project }) => (
        <p key={`${project}-${d.title}`} className="text-ink-sub" data-state="upcoming">
          시작 전: {d.title} · {period(d)}
        </p>
      ))}
      <PastDeadlines list={ended} />
      <p className="text-ink-muted">({today} 기준)</p>
    </div>
  );
}

function ProjectCard({ p, today }: { p: GosiProject; today: string }) {
  return (
    <div
      className="rounded-control border border-border bg-white p-3 text-sm"
      data-testid="gosi-project"
    >
      <p className="font-medium text-ink">{p.name}</p>
      <p className="text-xs text-ink-sub">
        단계 {p.stage_label ?? p.sub_stage_code}
        {p.sub_status ? ` · ${p.sub_status}` : ''} · {p.stage_as_of} 기준
      </p>
      {p.stage_note && <p className="text-xs text-ink-muted">{p.stage_note}</p>}
      <div className="mt-1">
        <DeadlineLines projects={[p]} today={today} />
      </div>
      {p.facts.length > 0 && (
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
          {p.facts.map((f) => (
            <Fragment key={f.label}>
              <dt className="text-ink-muted">{f.label}</dt>
              <dd>
                {typeof f.value === 'number' ? f.value.toLocaleString('ko-KR') : (f.value ?? '—')}
                {f.unit ?? ''}
              </dd>
            </Fragment>
          ))}
        </dl>
      )}
    </div>
  );
}

const DONG_BASIS_TEXT: Record<string, string> = {
  row_jeonse: '신규 전세 동 중앙값',
  row_wolse: '신규 월세 보증금 동 중앙값',
  user_input: '직접 입력',
  none: '없음',
};

const ROW_FLAG_TEXT: Partial<Record<RegionFlag, string>> = {
  jeonse_ratio_low: '전세가율 25% 미만',
  jeonse_ratio_high: '전세가율 75% 초과',
  conv_rate_odd: '전환율 3~8% 밖',
  thin_data: '전세 3건 미만',
  area_mismatch: '전세·매매 면적 3㎡ 넘게 다름',
  concentrated: '동 전세 거래가 한 단지에 몰림',
  deposit_ge_estimate: '받을 보증금 ≥ 추정 시세',
};

/** P11 A-1 0.8 ≤ 비율 < 1.0이면 "보증금이 추정 시세의 n%예요"(판단 문구 없음) */
function DepositNear({ ratio }: { ratio: number | null }) {
  if (!isDepositNear(ratio)) return null;
  return (
    <span className="text-xs text-ink-sub" data-testid="deposit-near">
      {depositNearText(ratio!)}
    </span>
  );
}

/**
 * P11 A-1 받을 보증금 ≥ 추정 시세인 단지×평형대: 표에 섞지 않고 표 아래 접힌 묶음.
 * 펼치면 사실 문구 두 줄, 근거(사례 수·전세 건수)와 지도 링크.
 */
function DepositGeBundle({
  rows,
  mode,
  rents,
}: {
  rows: AssetRowItem[];
  mode: DepositMode;
  rents: ReadonlyMap<string, number>;
}) {
  if (!rows.length) return null;
  return (
    <details
      className="rounded-card border border-border bg-white px-5 py-3 text-sm"
      data-testid="deposit-ge-bundle"
    >
      <summary className="cursor-pointer font-medium text-ink">
        {depositGeTitle(rows.length)}
      </summary>
      <div className="mt-2 space-y-1 rounded-control bg-surface px-3 py-2 text-ink-sub">
        {DEPOSIT_GE_NOTES.map((t) => (
          <p key={t} data-testid="deposit-ge-note">
            {t}
          </p>
        ))}
      </div>
      <ul className="mt-2 divide-y divide-border" data-testid="deposit-ge-list">
        {rows.map((c) => (
          <li
            key={`${c.asset_type}-${c.complex_id}-${c.row.area_band}`}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2"
            data-testid="deposit-ge-row"
          >
            <span className="font-medium">{c.name}</span>
            <span className="text-ink-muted">
              {c.dong_name} · {anyBandLabel(c.row.area_band as never)}
              {c.asset_type === 'officetel' ? ' · 오피스텔' : ''}
            </span>
            <span>추정 중심 {manS(c.row.mid_man!)}</span>
            <span className="rounded border border-border px-1.5 text-xs">
              신뢰도 {c.row.grade}
            </span>
            <span>
              {mode === 'jeonse' ? '받을 전세(면적 보정)' : '받을 월세 보증금'}{' '}
              {c.deposit_man === null ? '—' : manS(Math.round(c.deposit_man))}
            </span>
            {c.deposit_ratio !== null && (
              <span className="text-ink-sub">
                보증금 ÷ 추정 중심 {(c.deposit_ratio * 100).toFixed(1)}%
              </span>
            )}
            <span className="text-xs text-ink-muted" data-testid="deposit-ge-evidence">
              근거: 매매 사례 {c.row.n_comps ?? '—'}건 · 전세{' '}
              {rents.get(`${c.complex_id}|${c.row.area_band}`) ?? 0}건
            </span>
            <FavoriteStar
              size="sm"
              input={{
                kind: favoriteKindOf(c.complex_id),
                id: c.complex_id,
                bjd_code: c.bjd_code,
                area_band: String(c.row.area_band),
              }}
              name={c.name}
            />
            <MapLink bjd={c.bjd_code} complexId={c.complex_id} />
          </li>
        ))}
      </ul>
    </details>
  );
}

/** P11 A-4 열 선택(늘 보이는 열은 켜진 채로 바꿀 수 없다). 고른 열은 store regions.columns에 저장 */
function ColumnPicker({
  ctx,
  saved,
  onChange,
}: {
  ctx: ColumnContext;
  saved: string[] | undefined;
  onChange: (cols: RegionColumnId[]) => void;
}) {
  const shown = new Set(visibleColumns(ctx, saved));
  return (
    <details className="relative text-sm" data-testid="column-picker">
      <summary className="inline-flex h-9 cursor-pointer list-none items-center rounded-control border border-border bg-white px-3 text-ink">
        열 선택
      </summary>
      <fieldset className="absolute right-0 z-20 mt-1 w-64 space-y-1 rounded-control border border-border bg-white p-3 shadow-lg">
        <legend className="sr-only">보일 열</legend>
        {REGION_COLUMN_IDS.filter((id) => columnAvailable(id, ctx)).map((id) => {
          const always = columnTier(id, ctx) === 'always';
          return (
            <label key={id} className="flex items-center gap-2" data-col={id}>
              <input
                type="checkbox"
                checked={shown.has(id)}
                disabled={always}
                onChange={() => onChange(toggleColumn(ctx, saved, id))}
              />
              <span className={always ? 'text-ink-muted' : ''}>
                {REGION_COLUMN_LABEL[id]}
                {always && <span className="ml-1 text-xs">(늘 보임)</span>}
              </span>
            </label>
          );
        })}
      </fieldset>
    </details>
  );
}

function ComplexList({
  list,
  band,
  mode,
  edu,
}: {
  list: (ComplexMatch & { jeonse_n?: number })[];
  band: RegionsInput['band'];
  mode: DepositMode;
  /** P17 B-4 교육 열(보일 열이 없으면 칸 없음) */
  edu?: { byId: ReadonlyMap<string, ComplexEducation> | null; cols: readonly EduColumnId[] };
}) {
  const openDialog = useSearchDialog((s) => s.openDialog);
  const gosi = gangnamLoaders.gosi.useData();
  const links = gosi.data?.complex_links ?? [];
  const dep = isDepositMode(mode);
  if (!list.length) return <p className="text-sm text-ink-muted">가격·교육 조건 맞는 단지가 없어요</p>;
  return (
    <ul className="divide-y divide-border text-sm" data-testid="dong-complexes">
      {list.map((c) => {
        const link = links.find((l) => l.complex_id === c.complex_id);
        return (
          <li
            key={c.complex_id}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2"
            data-testid="dong-complex"
          >
            <button
              type="button"
              className="font-medium text-primary-ink underline"
              onClick={() => openDialog('s12', { complexId: c.complex_id, band: band as never })}
            >
              {c.name}
            </button>
            <FitCell complexId={c.complex_id} band={String(c.row.area_band)} />
            <span className="text-ink-muted">{anyBandLabel(c.row.area_band as never)}</span>
            <BuiltYearCell complexId={c.complex_id} prefix />
            <span>중심 {manS(c.row.mid_man!)}</span>
            <span className="text-ink-sub">
              범위 {formatRange(c.row.low_man!, c.row.high_man!)}
              <NumMark kind="est-range" k={`${c.complex_id}|${c.row.area_band}`} lo={c.row.low_man} hi={c.row.high_man} complex={c.complex_id} area={c.row.area_band} />
            </span>
            <span className="rounded border border-border px-1.5 text-xs">
              신뢰도 {c.row.grade}
            </span>
            {c.row.grade === 'C' && (
              <span className="text-xs text-warn-text" data-testid="grade-c-note">
                {GRADE_C_NOTE}
              </span>
            )}
            <span className="text-ink-sub">
              전세가율 {c.jeonse_ratio === null ? '—' : pct2(c.jeonse_ratio)}
              {c.jeonse_ratio !== null && (
                <span className="ml-1 text-xs text-ink-muted" data-testid="complex-jeonse-basis">
                  ({JEONSE_BASIS_TEXT[c.jeonse.basis]}
                  {c.asset_type === 'officetel' ? ` · 전세 ${c.jeonse_n}건` : ''})
                </span>
              )}
            </span>
            {dep && (
              <>
                <span data-testid="complex-deposit">
                  {mode === 'jeonse' ? '전세 중앙값(면적 보정)' : '월세 보증금'}{' '}
                  {c.deposit_man === null ? '—' : manS(c.deposit_man)}
                  {mode === 'jeonse' && <NumMark kind="jeonse-adjusted" k={`${c.complex_id}|${c.row.area_band}`} lo={c.deposit_man} />}
                </span>
                <span className="font-medium" data-testid="complex-funds">
                  필요한 내 돈{' '}
                  {c.funds_needed === null || !c.funds_range
                    ? '—'
                    : fundsRangeText(c.funds_needed, c.funds_range.low, c.funds_range.high)}
                  <NumMark kind="funds" k={`${c.complex_id}|${c.row.area_band}`} lo={c.funds_needed} />
                </span>
                {c.over_high && (
                  <span className="text-xs text-warn-text" data-testid="complex-over-high">
                    {OVER_HIGH_NOTE}
                  </span>
                )}
                <span className="text-xs text-ink-muted">
                  {DEPOSIT_BASIS_TEXT[c.deposit_basis]}
                </span>
              </>
            )}
            {c.flags.length > 0 && (
              <span className="text-xs text-warn-text" data-testid="complex-flags">
                ! {c.flags.map((f) => ROW_FLAG_TEXT[f] ?? f).join(' · ')}
              </span>
            )}
            {link && (
              <span
                className="rounded bg-primary-soft px-1.5 text-xs text-primary-ink"
                data-testid="link-basis"
              >
                관련 사업 있음 · {linkBasisText(link)}
              </span>
            )}
            {dep && <DepositNear ratio={c.deposit_ratio} />}
            {isJibunOnlyDisplay(c.name) && (
              <span className="text-xs text-warn-text" data-testid="jibun-only-note">
                {JIBUN_ONLY_NOTE}
              </span>
            )}
            <FavoriteStar
              size="sm"
              input={{
                kind: favoriteKindOf(c.complex_id),
                id: c.complex_id,
                bjd_code: c.bjd_code,
                area_band: String(c.row.area_band),
              }}
              name={c.name}
            />
            <MapLink bjd={c.bjd_code} complexId={c.complex_id} />
            {edu && <EduCells id={c.complex_id} byId={edu.byId} cols={edu.cols} />}
          </li>
        );
      })}
    </ul>
  );
}

function RowDetail({
  r,
  input,
  gosi,
  onMap,
  rentRanges,
  eduFile,
}: {
  r: RegionRow;
  input: RegionsInput;
  gosi: GosiFile | null;
  /** P17 B-4 교육 자료(없으면 교육 칸·요약을 '자료 없음'으로) */
  eduFile: ComplexEducationFile | null;
  /** P12 B-3 동네 전월세 범위(없으면 '자료 없음') */
  rentRanges: RentRangesFile | null;
  /** P11 B-4 동 행 "지도에서 보기": 대시보드가 법정동 단독 조회를 받지 않아 S13에서 단지를 고른다 */
  onMap: (bjd: string) => void;
}) {
  const items = gosi ? dongItems(gosi, r.bjd_code) : [];
  const sggItems = gosi
    ? gosi.items.filter(
        (i) =>
          i.tier === 'applies' && i.scope_basis === 'sgg_all' && i.bjd_codes.includes(r.bjd_code),
      )
    : [];
  const projects = gosi ? dongProjects(gosi, r.bjd_code) : [];
  const mode = input.mode ?? 'live';
  const dep = isDepositMode(mode);
  const eduPrefs = input.education?.prefs ?? [];
  const eduSaved = useAnalysisStore((s) => s.regions.eduColumns as EduColumnId[] | undefined);
  const eduById = useMemo(
    () => (eduFile ? new Map(eduFile.complexes.map((c) => [c.id, c])) : null),
    [eduFile],
  );
  const eduCols = visibleEduColumns(eduSaved, eduPrefs);
  return (
    <div className="space-y-4 bg-surface p-4" data-testid="row-detail">
      <section>
        <h4 className="text-sm font-semibold text-ink">
          가격·교육 조건 맞는 단지 ({anyBandLabel(input.band as never)},{' '}
          {dep ? '필요한 내 돈 적은 순' : '추정 시세 낮은 순'})
        </h4>
        {eduFile && <EduColumnPicker prefs={eduPrefs} />}
        <ComplexList
          list={withJeonseN(input, dongComplexes(input, r.bjd_code))}
          band={input.band}
          mode={mode}
          edu={{ byId: eduById, cols: eduCols }}
        />
      </section>
      <DongEducationSection r={r} input={input} file={eduFile} />
      <RentRangeTable
        file={rentRanges}
        bjd={r.bjd_code}
        assetTypes={[input.assetType ?? 'apartment']}
      />
      {input.assetType !== 'officetel' && (
        <section data-testid="dong-jeonse-change">
          <h4 className="text-sm font-semibold text-ink">
            전세 3년 변동률{' '}
            <span className="rounded bg-white px-1 text-xs font-normal">과거 기록</span>
          </h4>
          <div className="text-sm text-ink-sub">
            {r.jeonse_change_3y.value === null
              ? JEONSE_CHANGE_NULL_TEXT
              : `${pct1(r.jeonse_change_3y.value)} (전세 거래 ${r.jeonse_change_3y.n}건)`}{' '}
            <TraceButton trace={r.trace.jeonse_change_3y} />
          </div>
          {dep && reverseJeonseNote(r.jeonse_change_3y.value) && (
            <p className="text-sm text-ink-sub" data-testid="reverse-jeonse-note">
              {reverseJeonseNote(r.jeonse_change_3y.value)}
            </p>
          )}
        </section>
      )}
      <section>
        <h4 className="text-sm font-semibold text-ink">계획·사업 고시</h4>
        {!gosi ? (
          <p className="text-sm text-ink-muted">데이터 없음</p>
        ) : (
          <div className="mt-2 space-y-2">
            {projects.length === 0 && (
              <p className="text-xs text-ink-sub" data-testid="no-open-deadline">
                {NO_OPEN_DEADLINE_TEXT}
              </p>
            )}
            {projects.map((p) => (
              <ProjectCard key={p.project_key} p={p} today={input.today} />
            ))}
            {items.length + sggItems.length === 0 && projects.length === 0 ? (
              <p className="text-sm text-ink-muted">이 동에 붙은 고시 항목이 없어요</p>
            ) : (
              <ul className="space-y-2">
                {[...items, ...sggItems].map((i) => (
                  <ItemLine key={i.item_key} i={i} gosi={gosi} />
                ))}
              </ul>
            )}
          </div>
        )}
      </section>
      <button
        type="button"
        onClick={() => onMap(r.bjd_code)}
        className="inline-flex items-center gap-2 rounded-control border border-primary/40 bg-white px-3 py-2 text-sm text-primary-ink hover:bg-primary-soft"
        data-testid="map-button"
      >
        <IconMap width={16} height={16} /> 지도에서 보기 · {r.dong_name} 단지 고르기
      </button>
    </div>
  );
}

function BandChips({
  value,
  onChange,
  officetel = false,
}: {
  value: string;
  onChange: (b: string) => void;
  officetel?: boolean;
}) {
  return (
    <Segmented
      label={officetel ? '오피스텔 면적(전용면적 기준)' : '평형대(전용면적 기준)'}
      options={(officetel ? OFFICETEL_BAND_CHIPS : REGION_BAND_CHIPS).map((c) => ({
        value: c.band as string,
        label: c.label,
      }))}
      value={value}
      onChange={onChange}
      testId={officetel ? 'officetel-band-chips' : 'band-chips'}
    />
  );
}

/** P12 A-4 유형 이름(둘이면 "아파트·오피스텔") */
const ASSET_VIEW_LABEL: Record<RegionsAssetView, string> = {
  apartment: '아파트',
  officetel: '오피스텔',
  both: '아파트·오피스텔',
};

/** 단지 목록에 전세 건수를 붙인다(오피스텔은 n을 반드시 함께 보여 준다) */
function withJeonseN(input: RegionsInput, list: ComplexMatch[]) {
  const rc = new Map(input.rents.map((r) => [`${r.complex_id}|${r.area_band}`, r.jeonse_n]));
  return list.map((c) => ({ ...c, jeonse_n: rc.get(`${c.complex_id}|${c.row.area_band}`) ?? 0 }));
}

export default function S12RegionsPage() {
  const view = useFundingView({ productKinds: ['mortgage', 'credit'] });
  // P32 E 단지 조건 비교(칩 바와 같은 계산, 결과는 lib/fitStore)
  useConditionCalc();
  const set = useAnalysisStore((s) => s.setSection);
  const rv = useAnalysisStore((s) => s.regions);
  const listing = useAnalysisStore((s) => s.listing);
  // P12 A-4 유형·활용 방식은 S01(listing)에서만 정한다. 이 화면에는 조건을 바꾸는 칩이 없다
  const assetView: RegionsAssetView = assetViewOf({ listing });
  const needOffi = assetView !== 'apartment';
  const rentRanges = gangnamLoaders.rentRanges.useData();
  const complexes = gangnamLoaders.complexes.useData();
  const estimates = gangnamLoaders.estimates.useData();
  const rents = gangnamLoaders.rentCompare.useData();
  const index = gangnamLoaders.index.useData();
  const gosi = gangnamLoaders.gosi.useData();
  const oComplexes = gangnamLoaders.officetelComplexes.useData(needOffi);
  const oEstimates = gangnamLoaders.officetelEstimates.useData(needOffi);
  const oRents = gangnamLoaders.officetelRentCompare.useData(needOffi);
  const eduFile = gangnamLoaders.complexEducation.useData();
  const [openRow, setOpenRow] = useState<string | null>(null);
  const navigate = useNavigate();
  const { model, rules, rates, indices, sections, asOf } = view;
  const today = useMemo(() => todaySeoul(), []);
  // P13 동 행 "지도에서 보기" → S13 동네 지도(URL에는 bjd만, lib/s13Model.ts)
  const goMap = (bjd: string) => {
    set('map', { bjd });
    navigate(s13Url({ bjd }));
  };

  const settled = (s: string) => s !== 'loading';
  const offiReady =
    !needOffi ||
    (oComplexes.status === 'ready' && oEstimates.status === 'ready' && settled(oRents.status));
  const ready =
    complexes.status === 'ready' &&
    estimates.status === 'ready' &&
    settled(rents.status) &&
    settled(index.status) &&
    settled(gosi.status) &&
    settled(eduFile.status) &&
    view.status !== 'loading' &&
    offiReady;

  const ctx = useMemo(
    () => (rules ? { rules, asOf, rates, indices } : null),
    [rules, asOf, rates, indices],
  );
  const input = useMemo(
    () =>
      ready && complexes.data && estimates.data
        ? buildRegionsInput({
            sections,
            model,
            ctx,
            complexes: complexes.data,
            estimates: estimates.data,
            rents: rents.data ?? null,
            index: index.data ?? null,
            gosi: gosi.data ?? null,
            today,
            education: eduFile.data ?? null,
          })
        : null,
    [
      ready,
      sections,
      model,
      ctx,
      complexes.data,
      estimates.data,
      rents.data,
      index.data,
      gosi.data,
      today,
      eduFile.data,
    ],
  );
  const offiInput = useMemo(
    () =>
      input && needOffi && oComplexes.data && oEstimates.data
        ? buildOfficetelRegionsInput({
            base: input,
            sections,
            model,
            ctx,
            complexes: oComplexes.data,
            estimates: oEstimates.data,
            rents: oRents.data ?? null,
          })
        : null,
    [input, needOffi, sections, model, ctx, oComplexes.data, oEstimates.data, oRents.data],
  );
  const cur = assetView === 'officetel' ? offiInput : input;
  const rows = useMemo(() => (cur ? computeRegions(cur) : []), [cur]);

  if (!input || (needOffi && !offiInput)) {
    return (
      <ScreenLayout id="S12">
        <LoadingNote
          error={
            complexes.error ??
            estimates.error ??
            view.error ??
            (needOffi ? (oComplexes.error ?? oEstimates.error) : undefined)
          }
        />
      </ScreenLayout>
    );
  }

  const isOffi = assetView === 'officetel';
  const both = assetView === 'both';
  const mode: DepositMode = input.mode ?? 'live';
  const dep = isDepositMode(mode);
  const sortKey: RegionSortKey = rv.sortKey ?? (dep ? 'funds_needed' : 'matches');
  const sortDir: SortDir = rv.sortDir ?? defaultSortDir(sortKey);
  const filters = { gosiOnly: rv.gosiOnly ?? false, matchesOnly: rv.matchesOnly ?? true };
  // P31 관심 동(조건 칩)이 있으면 그 동만(없으면 강남구 전체 — 지금과 같음)
  const interest = sections.conditions.dongs ?? [];
  const shown = sortRegions(filterRegions(rows, filters), sortKey, sortDir).filter(
    (r) => !interest.length || interest.includes(r.bjd_code),
  );
  const shownInput = cur ?? input;
  const limit = dep || isOffi ? (input.equityMan ?? null) : input.maxPriceMan;
  const eduEmpty = !both && limit !== null && educationEmptied(rows, shownInput);
  const empty = !both && limit !== null && noMatchesAnywhere(rows) && !eduEmpty;
  const wide = areaWideItems(gosi.data ?? null);
  const o = sections.opportunity;
  const s09 = getScreen('S09');
  const setBand = (band: string) =>
    // P31 평형대 칩: 조건 평형대(여러 개) 안이면 표 기준만 바꾸고, 밖이면 그 평형대 하나로 바꾼다
    isOffi
      ? set('regions', {
          officetelBand: band as never,
          ...(rv.officetelBands?.length && !(rv.officetelBands as string[]).includes(band) ? { officetelBands: undefined } : {}),
        })
      : set('regions', {
          band: band as RegionsInput['band'] as never,
          ...(rv.bands?.length && !(rv.bands as string[]).includes(band) ? { bands: undefined } : {}),
        });
  const hasLoan = !isOffi && !!model && (model.include.mortgage || model.include.credit);
  const flatNote = both ? null : requiredGFlatNote(rows, mode, hasLoan);
  const official = shownInput.officialConfirmed ?? false;
  const allProjects = gosi.data?.projects ?? [];
  const openTotal = allProjects
    .flatMap((p) => p.deadlines)
    .filter((d) => deadlineState(d, today) === 'open').length;
  const ascLabel =
    sortKey === 'name' ? '가나다 순' : sortKey === 'funds_needed' ? '적은 순' : '낮은 순';
  const descLabel =
    sortKey === 'name' ? '가나다 역순' : sortKey === 'funds_needed' ? '많은 순' : '높은 순';
  const showChange = !isOffi;
  const colCtx: ColumnContext = { mode, officetel: isOffi };
  const cols = visibleColumns(colCtx, rv.columns);
  const colCount = cols.length;
  const geRows = both ? [] : depositGeRows(shownInput);
  const jeonseN = new Map(
    shownInput.rents.map((x) => [`${x.complex_id}|${x.area_band}`, x.jeonse_n]),
  );
  const coverage = gosi.data
    ? (gosi.data.coverage ?? gosiCoverage(gosi.data, input.dongs.length))
    : null;
  const covLine = coverage ? gosiCoverageLine(coverage) : null;
  const dropNote = dep ? jeonseDropNote(index.data?.jeonse) : null;
  const bandLabel = anyBandLabel(shownInput.band as never);

  return (
    <ScreenLayout id="S12">
      <div className="space-y-6">
        <Card icon={<IconInfo />} title="지금 조건" testId="s12-conditions">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-control bg-surface px-4 py-3">
            <p className="text-sm font-medium text-ink" data-testid="s12-condition-line">
              <TermText
                text={[
                ASSET_VIEW_LABEL[assetView],
                USE_MODE_LABEL[mode],
                both
                  ? `${AREA_BAND_LABEL[input.band as keyof typeof AREA_BAND_LABEL]} · ${OFFICETEL_BAND_LABEL[(offiInput?.band ?? 'O2') as keyof typeof OFFICETEL_BAND_LABEL]}`
                  : bandLabel,
                limit === null
                  ? null
                  : `${dep || isOffi ? '보유 자산' : '최대 매입가'} ${manS(limit)}`,
              ]
                .filter(Boolean)
                .join(' · ')}
              />
            </p>
            <ChangeConditionsLink from="S12" label="조건 바꾸기" />
          </div>
          <EduConditionLine
            prefs={eduPrefsOf(sections)}
            status={
              eduFile.status === 'ready'
                ? 'ready'
                : eduFile.status === 'loading'
                  ? 'loading'
                  : 'error'
            }
          />
          <ChosenRefLine />
          {limit === null && (
            <p
              className="mb-3 rounded-control bg-warn-bg px-4 py-3 text-sm text-warn-text"
              data-testid="s12-funding-first"
            >
              {FUNDING_FIRST_S12}. 지금은 조건 필터 없이 보여 줘요.{' '}
              <Link to={s09.path} className="font-medium underline">
                {s09.navLabel}로 가기
              </Link>
            </p>
          )}
          <dl className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
            <div>
              <dt className="text-ink-muted">
                <TermText text={dep || isOffi ? '보유 자산(대출 없이)' : '최대 매입가(고른 대출 포함)'} />
              </dt>
              <dd className="font-semibold" data-testid="s12-max-price">
                {limit === null ? '자금 계획 전' : manS(limit)}
                {limit !== null && !(dep || isOffi) && (
                  <RuleMark rules={maxPurchaseRules(view.sections, view.model)} testId="s12-max-mark" />
                )}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">
                <TermText text={both ? '평형대·면적' : isOffi ? '면적 구간' : '평형대'} />
              </dt>
              <dd className="font-semibold">
                {both
                  ? `${AREA_BAND_LABEL[input.band as keyof typeof AREA_BAND_LABEL]} · ${OFFICETEL_BAND_LABEL[(offiInput?.band ?? 'O2') as keyof typeof OFFICETEL_BAND_LABEL]}`
                  : bandLabel}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">활용 방식</dt>
              <dd className="font-semibold" data-testid="s12-mode">
                {USE_MODE_LABEL[mode]}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">보유기간</dt>
              <dd className="font-semibold">{o.holdYears ?? DEFAULT_HOLD_YEARS}년</dd>
            </div>
          </dl>
          {dep && (
            <p className="mt-2 text-xs text-ink-sub" data-testid="s12-deposit-basis">
              조건 판정: 필요한 내 돈(추정 중심 − 받을 보증금, 단지×평형대마다) ≤ 보유 자산.{' '}
              {mode === 'wolse' && o.wolseDepositMan != null
                ? `월세 보증금은 직접 넣은 ${manS(o.wolseDepositMan)}를 써요.`
                : mode === 'jeonse'
                  ? '보증금은 단지×평형대 신규 전세 ㎡당 중앙값(전세 지수로 시점 보정)에 추정 대상 면적을 곱해 써요.'
                  : '보증금은 단지×평형대 신규 월세 보증금 중앙값을 써요.'}
            </p>
          )}
          <div className="mt-3 space-y-2">
            {!isOffi && (
              <BandChips
                value={input.band}
                onChange={(b) => set('regions', { band: b as never })}
              />
            )}
            {needOffi && offiInput && (
              <BandChips
                officetel
                value={offiInput.band}
                onChange={(b) => set('regions', { officetelBand: b as never })}
              />
            )}
          </div>
        </Card>

        {needOffi && <OfficetelNotes extra={[OFFICETEL_NO_LOAN_NOTE]} />}
        {dep && <DepositNotes />}
        {dropNote && (
          <p
            className="rounded-control bg-warn-bg px-4 py-3 text-sm text-warn-text"
            data-testid="jeonse-drop-note"
          >
            {dropNote}
          </p>
        )}

        {gosi.data ? (
          <div className="space-y-2">
            <details
              className="rounded-card border border-border bg-white px-5 py-3 text-sm"
              data-testid="area-wide"
            >
              <summary className="cursor-pointer text-ink">
                강남구 전체·서울시 전체에 적용되는 고시 {wide.length}건
              </summary>
              <ul className="mt-2 space-y-2">
                {wide.map((i) => (
                  <ItemLine key={i.item_key} i={i} gosi={gosi.data!} />
                ))}
              </ul>
            </details>
            <div className="rounded-card border border-border bg-white px-5 py-3 text-sm">
              {openTotal === 0 ? (
                <p className="text-ink-sub" data-testid="s12-no-open-deadline">
                  {NO_OPEN_DEADLINE_TEXT}
                  <span className="ml-1 text-xs text-ink-muted">({today} 기준)</span>
                </p>
              ) : (
                <DeadlineLines projects={allProjects} today={today} />
              )}
              {openTotal === 0 && (
                <PastDeadlines
                  list={allProjects.flatMap((p) =>
                    p.deadlines
                      .filter((d) => deadlineState(d, today) === 'ended')
                      .map((d) => ({ d, project: p.project_key })),
                  )}
                />
              )}
            </div>
          </div>
        ) : (
          <p className="text-sm text-ink-muted" data-testid="area-wide">
            계획·사업 고시: 데이터 없음
          </p>
        )}

        {both ? (
          <CombinedView
            apartment={input}
            officetel={offiInput!}
            rv={rv}
            onChange={(p) => set('regions', p)}
            dep={dep}
            mode={mode}
            rentRanges={rentRanges.data ?? null}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-4 text-sm">
              <label className="flex flex-col gap-1">
                <span className="text-ink-muted">정렬 기준</span>
                <select
                  value={sortKey}
                  onChange={(e) =>
                    set('regions', { sortKey: e.target.value as RegionSortKey, sortDir: undefined })
                  }
                  className="h-9 rounded-control border border-border bg-white px-2"
                  data-testid="sort-key"
                >
                  {REGION_SORT_KEYS.filter((k) => showChange || k !== 'change_3y').map((k) => (
                    <option key={k} value={k}>
                      {REGION_SORT_LABEL[k]}
                    </option>
                  ))}
                </select>
              </label>
              <Segmented
                label="정렬 방향"
                options={[
                  { value: 'desc', label: descLabel },
                  { value: 'asc', label: ascLabel },
                ]}
                value={sortDir}
                onChange={(v) => set('regions', { sortDir: v })}
                testId="sort-dir"
              />
              <Toggle
                id="f-gosi"
                label="계획·사업 고시가 있는 동만"
                checked={filters.gosiOnly}
                onChange={(v) => set('regions', { gosiOnly: v })}
              />
              <Toggle
                id="f-matches"
                label="가격·교육 조건 맞는 단지가 있는 동만"
                checked={filters.matchesOnly}
                onChange={(v) => set('regions', { matchesOnly: v })}
              />
              <Toggle
                id="f-grade"
                label="등급 A·B만 셈"
                checked={rv.gradeABOnly ?? false}
                onChange={(v) => set('regions', { gradeABOnly: v })}
              />
              <ColumnPicker
                ctx={colCtx}
                saved={rv.columns}
                onChange={(c) => set('regions', { columns: c })}
              />
            </div>

            {eduEmpty && <EducationEmpty rows={rows} prefs={eduPrefsOf(sections)} />}
            {empty && (
              <Card icon={<IconInfo />} title={NO_MATCH_TEXT} testId="s12-empty">
                <p className="text-sm text-ink-sub" data-testid="empty-sort-label">
                  {bandLabel}에서 {dep ? '필요한 내 돈 적은 순' : '추정 시세 낮은 순'}
                  으로 정렬한 5곳
                </p>
                <ul className="mt-2 divide-y divide-border text-sm" data-testid="lowest-complexes">
                  {lowestComplexes(shownInput).map((c) => (
                    <li key={c.complex_id} className="flex flex-wrap gap-x-3 py-1.5">
                      <span className="font-medium">{c.name}</span>
                      <span className="text-ink-muted">{dongName(shownInput, c.bjd_code)}</span>
                      <span>중심 {manS(c.row.mid_man!)}</span>
                      {dep && c.funds_needed !== null && c.funds_range && (
                        <span>
                          필요한 내 돈{' '}
                          {fundsRangeText(c.funds_needed, c.funds_range.low, c.funds_range.high)}
                        </span>
                      )}
                      <span className="text-warn-text">
                        {dep || isOffi ? '보유 자산' : '최대 매입가'}보다{' '}
                        {manS(Math.max(0, c.over_by ?? 0))} 많아요
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3">
                  <BandChips officetel={isOffi} value={shownInput.band} onChange={setBand} />
                </div>
              </Card>
            )}

            <div className="space-y-1">
              <p className="text-sm text-ink-sub" data-testid="coverage-line">
                <TermText text={coverageLine(rows, official)} />
              </p>
              {flatNote && (
                <p
                  className="rounded-control bg-surface px-3 py-2 text-sm text-ink-sub"
                  data-testid="required-g-flat"
                >
                  {flatNote}
                </p>
              )}
              <p className="text-sm text-ink-sub" data-testid="s12-fit-basis">
                단지 색(조건 비교)은 {anyBandLabel(shownInput.band as never)} 기준이에요 · {FIT_CHIP_COUNT_NOTE}
              </p>
              <p className="text-sm font-medium text-ink" data-testid="sort-label">
                {REGION_SORT_LABEL[sortKey]} 순으로 정렬 ·{' '}
                {sortDir === 'asc' ? ascLabel : descLabel}{' '}
                <span className="font-normal text-ink-muted">
                  (순위나 점수가 아니에요. {shown.length}/{rows.length}개 동)
                </span>
              </p>
              {sortKey === 'gosi' && covLine && (
                <p className="text-xs text-ink-muted" data-testid="gosi-sort-coverage">
                  {covLine}
                </p>
              )}
            </div>

            {covLine && (
              <p className="text-xs text-ink-muted" data-testid="gosi-head-note">
                계획·사업 고시 열: {covLine}
              </p>
            )}
            {/* 데스크톱 표(P11 A-4: 열 선택, 첫 열 고정, 숫자 열 오른쪽 정렬·단위는 열 머리) */}
            <div className="hidden overflow-x-auto rounded-card border border-border bg-white md:block">
              <table className="w-full min-w-[760px] text-left text-sm" data-testid="regions-table">
                <thead className="bg-surface text-xs text-ink-muted">
                  <tr>
                    {cols.map((id) => (
                      <th
                        key={id}
                        data-col={id}
                        className={`px-3 py-2 font-normal ${
                          id === 'dong' ? 'sticky left-0 z-10 bg-surface' : ''
                        } ${NUMERIC_COLUMNS.has(id) ? 'text-right' : ''}`}
                        data-testid={
                          id === 'funds'
                            ? 'funds-head'
                            : id === 'jeonse_change_3y'
                              ? 'jeonse-change-head'
                              : undefined
                        }
                      >
                        <ColumnHead id={id} isOffi={isOffi} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <Fragment key={r.bjd_code}>
                      <tr
                        className="border-t border-border align-top"
                        data-testid="region-row"
                        data-bjd={r.bjd_code}
                      >
                        {cols.map((id) => (
                          <td
                            key={id}
                            data-col={id}
                            className={`px-3 py-2 ${
                              id === 'dong' ? 'sticky left-0 z-10 bg-white' : ''
                            } ${NUMERIC_COLUMNS.has(id) ? 'whitespace-nowrap text-right' : ''}`}
                          >
                            <RegionCell
                              id={id}
                              r={r}
                              official={official}
                              limit={limit}
                              dep={dep}
                              mode={mode}
                              open={openRow === r.bjd_code}
                              onToggle={() =>
                                setOpenRow((x) => (x === r.bjd_code ? null : r.bjd_code))
                              }
                            />
                            {id === 'dong' && <FitDongCounts bjd={r.bjd_code} band={String(shownInput.band)} />}
                          </td>
                        ))}
                      </tr>
                      {openRow === r.bjd_code && (
                        <tr>
                          <td colSpan={colCount}>
                            <RowDetail
                              r={r}
                              input={shownInput}
                              gosi={gosi.data ?? null}
                              onMap={goMap}
                              rentRanges={rentRanges.data ?? null}
                              eduFile={eduFile.data ?? null}
                            />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>

            {/* 모바일 카드(고른 열만) */}
            <ul className="space-y-3 md:hidden" data-testid="regions-cards">
              {shown.map((r) => (
                <li key={r.bjd_code} className="rounded-card border border-border bg-white">
                  <button
                    type="button"
                    aria-expanded={openRow === r.bjd_code}
                    onClick={() => setOpenRow((x) => (x === r.bjd_code ? null : r.bjd_code))}
                    className="w-full px-4 pt-3 text-left text-base font-semibold text-primary-ink"
                  >
                    {r.dong_name}
                  </button>
                  <div className="px-4">
                    <FitDongCounts bjd={r.bjd_code} band={String(shownInput.band)} />
                  </div>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 px-4 pb-3 text-sm">
                    {cols
                      .filter((id) => id !== 'dong')
                      .map((id) => (
                        <Fragment key={id}>
                          <dt className="text-ink-muted">
                            {REGION_COLUMN_LABEL[id]}
                            {REGION_COLUMN_UNIT[id] ? `(${REGION_COLUMN_UNIT[id]})` : ''}
                          </dt>
                          <dd>
                            <RegionCell
                              id={id}
                              r={r}
                              official={official}
                              limit={limit}
                              dep={dep}
                              mode={mode}
                              open={openRow === r.bjd_code}
                              onToggle={() =>
                                setOpenRow((x) => (x === r.bjd_code ? null : r.bjd_code))
                              }
                            />
                          </dd>
                        </Fragment>
                      ))}
                  </dl>
                  {openRow === r.bjd_code && (
                    <RowDetail
                      r={r}
                      input={shownInput}
                      gosi={gosi.data ?? null}
                      onMap={goMap}
                      rentRanges={rentRanges.data ?? null}
                      eduFile={eduFile.data ?? null}
                    />
                  )}
                </li>
              ))}
            </ul>

            <DepositGeBundle rows={geRows} mode={mode} rents={jeonseN} />
          </>
        )}

        <InfoNote testId="s12-disclaimer" className="text-xs">
          <TermText text={S12_DISCLAIMER} />
          {covLine && (
            <span className="mt-1 block">
              <TermText text={covLine} />
            </span>
          )}
        </InfoNote>
      </div>
    </ScreenLayout>
  );
}

const ASSET_TYPE_TEXT: Record<AssetType, string> = { apartment: '아파트', officetel: '오피스텔' };

/** P11 A-4 표 셀 하나(열 id별) */
function RegionCell({
  id,
  r,
  official,
  limit,
  dep,
  mode,
  open,
  onToggle,
}: {
  id: RegionColumnId;
  r: RegionRow;
  official: boolean;
  limit: number | null;
  dep: boolean;
  mode: DepositMode;
  open: boolean;
  onToggle: () => void;
}) {
  switch (id) {
    case 'dong':
      return (
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          className="font-medium text-primary-ink underline"
        >
          {r.dong_name}
        </button>
      );
    case 'matches':
      return (
        <>
          <MatchesText r={r} officialConfirmed={official} unit="" withNoEstimate={false} />{' '}
          <TraceButton trace={r.trace.matches} />
        </>
      );
    case 'median_price':
      return <MetricCell m={r.median_price} fmt={manS} trace={r.trace.median_price} />;
    case 'funds':
      return <FundsCell r={r} limit={limit} />;
    case 'jeonse_ratio':
      return (
        <>
          <MetricCell
            m={r.jeonse_ratio}
            fmt={num2}
            trace={r.trace.jeonse_ratio}
            flags={r.flags.jeonse_ratio}
            testId="jeonse-ratio"
          />{' '}
          <JeonseBasisMark r={r} />
        </>
      );
    case 'conv_rate':
      return (
        <MetricCell
          m={r.conv_rate}
          fmt={num2}
          trace={r.trace.conv_rate}
          flags={r.flags.conv_rate}
        />
      );
    case 'change_3y':
      return <MetricCell m={r.change_3y} fmt={num1} trace={r.trace.change_3y} />;
    case 'jeonse_change_3y':
      return r.jeonse_change_3y.value === null ? (
        <span className="text-xs text-ink-muted" data-testid="jeonse-change">
          {JEONSE_CHANGE_NULL_TEXT}
        </span>
      ) : (
        <span data-testid="jeonse-change">
          <MetricCell m={r.jeonse_change_3y} fmt={num1} trace={r.trace.jeonse_change_3y} />
        </span>
      );
    case 'required_g':
      return <RequiredGCell r={r} dep={dep} mode={mode} bare />;
    case 'no_estimate':
      return r.matches.no_estimate === 0 ? (
        <span className="text-ink-muted">0</span>
      ) : (
        <NoEstimateText r={r} officialConfirmed={official} />
      );
    case 'coverage':
      return (
        <span data-testid="coverage-cell">
          {r.coverage.ratio === null ? '—' : Math.round(r.coverage.ratio * 100)}
          <span className="ml-1 text-xs text-ink-muted">
            ({r.coverage.estimated}/{r.coverage.rows})
          </span>
        </span>
      );
    case 'gosi':
      return <GosiText r={r} />;
  }
}

function ColumnHead({ id, isOffi }: { id: RegionColumnId; isOffi: boolean }) {
  const benchmark = useAnalysisStore((s) => s.opportunity.benchmark);
  const unit = REGION_COLUMN_UNIT[id];
  const label =
    id === 'matches'
      ? '가격·교육 조건 맞음(추정 중심, 괄호 하한 기준)'
      : id === 'funds'
        ? '필요한 내 돈(괄호 범위)'
        : id === 'change_3y'
          ? '3년 변동률'
          : REGION_COLUMN_LABEL[id];
  return (
    <>
      <TermText text={label} />
      {unit && <span className="ml-1 text-xs">({unit})</span>}
      {id === 'matches' && isOffi && (
        <span className="block text-xs" data-testid="grade-cap-head">
          신뢰도 {OFFICETEL_GRADE_HEAD}(공시가격 없음)
        </span>
      )}
      {(id === 'change_3y' || id === 'jeonse_change_3y') && (
        <>
          {' '}
          <span className="rounded bg-surface px-1 text-xs">과거 기록</span>
          {id === 'change_3y' && <span className="block text-xs">{PAST_RECORD_NOTE}</span>}
        </>
      )}
      {id === 'required_g' && (
        <span className="block text-xs" data-testid="required-g-head">
          <span className="font-medium" data-testid="required-g-basis">
            {benchmarkShortName(benchmark ?? DEFAULT_BENCHMARK)}
          </span>{' '}
          {REQUIRED_G_HEAD_NOTE} {REQUIRED_G_BASIS_TEXT}.
        </span>
      )}
    </>
  );
}

/**
 * P10 B-6 아파트·오피스텔(S01에서 유형 둘을 고름): 단지×평형대 행(유형 열 첫 열), 최대 200행, 필요한 내 돈 적은 순.
 * 유형끼리 합친 값은 없다. P12: 유형 필터는 두지 않는다(유형은 S01에서만 고른다). 동을 고르면 그 동 전월세 범위를 유형별로.
 */
function CombinedView({
  apartment,
  officetel,
  rv,
  onChange,
  dep,
  mode,
  rentRanges,
}: {
  apartment: RegionsInput;
  officetel: RegionsInput;
  rv: ReturnType<typeof useAnalysisStore.getState>['regions'];
  onChange: (p: Partial<ReturnType<typeof useAnalysisStore.getState>['regions']>) => void;
  dep: boolean;
  mode: DepositMode;
  rentRanges: RentRangesFile | null;
}) {
  const grade = rv.combinedGrade ?? 'all';
  const bjd = rv.combinedBjd ?? 'all';
  const res = combinedRows(
    { apartment, officetel },
    {
      types: ['apartment', 'officetel'],
      grade: grade === 'all' ? null : grade,
      bjd: bjd === 'all' ? null : bjd,
      matchesOnly: rv.matchesOnly ?? true,
    },
  );
  const sel = (
    label: string,
    value: string,
    opts: [string, string][],
    key: string,
    testId: string,
  ) => (
    <label className="flex flex-col gap-1">
      <span className="text-ink-muted">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange({ [key]: e.target.value } as never)}
        className="h-9 rounded-control border border-border bg-white px-2"
        data-testid={testId}
      >
        {opts.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
  const subtotal = (t: AssetType) => {
    const x = res.subtotals[t];
    return x.matches === null ? `${x.rows}행` : `가격·교육 조건 맞는 행 ${x.matches} / ${x.rows}행`;
  };
  const rowLimit = (r: AssetRowItem) =>
    (dep || r.asset_type === 'officetel' ? apartment.equityMan : apartment.maxPriceMan) ?? null;
  return (
    <div className="space-y-3" data-testid="combined-view">
      <div className="flex flex-wrap items-end gap-4 text-sm">
        {sel(
          '등급',
          grade,
          [
            ['all', '모두'],
            ['A', 'A'],
            ['B', 'B'],
            ['C', 'C'],
          ],
          'combinedGrade',
          'combined-grade',
        )}
        {sel(
          '동',
          bjd,
          [
            ['all', '모두'],
            ...apartment.dongs.map((d) => [d.bjd_code, d.dong_name] as [string, string]),
          ],
          'combinedBjd',
          'combined-bjd',
        )}
        <Toggle
          id="f-matches-combined"
          label="가격·교육 조건 맞는 행만"
          checked={rv.matchesOnly ?? true}
          onChange={(v) => onChange({ matchesOnly: v })}
        />
      </div>
      {bjd !== 'all' && (
        <div className="rounded-card border border-border bg-surface p-4">
          <RentRangeTable
            file={rentRanges}
            bjd={bjd}
            assetTypes={['apartment', 'officetel']}
            title={`${apartment.dongs.find((d) => d.bjd_code === bjd)?.dong_name ?? ''} 전월세 범위`}
          />
        </div>
      )}
      <p className="text-sm text-ink-sub" data-testid="combined-subtotals">
        아파트 {subtotal('apartment')} · 오피스텔 {subtotal('officetel')}
        <span className="ml-1 text-xs text-ink-muted">
          (유형마다 따로 센 값이에요. 두 유형을 더한 값은 만들지 않아요. 필요한 내 돈 적은 순(중심값
          기준), 최대 {COMBINED_ROW_LIMIT}행)
        </span>
      </p>
      <div className="overflow-x-auto rounded-card border border-border bg-white">
        <table className="w-full text-left text-sm" data-testid="combined-table">
          <thead className="bg-surface text-xs text-ink-muted">
            <tr>
              <th className="px-3 py-2 font-normal">유형</th>
              <th className="px-3 py-2 font-normal">단지</th>
              <th className="px-3 py-2 font-normal">동</th>
              <th className="px-3 py-2 font-normal">평형대·면적</th>
              <th className="px-3 py-2 font-normal">추정 중심(범위)</th>
              <th className="px-3 py-2 font-normal">
                신뢰도 <span className="text-xs">(오피스텔 {OFFICETEL_GRADE_HEAD})</span>
              </th>
              {dep && <th className="px-3 py-2 font-normal">받을 보증금</th>}
              <th className="px-3 py-2 font-normal">필요한 내 돈(범위)</th>
              <th className="px-3 py-2 font-normal">조건</th>
              <th className="px-3 py-2 font-normal">조건 비교</th>
              <th className="px-3 py-2 font-normal">{BUILT_YEAR_HEAD}</th>
              <th className="px-3 py-2 font-normal">
                <span className="sr-only">지도</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {res.rows.map((r) => {
              const lim = rowLimit(r);
              return (
                <tr
                  key={`${r.asset_type}-${r.complex_id}-${r.row.area_band}`}
                  className="border-t border-border align-top"
                  data-testid="combined-row"
                  data-type={r.asset_type}
                >
                  <td className="px-3 py-2">{ASSET_TYPE_TEXT[r.asset_type]}</td>
                  <td className="sticky left-0 bg-white px-3 py-2 font-medium">
                    {r.name}
                    {isJibunOnlyDisplay(r.name) && (
                      <span className="block text-xs font-normal text-warn-text">
                        {JIBUN_ONLY_NOTE}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2">{r.dong_name}</td>
                  <td className="px-3 py-2">{anyBandLabel(r.row.area_band as never)}</td>
                  <td className="px-3 py-2">
                    {manS(r.row.mid_man!)}{' '}
                    <span className="text-xs text-ink-muted">
                      ({formatRange(r.row.low_man!, r.row.high_man!)})
                    </span>
                    <NumMark kind="est-range" k={`${r.complex_id}|${r.row.area_band}`} lo={r.row.low_man} hi={r.row.high_man} complex={r.complex_id} area={r.row.area_band} />
                  </td>
                  <td className="px-3 py-2">
                    {r.row.grade}
                    {r.row.grade === 'C' && (
                      <span className="block text-xs text-warn-text">{GRADE_C_NOTE}</span>
                    )}
                  </td>
                  {dep && (
                    <td className="px-3 py-2">
                      {r.deposit_man === null ? '보증금 자료 없음' : manS(r.deposit_man)}
                    </td>
                  )}
                  <td className="px-3 py-2">
                    {r.funds_sort === null || !r.funds_range
                      ? '—'
                      : fundsRangeText(r.funds_sort, r.funds_range.low, r.funds_range.high)}
                    {dep && <NumMark kind="funds" k={`${r.complex_id}|${r.row.area_band}`} lo={r.funds_sort} />}
                    {lim !== null && r.funds_range && r.funds_range.high > lim && dep && (
                      <span className="block text-xs text-warn-text">{OVER_HIGH_NOTE}</span>
                    )}
                    {dep && (
                      <span className="block">
                        <DepositNear ratio={r.deposit_ratio} />
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {r.matches === null ? '—' : r.matches ? '맞음' : '넘음'}
                    {r.asset_type === 'apartment' && !dep && (
                      <span className="block text-xs text-ink-muted">고른 대출 포함</span>
                    )}
                    {r.asset_type === 'officetel' && (
                      <span className="block text-xs text-ink-muted">대출 반영 안 됨</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <FitCell complexId={r.complex_id} band={String(r.row.area_band)} />
                  </td>
                  <td className="px-3 py-2">
                    <BuiltYearCell complexId={r.complex_id} />
                  </td>
                  <td className="px-3 py-2">
                    <FavoriteStar
                      size="sm"
                      input={{
                        kind: favoriteKindOf(r.complex_id),
                        id: r.complex_id,
                        bjd_code: r.bjd_code,
                        area_band: String(r.row.area_band),
                      }}
                      name={r.name}
                    />
                    <MapLink bjd={r.bjd_code} complexId={r.complex_id} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {dep && (
        <DepositGeBundle
          rows={res.deposit_ge}
          mode={mode}
          rents={
            new Map(
              [...apartment.rents, ...officetel.rents].map((x) => [
                `${x.complex_id}|${x.area_band}`,
                x.jeonse_n,
              ]),
            )
          }
        />
      )}
    </div>
  );
}

function dongName(input: RegionsInput, bjd: string): string {
  return input.dongs.find((d) => d.bjd_code === bjd)?.dong_name ?? '';
}

/** P15 B-4 S12는 최대 매입가 기준을 그대로 쓰고, S09에서 고른 대출은 참고로만 한 줄 */
function ChosenRefLine() {
  const c = useAnalysisStore((s) => s.funding.chosen ?? null);
  if (!c) return null;
  return (
    <p className="mb-3 text-xs text-ink-muted" data-testid="s12-chosen-ref">
      참고: S09에서 고른 대출 {manS(c.mortgage + c.credit)}(담보 {manS(c.mortgage)}·신용{' '}
      {manS(c.credit)}), 검토 가격 {manS(c.price)}. 지역 목록 조건은 최대 매입가 기준 그대로예요.
    </p>
  );
}
