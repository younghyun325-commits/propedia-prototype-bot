/**
 * P44 D-2 단지 카드 '평형 정보' 펼친 내용(지연 묶음 — 섹션을 처음 펼칠 때 받는다, D102).
 *  1. 거래된 전용면적(최근 36개월): 줄마다 "전용 84.97㎡ · 30평대 / 매매 n · 전월세 m · 마지막 YYYY.MM", 처음 7줄 + 더 보기
 *     (거래가 없으면 한 줄 안내만)
 *  2. 전용면적별 세대수(K-apt 단지만): kapt.check(D104)에 따라 네 구간 + 안내 / 접힘 + [자료 그대로 보기] / 한 줄(+ 합 불일치)
 *  3. 공급면적: 건축물대장 자료가 들어오면(지금은 늘 안내 한 줄)
 *  4. "평형대는 전용면적 기준이에요."
 * 색·별·순위 표시는 쓰지 않는다. 줄의 이름·숫자·'내 평형대' 표시는 목록 데이터(data-role="name")라 글자 예산에서 뺀다.
 * 사전 용어는 TermText로(첫 등장만 쉬운 설명, P29 E).
 */
import { useState } from 'react';
import ListRow from '../dash/ListRow';
import TermText from '../TermText';
import { AREA_ROWS_VISIBLE, KAPT_BUCKETS } from '../../config/areaInfo';
import { AREA_BAND_LABEL, type AreaBand } from '../../engine/areaBand';
import { complexAreasLoader } from '../../data/loadComplexAreas';
import { floorplansLoader } from '../../data/loadFloorplans';
import { MEDIA_COPY, floorplanSource, floorplansForArea, type FloorplansFile } from '../../domain/media';
import SourceCard from '../media/SourceCard';
import type { ComplexAreasFile, KaptAreas } from '../../data/complexAreas';
import {
  AREA_INFO_COPY as C,
  areaRowCounts,
  areaRowLast,
  areaRowName,
  householdsText,
  kaptSourceLine,
  tradeSourceLine,
} from '../../lib/areaInfoCopy';

/** [다시 시도] = 로더를 비우고 안쪽을 새로 그린다(key) — 처음 펼칠 때 한 번만 받는다 */
export default function AreaInfoBody({ complexId, myBands }: { complexId: string; myBands: readonly AreaBand[] }) {
  const [attempt, setAttempt] = useState(0);
  return (
    <AreaInfoLoaded
      key={attempt}
      complexId={complexId}
      myBands={myBands}
      onRetry={() => {
        complexAreasLoader.reset();
        setAttempt((n) => n + 1);
      }}
    />
  );
}

function AreaInfoLoaded({ complexId, myBands, onRetry }: { complexId: string; myBands: readonly AreaBand[]; onRetry: () => void }) {
  const state = complexAreasLoader.useData();
  if (state.status === 'loading')
    return (
      <p className="text-ink-muted" role="status" data-testid="area-info-loading">
        {C.loading}
      </p>
    );
  if (state.status === 'error')
    return (
      <div className="space-y-1" data-testid="area-info-error">
        <p className="text-ink-muted" role="status">
          {C.loadFail}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="rounded-control border border-border px-2 py-1 text-xs hover:bg-white"
          data-testid="area-info-retry"
        >
          {C.retry}
        </button>
      </div>
    );
  return <AreaInfoView file={state.data} complexId={complexId} myBands={myBands} />;
}

/**
 * P44R D104 전용면적별 세대수: kapt.check에 따라 보여 주는 방식만 바꾼다(값은 늘 자료 그대로).
 *  match = 네 줄 · unchecked = 네 줄 + 안내 · mismatch = 안내 + [자료 그대로 보기](기본 접힘, 펼침은 저장 안 함) · empty = 한 줄
 */
function KaptSection({ kapt, source }: { kapt: KaptAreas; source: { before: string; data: string } }) {
  const [showRaw, setShowRaw] = useState(false);
  const check = kapt.check;
  const rowsVisible = check === 'match' || check === 'unchecked' || (check === 'mismatch' && showRaw);
  return (
    <section data-testid="area-info-kapt" data-kapt-check={check} className="grid gap-1">
      <h4 className="font-semibold">
        <TermText text={C.kaptHead} />
      </h4>
      {check === 'empty' && (
        <p className="text-ink-muted" data-testid="area-kapt-empty">
          <TermText text={C.kaptEmpty} />
        </p>
      )}
      {check === 'mismatch' && (
        <>
          <p className="text-ink-muted" data-testid="area-kapt-bucket-mismatch">
            <TermText text={C.kaptBucketMismatch} />
          </p>
          <button
            type="button"
            onClick={() => setShowRaw((v) => !v)}
            aria-expanded={showRaw}
            aria-controls="area-kapt-raw"
            className="justify-self-start text-xs text-brand-indigo underline"
            data-testid="area-kapt-show-raw"
          >
            {showRaw ? C.less : C.kaptShowRaw}
          </button>
        </>
      )}
      {rowsVisible && (
        <div id={check === 'mismatch' ? 'area-kapt-raw' : undefined} className="grid gap-1">
          <ul data-role="name">
            {KAPT_BUCKETS.map((b) => (
              <li key={b.key} className="flex justify-between tabular-nums" data-testid={`area-kapt-${b.key}`}>
                <span>{b.label}</span>
                <span>{householdsText(kapt[b.key])}</span>
              </li>
            ))}
          </ul>
          {check === 'mismatch' ? (
            <p className="text-ink-muted" data-testid="area-kapt-raw-note">
              <TermText text={C.kaptRawNote} />
            </p>
          ) : (
            <p className="text-ink-muted">
              <TermText text={C.kaptNote} />
            </p>
          )}
          {check === 'unchecked' && (
            <p className="text-ink-muted" data-testid="area-kapt-unchecked">
              <TermText text={C.kaptUnchecked} />
            </p>
          )}
        </div>
      )}
      {kapt.sum_mismatch && (
        <p className="text-ink-muted" data-testid="area-kapt-mismatch">
          <TermText text={C.kaptMismatch} />
        </p>
      )}
      <p className="text-ink-muted" data-testid="area-info-kapt-source">
        <TermText text={source.before} />
        <span data-role="name">{source.data}</span>
      </p>
    </section>
  );
}

/** P57 5-4 평형 줄 하나의 [평면도] 버튼 → 그 자리 아래 출처 카드. 평면도 자료(complex-floorplans.json)는 '평형 정보'를 펼칠 때 한 번 받는다 */
function FloorplanRow({ complexId, m2 }: { complexId: string; m2: number }) {
  const st = floorplansLoader.useData();
  const [open, setOpen] = useState(false);
  const list = st.status === 'ready' ? floorplansForArea(st.data as FloorplansFile, complexId, m2) : [];
  if (!list.length) return null;
  const id = `floorplan-${complexId}-${m2}`.replace(/[^a-zA-Z0-9-]/g, '-');
  return (
    <div className="mt-0.5 flex flex-col items-end gap-1" data-testid="area-floorplan">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className="rounded-control border border-border px-1.5 py-0.5 text-xs text-brand-indigo hover:bg-white"
        data-testid="area-floorplan-button"
      >
        {MEDIA_COPY.floorplan}
      </button>
      {open && (
        <div id={id} className="w-full space-y-1" data-testid="area-floorplan-cards">
          {list.map((f) => (
            <SourceCard key={f.source_url} src={floorplanSource(f)} image={f.image} testId="area-floorplan-card" />
          ))}
        </div>
      )}
    </div>
  );
}

function AreaInfoView({ file, complexId, myBands }: { file: ComplexAreasFile; complexId: string; myBands: readonly AreaBand[] }) {
  const [showAll, setShowAll] = useState(false);
  const e = file.complexes[complexId];
  const my = new Set<string>(myBands);
  const kaptSrc = file.sources.find((s) => s.title.includes('공동주택 기본 정보')) ?? null;
  const ts = tradeSourceLine(file.period);
  const ks = kaptSourceLine(kaptSrc?.fetched_at ?? null);
  const rows = e?.areas ?? [];
  const shown = showAll ? rows : rows.slice(0, AREA_ROWS_VISIBLE);

  return (
    <div className="space-y-2 text-xs" data-testid="area-info-body" data-text-budget="area-info">
      {!e ? (
        <p className="text-ink-muted" data-testid="area-info-empty">
          <TermText text={C.empty} />
        </p>
      ) : (
        <>
          {!rows.length ? (
            <p className="text-ink-muted" data-testid="area-info-no-trades">
              <TermText text={C.noTrades} />
            </p>
          ) : (
            <section data-testid="area-info-trades" className="grid gap-1">
              <h4 className="font-semibold">
                <TermText text={C.tradedHead} />
              </h4>
              <ul>
                {shown.map((r) => (
                  <li key={r.m2} data-testid="area-row" data-band={r.band} data-my={my.has(r.band) ? '1' : '0'}>
                    <ListRow
                      title={areaRowName(r)}
                      sub={<span data-role="name">{AREA_BAND_LABEL[r.band]}</span>}
                      meta={
                        <span data-role="name" className="flex flex-col items-end">
                          <span>
                            <TermText text={areaRowCounts(r)} />
                          </span>
                          <span>
                            {areaRowLast(r)}
                            {my.has(r.band) && (
                              <span className="ml-1 font-semibold text-ink" data-testid="area-my-band">
                                {/* P48 섹션이 맨 위로 올라오면 이 글이 화면 첫 '평형대'일 수 있다 — 첫 등장 규칙(P29)에 맡긴다 */}
                                <TermText text={C.myBand} />
                              </span>
                            )}
                          </span>
                        </span>
                      }
                    />
                    {/* P57 5-4 그 면적의 평면도 기록이 있을 때만 [평면도](빈 버튼 없음) */}
                    <FloorplanRow complexId={complexId} m2={r.m2} />
                  </li>
                ))}
              </ul>
              {rows.length > AREA_ROWS_VISIBLE && (
                <button
                  type="button"
                  onClick={() => setShowAll((v) => !v)}
                  aria-expanded={showAll}
                  className="justify-self-start text-xs text-brand-indigo underline"
                  data-testid="area-info-more"
                >
                  {showAll ? (
                    C.less
                  ) : (
                    <>
                      {C.more} <span data-role="name">({rows.length - AREA_ROWS_VISIBLE})</span>
                    </>
                  )}
                </button>
              )}
              <p className="text-ink-muted" data-testid="area-info-trade-source">
                <TermText text={ts.before} />
                <span data-role="name">{ts.data}</span>
                <TermText text={ts.after} />
              </p>
            </section>
          )}
          {e.kapt && <KaptSection kapt={e.kapt} source={ks} />}
        </>
      )}
      {file.supply.status !== 'available' && (
        <p className="text-ink-muted" data-testid="area-info-supply">
          <TermText text={C.supplyPending} />
        </p>
      )}
      <p className="text-ink-muted" data-testid="area-info-basis">
        <TermText text={`${C.basisBefore}${C.basisTerm}${C.basisAfter}`} />
      </p>
    </div>
  );
}
