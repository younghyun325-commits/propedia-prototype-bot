import { Fragment, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, InfoNote, Segmented, Toggle } from '../../components/form';
import { IconInfo, IconMap } from '../../components/Icons';
import TraceButton from '../../components/TraceButton';
import { gangnamLoaders } from '../../data/loadGangnam';
import { TIER_CLASS_LABEL, type GosiFile, type GosiItem, type GosiProject } from '../../data/gosi';
import { AREA_BAND_LABEL } from '../../engine/areaBand';
import {
  REGION_LOW_N,
  REGION_SORT_KEYS,
  REGION_SORT_LABEL,
  areaWideItems,
  computeRegions,
  dongComplexes,
  dongItems,
  dongProjects,
  filterRegions,
  lowestComplexes,
  noMatchesAnywhere,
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
import { formatRange } from '../../lib/estimateView';
import { formatManShort } from '../../lib/money';
import { DEFAULT_HOLD_YEARS } from '../../lib/opportunityModel';
import { REGION_BAND_CHIPS, buildRegionsInput } from '../../lib/regionsModel';
import { useFundingView } from '../../lib/useFundingModel';
import { getScreen } from '../../screens';
import { useAnalysisStore } from '../../store/analysis';
import { useSearchDialog } from '../../store/searchDialog';
import ScreenLayout, { LoadingNote } from './ScreenLayout';

const USE_LABEL = { live: '실거주', jeonse: '전세', wolse: '월세' } as const;
export const S12_DISCLAIMER =
  '추정 시세는 실거래 기반 추정치이며, 계획·사업 고시는 공개된 고시 원문을 정리한 것이에요. 사업 일정·결과는 바뀔 수 있어요.';
export const FUNDING_FIRST_S12 = '자금 계획을 먼저 해 주세요';
export const NO_MATCH_TEXT = '지금 조건으로 살 수 있는 단지가 없어요';

const pct2 = (r: number) => `${(r * 100).toFixed(2)}%`;
const pct1 = (r: number) => `${r >= 0 ? '+' : '−'}${Math.abs(r).toFixed(1)}%`;
const manS = (n: number) => formatManShort(n);

function requiredGText(r: RequiredG): string {
  switch (r.status) {
    case 'ok':
      return r.value === null ? '계산 안 함(손익분기 0 이하)' : `연 ${pct2(r.value)}`;
    case 'over_max':
      return '최대 매입가를 넘음';
    case 'no_price':
      return '—';
    case 'no_funding':
      return '자금 계획 전';
    case 'pending':
      return '확인 전 규칙';
    case 'missing':
      return `입력 필요(${r.missing.join(', ')})`;
  }
}

/** 숫자 + 근거 버튼. 자료 수가 적으면(n < 3) 흐리게 "자료 적음" */
function MetricCell({
  m,
  fmt,
  trace,
  testId,
}: {
  m: Metric;
  fmt: (v: number) => string;
  trace: Trace;
  testId?: string;
}) {
  const low = m.value !== null && m.n < REGION_LOW_N;
  return (
    <span className="inline-flex flex-wrap items-center gap-1" data-testid={testId}>
      <span className={low ? 'text-ink-muted opacity-60' : ''} data-low={low || undefined}>
        {m.value === null ? '—' : fmt(m.value)}
        {m.value !== null && <span className="ml-1 text-xs text-ink-muted">n {m.n}</span>}
      </span>
      {low && <span className="text-xs text-ink-muted">자료 적음</span>}
      <TraceButton trace={trace} />
    </span>
  );
}

function MatchesText({ r }: { r: RegionRow }) {
  const m = r.matches;
  if (m.mid_basis === null) return <>추정 {m.estimated}개</>;
  return (
    <>
      {m.mid_basis}개 <span className="text-xs text-ink-muted">(하한 기준 {m.low_basis})</span>
    </>
  );
}

function GosiText({ r }: { r: RegionRow }) {
  const g = r.gosi;
  if (g.count === 0) return <span className="text-ink-muted">없음</span>;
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
  return (
    <li
      className="rounded-control border border-border bg-white p-3 text-sm"
      data-testid="gosi-item"
    >
      <p className="font-medium text-ink">
        {i.title}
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
      <blockquote className="mt-1 border-l-2 border-border pl-2 text-xs text-ink-sub">
        “{i.evidence}”
      </blockquote>
      <p className="mt-1 text-xs text-ink-muted">
        {doc?.short_title ?? doc?.title ?? i.doc_id}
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

function ProjectCard({ p, builtOn }: { p: GosiProject; builtOn: string }) {
  const open = p.deadlines.filter((d) => d.status === 'open');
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
      <p className="mt-1 text-xs text-ink-sub">
        {open.length
          ? open.map((d) => `진행 중 기한: ${d.title} ~${d.due_on}`).join(' · ')
          : '진행 중 기한 없음'}{' '}
        <span className="text-ink-muted">({builtOn} 데이터 빌드 기준)</span>
      </p>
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

function ComplexList({ list, band }: { list: ComplexMatch[]; band: RegionsInput['band'] }) {
  const openDialog = useSearchDialog((s) => s.openDialog);
  const gosi = gangnamLoaders.gosi.useData();
  const linked = new Set((gosi.data?.complex_links ?? []).map((l) => l.complex_id));
  if (!list.length) return <p className="text-sm text-ink-muted">조건 맞는 단지가 없어요</p>;
  return (
    <ul className="divide-y divide-border text-sm" data-testid="dong-complexes">
      {list.map((c) => (
        <li key={c.complex_id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
          <button
            type="button"
            className="font-medium text-primary-ink underline"
            onClick={() => openDialog('s12', { complexId: c.complex_id, band })}
          >
            {c.name}
          </button>
          <span className="text-ink-muted">{AREA_BAND_LABEL[c.row.area_band]}</span>
          <span>중심 {manS(c.row.mid_man!)}</span>
          <span className="text-ink-sub">범위 {formatRange(c.row.low_man!, c.row.high_man!)}</span>
          <span className="rounded border border-border px-1.5 text-xs">신뢰도 {c.row.grade}</span>
          <span className="text-ink-sub">
            전세가율 {c.jeonse_ratio === null ? '—' : pct2(c.jeonse_ratio)}
          </span>
          {linked.has(c.complex_id) && (
            <span className="rounded bg-primary-soft px-1.5 text-xs text-primary-ink">
              관련 사업 있음
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

function RowDetail({
  r,
  input,
  gosi,
}: {
  r: RegionRow;
  input: RegionsInput;
  gosi: GosiFile | null;
}) {
  const items = gosi ? dongItems(gosi, r.bjd_code) : [];
  const sggItems = gosi
    ? gosi.items.filter(
        (i) =>
          i.tier === 'applies' && i.scope_basis === 'sgg_all' && i.bjd_codes.includes(r.bjd_code),
      )
    : [];
  const projects = gosi ? dongProjects(gosi, r.bjd_code) : [];
  return (
    <div className="space-y-4 bg-surface p-4" data-testid="row-detail">
      <section>
        <h4 className="text-sm font-semibold text-ink">
          조건 맞는 단지 ({AREA_BAND_LABEL[input.band]}, 추정 시세 낮은 순)
        </h4>
        <ComplexList list={dongComplexes(input, r.bjd_code)} band={input.band} />
      </section>
      <section>
        <h4 className="text-sm font-semibold text-ink">계획·사업 고시</h4>
        {!gosi ? (
          <p className="text-sm text-ink-muted">데이터 없음</p>
        ) : projects.length + items.length + sggItems.length === 0 ? (
          <p className="text-sm text-ink-muted">이 동에 붙은 고시 항목이 없어요</p>
        ) : (
          <div className="mt-2 space-y-2">
            {projects.map((p) => (
              <ProjectCard key={p.project_key} p={p} builtOn={gosi.built_on} />
            ))}
            <ul className="space-y-2">
              {[...items, ...sggItems].map((i) => (
                <ItemLine key={i.item_key} i={i} gosi={gosi} />
              ))}
            </ul>
          </div>
        )}
      </section>
      <button
        type="button"
        disabled
        aria-disabled="true"
        className="inline-flex cursor-not-allowed items-center gap-2 rounded-control border border-border bg-white px-3 py-2 text-sm text-ink-muted"
        data-testid="map-button"
      >
        <IconMap width={16} height={16} /> 지도에서 보기 · 준비 중
      </button>
    </div>
  );
}

function BandChips({
  value,
  onChange,
}: {
  value: RegionsInput['band'];
  onChange: (b: RegionsInput['band']) => void;
}) {
  return (
    <Segmented
      label="평형대(전용면적 기준)"
      options={REGION_BAND_CHIPS.map((c) => ({ value: c.band, label: c.label }))}
      value={value}
      onChange={onChange}
      testId="band-chips"
    />
  );
}

export default function S12RegionsPage() {
  const view = useFundingView({ productKinds: ['mortgage', 'credit'] });
  const set = useAnalysisStore((s) => s.setSection);
  const rv = useAnalysisStore((s) => s.regions);
  const complexes = gangnamLoaders.complexes.useData();
  const estimates = gangnamLoaders.estimates.useData();
  const rents = gangnamLoaders.rentCompare.useData();
  const index = gangnamLoaders.index.useData();
  const gosi = gangnamLoaders.gosi.useData();
  const [openRow, setOpenRow] = useState<string | null>(null);
  const { model, rules, rates, sections, asOf } = view;

  const settled = (s: string) => s !== 'loading';
  const ready =
    complexes.status === 'ready' &&
    estimates.status === 'ready' &&
    settled(rents.status) &&
    settled(index.status) &&
    settled(gosi.status) &&
    view.status !== 'loading';

  const input = useMemo(
    () =>
      ready && complexes.data && estimates.data
        ? buildRegionsInput({
            sections,
            model,
            ctx: rules ? { rules, asOf, rates } : null,
            complexes: complexes.data,
            estimates: estimates.data,
            rents: rents.data ?? null,
            index: index.data ?? null,
            gosi: gosi.data ?? null,
          })
        : null,
    [
      ready,
      sections,
      model,
      rules,
      asOf,
      rates,
      complexes.data,
      estimates.data,
      rents.data,
      index.data,
      gosi.data,
    ],
  );
  const rows = useMemo(() => (input ? computeRegions(input) : []), [input]);

  if (!input) {
    return (
      <ScreenLayout id="S12">
        <LoadingNote error={complexes.error ?? estimates.error ?? view.error} />
      </ScreenLayout>
    );
  }

  const sortKey: RegionSortKey = rv.sortKey ?? 'matches';
  const sortDir: SortDir = rv.sortDir ?? (sortKey === 'name' ? 'asc' : 'desc');
  const filters = { gosiOnly: rv.gosiOnly ?? false, matchesOnly: rv.matchesOnly ?? true };
  const shown = sortRegions(filterRegions(rows, filters), sortKey, sortDir);
  const empty = input.maxPriceMan !== null && noMatchesAnywhere(rows);
  const wide = areaWideItems(gosi.data ?? null);
  const o = sections.opportunity;
  const s09 = getScreen('S09');
  const setBand = (band: RegionsInput['band']) => set('regions', { band });

  return (
    <ScreenLayout id="S12">
      <div className="space-y-6">
        <Card icon={<IconInfo />} title="지금 조건" testId="s12-conditions">
          {input.maxPriceMan === null && (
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
              <dt className="text-ink-muted">최대 매입가(고른 대출 포함)</dt>
              <dd className="font-semibold" data-testid="s12-max-price">
                {input.maxPriceMan === null ? '자금 계획 전' : manS(input.maxPriceMan)}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">평형대</dt>
              <dd className="font-semibold">{AREA_BAND_LABEL[input.band]}</dd>
            </div>
            <div>
              <dt className="text-ink-muted">활용 방식</dt>
              <dd className="font-semibold">{USE_LABEL[o.use ?? 'live']}</dd>
            </div>
            <div>
              <dt className="text-ink-muted">보유기간</dt>
              <dd className="font-semibold">{o.holdYears ?? DEFAULT_HOLD_YEARS}년</dd>
            </div>
          </dl>
          <div className="mt-3">
            <BandChips value={input.band} onChange={setBand} />
          </div>
        </Card>

        {gosi.data ? (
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
        ) : (
          <p className="text-sm text-ink-muted" data-testid="area-wide">
            계획·사업 고시: 데이터 없음
          </p>
        )}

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
              {REGION_SORT_KEYS.map((k) => (
                <option key={k} value={k}>
                  {REGION_SORT_LABEL[k]}
                </option>
              ))}
            </select>
          </label>
          <Segmented
            label="정렬 방향"
            options={[
              { value: 'desc', label: sortKey === 'name' ? '가나다 역순' : '높은 순' },
              { value: 'asc', label: sortKey === 'name' ? '가나다 순' : '낮은 순' },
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
            label="조건 맞는 단지가 있는 동만"
            checked={filters.matchesOnly}
            onChange={(v) => set('regions', { matchesOnly: v })}
          />
          <Toggle
            id="f-grade"
            label="등급 A·B만 셈"
            checked={rv.gradeABOnly ?? false}
            onChange={(v) => set('regions', { gradeABOnly: v })}
          />
        </div>

        {empty && (
          <Card icon={<IconInfo />} title={NO_MATCH_TEXT} testId="s12-empty">
            <p className="text-sm text-ink-sub" data-testid="empty-sort-label">
              {AREA_BAND_LABEL[input.band]}에서 추정 시세 낮은 순으로 정렬한 5곳
            </p>
            <ul className="mt-2 divide-y divide-border text-sm" data-testid="lowest-complexes">
              {lowestComplexes(input).map((c) => (
                <li key={c.complex_id} className="flex flex-wrap gap-x-3 py-1.5">
                  <span className="font-medium">{c.name}</span>
                  <span className="text-ink-muted">{dongName(input, c.bjd_code)}</span>
                  <span>중심 {manS(c.row.mid_man!)}</span>
                  <span className="text-warn-text">
                    최대 매입가보다 {manS(Math.max(0, c.over_by ?? 0))} 많아요
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-3">
              <BandChips value={input.band} onChange={setBand} />
            </div>
          </Card>
        )}

        <p className="text-sm font-medium text-ink" data-testid="sort-label">
          {REGION_SORT_LABEL[sortKey]} 순으로 정렬 ·{' '}
          {sortKey === 'name'
            ? sortDir === 'asc'
              ? '가나다 순'
              : '가나다 역순'
            : sortDir === 'desc'
              ? '높은 순'
              : '낮은 순'}{' '}
          <span className="font-normal text-ink-muted">
            (순위나 점수가 아니에요. {shown.length}/{rows.length}개 동)
          </span>
        </p>

        {/* 데스크톱 표 */}
        <div className="hidden overflow-x-auto rounded-card border border-border bg-white md:block">
          <table className="w-full text-left text-sm" data-testid="regions-table">
            <thead className="bg-surface text-xs text-ink-muted">
              <tr>
                <th className="px-3 py-2 font-normal">동</th>
                <th className="px-3 py-2 font-normal">조건 맞는 단지(중심 기준, 괄호 하한 기준)</th>
                <th className="px-3 py-2 font-normal">추정 시세 중앙값</th>
                <th className="px-3 py-2 font-normal">전세가율</th>
                <th className="px-3 py-2 font-normal">전환율</th>
                <th className="px-3 py-2 font-normal">
                  3년 변동률 <span className="rounded bg-surface px-1 text-[11px]">과거 기록</span>
                </th>
                <th className="px-3 py-2 font-normal">필요 연 상승률</th>
                <th className="px-3 py-2 font-normal">계획·사업 고시</th>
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
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        aria-expanded={openRow === r.bjd_code}
                        onClick={() => setOpenRow((x) => (x === r.bjd_code ? null : r.bjd_code))}
                        className="font-medium text-primary-ink underline"
                      >
                        {r.dong_name}
                      </button>
                    </td>
                    <td className="px-3 py-2">
                      <MatchesText r={r} /> <TraceButton trace={r.trace.matches} />
                    </td>
                    <td className="px-3 py-2">
                      <MetricCell m={r.median_price} fmt={manS} trace={r.trace.median_price} />
                    </td>
                    <td className="px-3 py-2">
                      <MetricCell m={r.jeonse_ratio} fmt={pct2} trace={r.trace.jeonse_ratio} />
                    </td>
                    <td className="px-3 py-2">
                      <MetricCell m={r.conv_rate} fmt={pct2} trace={r.trace.conv_rate} />
                    </td>
                    <td className="px-3 py-2">
                      <MetricCell m={r.change_3y} fmt={pct1} trace={r.trace.change_3y} />
                    </td>
                    <td className="px-3 py-2" data-testid="required-g">
                      {requiredGText(r.required_g)}{' '}
                      {r.required_g.status === 'ok' && <TraceButton trace={r.required_g.trace} />}
                    </td>
                    <td className="px-3 py-2">
                      <GosiText r={r} />
                    </td>
                  </tr>
                  {openRow === r.bjd_code && (
                    <tr>
                      <td colSpan={8}>
                        <RowDetail r={r} input={input} gosi={gosi.data ?? null} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>

        {/* 모바일 카드 */}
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
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 px-4 pb-3 text-sm">
                <dt className="text-ink-muted">조건 맞는 단지</dt>
                <dd>
                  <MatchesText r={r} />
                </dd>
                <dt className="text-ink-muted">추정 시세 중앙값</dt>
                <dd>
                  <MetricCell m={r.median_price} fmt={manS} trace={r.trace.median_price} />
                </dd>
                <dt className="text-ink-muted">전세가율</dt>
                <dd>
                  <MetricCell m={r.jeonse_ratio} fmt={pct2} trace={r.trace.jeonse_ratio} />
                </dd>
                <dt className="text-ink-muted">전환율</dt>
                <dd>
                  <MetricCell m={r.conv_rate} fmt={pct2} trace={r.trace.conv_rate} />
                </dd>
                <dt className="text-ink-muted">3년 변동률(과거 기록)</dt>
                <dd>
                  <MetricCell m={r.change_3y} fmt={pct1} trace={r.trace.change_3y} />
                </dd>
                <dt className="text-ink-muted">필요 연 상승률</dt>
                <dd>{requiredGText(r.required_g)}</dd>
                <dt className="text-ink-muted">계획·사업 고시</dt>
                <dd>
                  <GosiText r={r} />
                </dd>
              </dl>
              {openRow === r.bjd_code && <RowDetail r={r} input={input} gosi={gosi.data ?? null} />}
            </li>
          ))}
        </ul>

        <InfoNote testId="s12-disclaimer" className="text-xs">
          {S12_DISCLAIMER}
        </InfoNote>
      </div>
    </ScreenLayout>
  );
}

function dongName(input: RegionsInput, bjd: string): string {
  return input.dongs.find((d) => d.bjd_code === bjd)?.dong_name ?? '';
}
