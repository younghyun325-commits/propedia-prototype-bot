/**
 * P11 B-4 S13 지도 대시보드 연결(흐름의 마지막 화면). 단지를 고르면 대시보드가 새 탭으로 열린다.
 * 넘기는 정보는 지번 주소 1개뿐이다(MapLink → dashboardUrl). 대시보드 상태를 미리 확인하지 않는다(네트워크 요청 없음).
 * 점수·순위 없음: "조건 맞음" 칩 하나만 붙이고, 조건 맞는 단지를 위에 둔 뒤 이름 순.
 */
import { useMemo } from 'react';
import { Card, InfoNote } from '../../components/form';
import { IconInfo, IconMap, IconShield } from '../../components/Icons';
import MapLink from '../../components/MapLink';
import { gangnamLoaders } from '../../data/loadGangnam';
import { deadlineState, type GosiFile } from '../../data/gosi';
import { anyBandLabel, type AssetType } from '../../engine/areaBand';
import { isDepositMode } from '../../engine/regions';
import { dongItems, dongProjects, type RegionsInput } from '../../engine/regions';
import type { Place } from '../../engine/placeAddress';
import { PLACE_BASIS_TEXT } from '../../engine/placeAddress';
import { todaySeoul, USE_MODE_LABEL } from '../../lib/depositNotes';
import { formatManShort } from '../../lib/money';
import { JIBUN_ONLY_NOTE, isJibunOnlyDisplay } from '../../lib/officetelNotes';
import { usePlaceLookup } from '../../lib/placeView';
import { buildOfficetelRegionsInput, buildRegionsInput } from '../../lib/regionsModel';
import { useFundingView } from '../../lib/useFundingModel';
import { assetViewOf, useAnalysisStore, type RegionsAssetView } from '../../store/analysis';
import ScreenLayout, { LoadingNote } from './ScreenLayout';
import {
  S13_INTRO,
  S13_MATCH_CHIP,
  S13_NOT_SENT,
  S13_PICK_DONG,
  S13_PINNED_TITLE,
  S13_RETRY_NOTE,
  S13_SENT,
  s13Rows,
  type S13Row,
} from '../../lib/s13Model';

const ASSET_TEXT: Record<AssetType, string> = { apartment: '아파트', officetel: '오피스텔' };

function AddressText({ place }: { place: Place }) {
  return place.address === null ? (
    <span className="text-xs text-ink-muted">주소 없음</span>
  ) : (
    <span className="text-xs text-ink-sub" data-testid="sent-address">
      {place.address}
      <span className="ml-1 text-ink-muted">({PLACE_BASIS_TEXT[place.basis]})</span>
    </span>
  );
}

function RowsTable({ rows }: { rows: S13Row[] }) {
  if (!rows.length) return <p className="text-sm text-ink-muted">이 동에 단지 자료가 없어요</p>;
  return (
    <div className="overflow-x-auto rounded-card border border-border bg-white">
      <table className="w-full text-left text-sm" data-testid="s13-table">
        <thead className="bg-surface text-xs text-ink-muted">
          <tr>
            <th className="px-3 py-2 font-normal">단지</th>
            <th className="px-3 py-2 font-normal">유형</th>
            <th className="px-3 py-2 font-normal">평형대·면적</th>
            <th className="px-3 py-2 text-right font-normal">추정 중심</th>
            <th className="px-3 py-2 font-normal">신뢰도</th>
            <th className="px-3 py-2 font-normal">연결된 사업</th>
            <th className="px-3 py-2 font-normal">넘길 지번 주소</th>
            <th className="px-3 py-2 font-normal">
              <span className="sr-only">지도</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={`${r.asset_type}-${r.complex_id}`}
              className="border-t border-border align-top"
              data-testid="s13-row"
              data-match={r.matches || undefined}
            >
              <td className="px-3 py-2 font-medium">
                {r.name}
                {r.matches && (
                  <span
                    className="ml-2 rounded bg-primary-soft px-1.5 text-xs font-normal text-primary-ink"
                    data-testid="match-chip"
                  >
                    {S13_MATCH_CHIP}
                  </span>
                )}
                {isJibunOnlyDisplay(r.name) && (
                  <span className="block text-xs font-normal text-warn-text">
                    {JIBUN_ONLY_NOTE}
                  </span>
                )}
              </td>
              <td className="px-3 py-2">{ASSET_TEXT[r.asset_type]}</td>
              <td className="px-3 py-2">{anyBandLabel(r.band as never)}</td>
              <td className="px-3 py-2 text-right">
                {r.mid_man === null ? '—' : formatManShort(r.mid_man)}
              </td>
              <td className="px-3 py-2">{r.grade ?? '추정 없음'}</td>
              <td className="px-3 py-2 text-xs">
                {r.projects.length ? (
                  r.projects.join(', ')
                ) : (
                  <span className="text-ink-muted">—</span>
                )}
              </td>
              <td className="px-3 py-2">
                <AddressText place={r.place} />
              </td>
              <td className="px-3 py-2">
                <MapLink place={r.place} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DongSummary({ gosi, bjd, today }: { gosi: GosiFile | null; bjd: string; today: string }) {
  if (!gosi) return <p className="text-sm text-ink-muted">계획·사업 고시: 데이터 없음</p>;
  const items = dongItems(gosi, bjd);
  const projects = dongProjects(gosi, bjd);
  const dls = projects.flatMap((p) => p.deadlines);
  const st = { open: 0, upcoming: 0, ended: 0 };
  for (const d of dls) st[deadlineState(d, today)]++;
  return (
    <div className="text-sm text-ink-sub" data-testid="s13-dong-summary">
      {items.length + projects.length === 0 ? (
        <p>이 동에 붙은 계획·사업 고시 자료가 없어요(자료 없음).</p>
      ) : (
        <>
          <p>
            고시 항목 {items.length}건 · 사업 {projects.length}건
            {projects.length > 0 &&
              ` (${projects.map((p) => `${p.name} ${p.stage_label ?? p.sub_stage_code}`).join(', ')})`}
          </p>
          <p className="text-xs">
            기한: 진행 중 {st.open} · 시작 전 {st.upcoming} · 지난 {st.ended} ({today} 기준)
          </p>
        </>
      )}
      <p className="mt-1 text-xs text-ink-muted">
        같은 내용을 대시보드에서 더 자세히 볼 수 있어요.
      </p>
    </div>
  );
}

export default function S13MapPage() {
  const view = useFundingView({ productKinds: ['mortgage', 'credit'] });
  const set = useAnalysisStore((s) => s.setSection);
  const rv = useAnalysisStore((s) => s.regions);
  const listing = useAnalysisStore((s) => s.listing);
  const sel = useAnalysisStore((s) => s.mortgage.selectedComplex ?? null);
  // P12 A-4 S12와 같은 조건(S01 listing)을 읽는다
  const assetView: RegionsAssetView = assetViewOf({ listing });
  const needOffi = assetView !== 'apartment' || sel?.assetType === 'officetel';
  const complexes = gangnamLoaders.complexes.useData();
  const estimates = gangnamLoaders.estimates.useData();
  const rents = gangnamLoaders.rentCompare.useData();
  const index = gangnamLoaders.index.useData();
  const gosi = gangnamLoaders.gosi.useData();
  const oComplexes = gangnamLoaders.officetelComplexes.useData(needOffi);
  const oEstimates = gangnamLoaders.officetelEstimates.useData(needOffi);
  const oRents = gangnamLoaders.officetelRentCompare.useData(needOffi);
  const places = usePlaceLookup(needOffi);
  const { model, rules, rates, sections, asOf } = view;
  const today = useMemo(() => todaySeoul(), []);
  const settled = (s: string) => s !== 'loading';
  const ready =
    complexes.status === 'ready' &&
    estimates.status === 'ready' &&
    settled(rents.status) &&
    settled(index.status) &&
    settled(gosi.status) &&
    view.status !== 'loading' &&
    (!needOffi ||
      (oComplexes.status === 'ready' && oEstimates.status === 'ready' && settled(oRents.status)));
  const ctx = useMemo(() => (rules ? { rules, asOf, rates } : null), [rules, asOf, rates]);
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

  const intro = (
    <Card icon={<IconMap />} title="지도 대시보드 연결" testId="s13-intro">
      <ul className="space-y-1 text-sm text-ink-sub">
        {S13_INTRO.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      <div
        className="mt-4 rounded-control border border-primary/30 bg-primary-softer px-4 py-3 text-sm"
        data-testid="s13-sent-box"
      >
        <p className="flex items-center gap-1.5 font-medium text-ink">
          <IconShield width={16} height={16} className="text-primary" /> {S13_SENT}
        </p>
        <p className="mt-1 text-ink-sub">{S13_NOT_SENT}</p>
      </div>
    </Card>
  );

  if (!input || (needOffi && !offiInput)) {
    return (
      <ScreenLayout id="S13">
        <div className="space-y-6">
          {intro}
          <LoadingNote
            error={
              complexes.error ??
              estimates.error ??
              view.error ??
              (needOffi ? (oComplexes.error ?? oEstimates.error) : undefined)
            }
          />
        </div>
      </ScreenLayout>
    );
  }

  const bjd = rv.mapBjd && input.dongs.some((d) => d.bjd_code === rv.mapBjd) ? rv.mapBjd : null;
  const parts: RegionsInput[] =
    assetView === 'both' ? [input, offiInput!] : assetView === 'officetel' ? [offiInput!] : [input];
  const rows = bjd ? parts.flatMap((p) => s13Rows(p, bjd, places, gosi.data ?? null)) : [];
  if (assetView === 'both')
    rows.sort(
      (a, b) =>
        Number(b.matches) - Number(a.matches) ||
        Number(b.mid_man !== null) - Number(a.mid_man !== null) ||
        a.name.localeCompare(b.name, 'ko'),
    );
  const mode = input.mode ?? 'live';
  const pinnedPlace = sel ? places(sel.complexId) : null;
  const dongName = bjd ? input.dongs.find((d) => d.bjd_code === bjd)?.dong_name : null;

  return (
    <ScreenLayout id="S13">
      <div className="space-y-6">
        {intro}

        {sel && pinnedPlace && (
          <Card icon={<IconInfo />} title={S13_PINNED_TITLE} testId="s13-pinned">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              <span className="font-medium">{sel.name}</span>
              <span className="text-ink-muted">
                {sel.assetType === 'officetel' ? '오피스텔' : '아파트'} · {anyBandLabel(sel.band)}
              </span>
              <AddressText place={pinnedPlace} />
              <MapLink place={pinnedPlace} size="md" />
            </div>
          </Card>
        )}

        <Card icon={<IconInfo />} title="동 고르기" testId="s13-dongs">
          <p className="mb-3 text-sm text-ink-sub">
            지금 조건:{' '}
            {assetView === 'both'
              ? '아파트·오피스텔'
              : assetView === 'officetel'
                ? '오피스텔'
                : '아파트'}{' '}
            · {parts.map((p) => anyBandLabel(p.band as never)).join(' · ')} · {USE_MODE_LABEL[mode]}
            {isDepositMode(mode) ? ' (조건 판정은 S12와 같아요)' : ''}
          </p>
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="법정동"
            data-testid="s13-dong-chips"
          >
            {input.dongs.map((d) => (
              <button
                key={d.bjd_code}
                type="button"
                aria-pressed={bjd === d.bjd_code}
                onClick={() => set('regions', { mapBjd: d.bjd_code })}
                className={`rounded-full border px-3 py-1.5 text-sm ${
                  bjd === d.bjd_code
                    ? 'border-primary bg-primary-soft font-medium text-primary-ink'
                    : 'border-border bg-white text-ink-sub hover:bg-surface'
                }`}
              >
                {d.dong_name}
              </button>
            ))}
          </div>
          {!bjd && <p className="mt-3 text-sm text-ink-muted">{S13_PICK_DONG}</p>}
        </Card>

        {bjd && (
          <section className="space-y-3" data-testid="s13-dong">
            <h3 className="text-base font-semibold text-ink">{dongName} 단지</h3>
            <DongSummary gosi={gosi.data ?? null} bjd={bjd} today={today} />
            <RowsTable rows={rows} />
          </section>
        )}

        <InfoNote testId="s13-retry" className="text-xs">
          {S13_RETRY_NOTE}
        </InfoNote>
      </div>
    </ScreenLayout>
  );
}
