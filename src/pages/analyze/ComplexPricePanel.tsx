import { useState } from 'react';
import NumMark from '../../components/NumMark';
import { gangnamLoaders } from '../../data/loadGangnam';
import { OFFICETEL_BAND_LABEL, anyBandLabel } from '../../engine/areaBand';
import OfficetelNotes from '../../components/OfficetelNotes';
import { OFFICETEL_NO_LOAN_NOTE } from '../../lib/officetelNotes';
import { FLOOR_BANDS, FLOOR_BAND_LABEL, METHOD_LABEL, monthLabel } from '../../engine/estimate';
import {
  CALIBRATED_RANGE_NOTE,
  GRADE_C_NOTE,
  NO_ESTIMATE_NOTE,
  floorCautionNote,
  floorPatch,
  formatRange,
  priceSourceChip,
} from '../../lib/estimateView';
import { formatManShort } from '../../lib/money';
import { occurrenceKeys, tradeKeyBase } from '../../lib/rowKeys';
import { useAnalysisStore } from '../../store/analysis';
import { focusRing } from '../../components/form/styles';
import TermText from '../../components/TermText';

const pctOfLog = (e: number) =>
  `${e >= 0 ? '+' : '−'}${Math.abs((Math.exp(e) - 1) * 100).toFixed(1)}%`;

/** S06 주택 시세 칸 아래: 고른 단지가 오피스텔이면 오피스텔 패널, 아니면 아파트 패널 */
export default function ComplexPricePanel() {
  const sel = useAnalysisStore((s) => s.mortgage.selectedComplex ?? null);
  if (!sel) return null;
  return sel.assetType === 'officetel' ? <OfficetelPricePanel /> : <ApartmentPricePanel />;
}

/** P10 B-6 오피스텔: 추정 칩·범위·근거(비교 사례), 고지 문구. 층 보정·실거래 목록 없음 */
function OfficetelPricePanel() {
  const mi = useAnalysisStore((s) => s.mortgage);
  const sel = mi.selectedComplex!;
  const est = gangnamLoaders.officetelEstimates.useData();
  const [open, setOpen] = useState(false);
  const row =
    est.data?.rows.find((r) => r.complex_id === sel.complexId && r.area_band === sel.band) ?? null;
  const src = mi.priceSource ?? null;
  return (
    <div className="space-y-3" data-testid="complex-price-panel">
      <div className="rounded-card bg-surface px-4 py-3 text-sm">
        <p className="text-ink">
          <span className="font-medium">{sel.name}</span> · 오피스텔 ·{' '}
          {OFFICETEL_BAND_LABEL[sel.band as keyof typeof OFFICETEL_BAND_LABEL] ?? sel.band}
        </p>
        {src && (
          <p className="mt-2 flex flex-wrap items-center gap-2">
            <span
              data-testid="price-source-chip"
              className="inline-flex items-center rounded border border-primary-border bg-white px-2 py-0.5 text-xs text-primary-ink"
            >
              {priceSourceChip(src)}
            </span>
            {src.kind === 'estimate' && src.grade === 'C' && (
              <span className="text-xs text-warn-text">{GRADE_C_NOTE}</span>
            )}
          </p>
        )}
        {(!row || row.mid_man === null) && (
          <p className="mt-2 text-warn-text">{NO_ESTIMATE_NOTE}</p>
        )}
        {src?.kind === 'estimate' && (
          <p className="mt-1 text-ink-sub" data-testid="estimate-range">
            범위 {formatRange(src.lowMan, src.highMan)}
            <NumMark kind="est-range" k={`${sel.complexId}|${sel.band}`} lo={src.lowMan} hi={src.highMan} complex={sel.complexId} area={sel.band} />
          </p>
        )}
        {row && row.mid_man !== null && (
          <>
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpen((o) => !o)}
              className="mt-1 text-xs text-primary-ink underline"
            >
              근거 보기
            </button>
            {open && (
              <div
                className="mt-2 space-y-2 rounded-control border border-border bg-white p-3 text-xs"
                data-testid="estimate-basis"
              >
                <p>
                  비교 사례 {row.n_comps}건 · 대상 전용 {row.target_area_m2}㎡ ·{' '}
                  {est.data ? `${monthLabel(est.data.base_month)} 기준 시점 보정` : ''}
                </p>
                <ul className="list-disc pl-4 text-ink-sub">
                  {row.reasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
                <ul className="space-y-0.5">
                  {row.comps.map((c, i, all) => (
                    <li key={occurrenceKeys(all, tradeKeyBase)[i]}>
                      {c.contract_date} · 전용 {c.area_m2.toFixed(1)}㎡ · {c.floor}층 ·{' '}
                      {formatManShort(c.price_man)} → 보정 {formatManShort(c.adj_price_man)}
                    </li>
                  ))}
                </ul>
                <p className="text-ink-muted">
                  출처: 국토교통부 오피스텔 매매 실거래가(신고 기준, 해제·직거래 제외).
                </p>
              </div>
            )}
          </>
        )}
      </div>
      <OfficetelNotes testId="s06-officetel-notes" extra={[OFFICETEL_NO_LOAN_NOTE]} />
    </div>
  );
}

function ApartmentPricePanel() {
  const mi = useAnalysisStore((s) => s.mortgage);
  const set = useAnalysisStore((s) => s.setSection);
  const sel = mi.selectedComplex ?? null;
  const est = gangnamLoaders.estimates.useData(!!sel);
  const trades = gangnamLoaders.trades.useData(!!sel);
  const [open, setOpen] = useState(false);
  const [floorText, setFloorText] = useState<string | null>(null);
  if (!sel) return null;
  const estData = est.status === 'ready' ? est.data : null;
  const cfg = estData?.config ?? null;
  const fx = estData?.floor_effects ?? null;
  const floorShown = floorText ?? (mi.unitFloor != null ? String(mi.unitFloor) : '');
  const src = mi.priceSource ?? null;
  const row =
    est.data?.rows.find((r) => r.complex_id === sel.complexId && r.area_band === sel.band) ?? null;
  const recent = (
    trades.data?.groups.find((g) => g.id === sel.complexId && g.band === sel.band)?.trades ?? []
  ).slice(0, 5);
  const noEstimate = src?.kind === 'no_estimate' || (row !== null && row.mid_man === null);
  const floorCaution =
    src?.kind === 'estimate'
      ? floorCautionNote(mi.unitFloor, row?.top_floor ?? null, estData)
      : null;

  return (
    <div className="rounded-card bg-surface px-4 py-3 text-sm" data-testid="complex-price-panel">
      <p className="text-ink">
        <span className="font-medium">{sel.name}</span> · {anyBandLabel(sel.band)}
      </p>
      {src && (
        <p className="mt-2 flex flex-wrap items-center gap-2">
          <span
            data-testid="price-source-chip"
            className="inline-flex items-center rounded border border-primary-border bg-white px-2 py-0.5 text-xs text-primary-ink"
          >
            {priceSourceChip(src)}
          </span>
          {src.kind === 'estimate' && src.grade === 'C' && (
            <span className="text-xs text-warn-text">{GRADE_C_NOTE}</span>
          )}
          {floorCaution && (
            <span className="text-xs text-warn-text" data-testid="floor-caution">
              {floorCaution}
            </span>
          )}
        </p>
      )}
      {noEstimate && <p className="mt-2 text-warn-text">{NO_ESTIMATE_NOTE}</p>}
      {src?.kind === 'estimate' && (
        <>
          <p className="mt-1 text-ink-sub" data-testid="estimate-range">
            범위 {formatRange(src.lowMan, src.highMan)}
            <NumMark kind="est-range" k={`${sel.complexId}|${sel.band}`} lo={src.lowMan} hi={src.highMan} complex={sel.complexId} area={sel.band} />
          </p>
          {row?.range_basis === 'calibrated' && (
            <p className="text-xs text-ink-muted" data-testid="range-note">
              {CALIBRATED_RANGE_NOTE}
            </p>
          )}
        </>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label htmlFor="unit-floor" className="text-xs text-ink-sub">
          층(선택)
        </label>
        <input
          id="unit-floor"
          type="text"
          inputMode="numeric"
          value={floorShown}
          placeholder="비우면 중간층 기준"
          onChange={(e) => {
            const t = e.target.value.replace(/[^\d]/g, '').slice(0, 3);
            setFloorText(t);
            const n = t === '' ? null : Number(t);
            if (n === null || n >= 1) set('mortgage', floorPatch(mi, n, estData));
          }}
          onBlur={() => setFloorText(null)}
          className={`h-8 w-36 rounded-control border border-border bg-white px-2 text-sm ${focusRing}`}
        />
        {cfg && !cfg.floor && (
          <span className="text-xs text-ink-muted">
            층 보정을 쓰지 않는 설정이라 중간층과 같아요
          </span>
        )}
      </div>
      {row && row.mid_man !== null && (
        <>
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            className="mt-1 text-xs text-primary-ink underline"
          >
            근거 보기
          </button>
          {open && (
            <div
              className="mt-2 space-y-2 rounded-control border border-border bg-white p-3 text-xs"
              data-testid="estimate-basis"
            >
              <p>
                {METHOD_LABEL[row.primary_method!]} · 비교 사례 {row.n_comps}건 · 대상 전용{' '}
                {row.target_area_m2}㎡ ·{' '}
                {est.data ? `${monthLabel(est.data.base_month)} 기준 시점 보정` : ''}
              </p>
              <ul className="list-disc pl-4 text-ink-sub">
                {row.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
              {cfg && (
                <div data-testid="estimate-config">
                  <p>
                    최근 거래 가중:{' '}
                    {cfg.half_life === null ? '가중 없음' : `반감기 ${cfg.half_life}개월`} · 층 보정{' '}
                    {cfg.floor ? '씀' : '안 씀'}
                    {row.top_floor
                      ? ` · 최고층 ${row.top_floor}층(${row.floor_basis === 'kapt' ? 'K-apt' : '거래 최대 층'})`
                      : ' · 최고층 모름'}
                  </p>
                  {cfg.floor && fx && (
                    <table className="mt-1 w-full text-left" data-testid="floor-effects">
                      <caption className="sr-only">층 보정 계수</caption>
                      <thead className="text-ink-muted">
                        <tr>
                          <th className="font-normal">층 구간</th>
                          <th className="font-normal">중간층 대비</th>
                        </tr>
                      </thead>
                      <tbody>
                        {FLOOR_BANDS.map((b) => (
                          <tr key={b}>
                            <td>{FLOOR_BAND_LABEL[b]}</td>
                            <td>{pctOfLog(fx[b])}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
              {row.comps.length > 0 && (
                <table className="w-full text-left">
                  <caption className="sr-only">비교 사례</caption>
                  <thead className="text-ink-muted">
                    <tr>
                      <th className="font-normal">계약일</th>
                      <th className="font-normal">전용</th>
                      <th className="font-normal">층</th>
                      <th className="font-normal">신고가</th>
                      <th className="font-normal">시점 보정가</th>
                    </tr>
                  </thead>
                  <tbody>
                    {row.comps.map((c, i, all) => (
                      <tr key={occurrenceKeys(all, tradeKeyBase)[i]}>
                        <td>{c.contract_date}</td>
                        <td>{c.area_m2.toFixed(1)}㎡</td>
                        <td>{c.floor}층</td>
                        <td>{formatManShort(c.price_man)}</td>
                        <td>{formatManShort(c.adj_price_man)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <p className="text-ink-muted">
                출처: 국토교통부 아파트 매매 실거래가(신고 기준, 해제·직거래 제외). 추정 시세는
                범위로 보는 참고값이에요.
              </p>
            </div>
          )}
        </>
      )}
      {recent.length > 0 && (
        <div className="mt-3">
          <p className="text-xs text-ink-muted">
            <TermText text="최근 실거래(눌러서 그 가격으로 채우기)" />
          </p>
          <ul className="mt-1 space-y-1">
            {recent.map((t, i, all) => (
              <li key={occurrenceKeys(all, tradeKeyBase)[i]}>
                <button
                  type="button"
                  onClick={() =>
                    set('mortgage', {
                      priceMan: t.price_man,
                      priceSource: { kind: 'trade', contractDate: t.contract_date },
                    })
                  }
                  className="w-full rounded-control border border-border bg-white px-3 py-1.5 text-left text-xs hover:border-primary-border"
                >
                  {t.contract_date} · 전용 {t.area_m2}㎡ · {t.floor}층 ·{' '}
                  {formatManShort(t.price_man)}
                  {t.deal_type.trim() === '직거래' ? ' · 직거래' : ''}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
