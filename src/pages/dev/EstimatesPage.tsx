import { Fragment, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { gangnamLoaders } from '../../data/loadGangnam';
import type { EstimateRow, IndexMonth } from '../../data/estimates';
import { AREA_BAND_LABEL } from '../../engine/areaBand';
import { FLOOR_BAND_LABEL, METHOD_LABEL, configLabel } from '../../engine/estimate';
import { formatRange } from '../../lib/estimateView';
import { formatManShort } from '../../lib/money';

/**
 * 개발용: 아파트 추정 시세 확인 화면(/dev/estimates). 사이드바에 넣지 않는다.
 * 백테스트 요약은 개발·미리보기 서버만 /data/dev/price-backtest.json으로 준다(운영 빌드에 없음).
 */

const BACKTEST_URL = '/data/dev/price-backtest.json';
const SELECTION_LOG_URL = '/data/dev/estimate-selection-log.json';

/** P8 A-1 evals/estimate_selection_log.json 한 항목 */
interface SelectionLogEntry {
  run_at: string;
  base_month: string;
  windows: { train_end: string; validation: string[]; evaluation: string[] };
  scores: Record<string, number | null>;
  chosen: string;
  reason: string;
}

/** P8 A-5: rolling 등급별 평균 오차(치우침). 보정은 하지 않고 보기만 한다 */
function BiasTable({ r }: { r: ModeResult }) {
  return (
    <table className="mt-1 text-sm" data-testid="bias-table">
      <thead className="text-ink-muted">
        <tr>
          <th className="pr-3 text-left font-normal">구분</th>
          <th className="pr-3 text-left font-normal">건수</th>
          <th className="pr-3 text-left font-normal">평균 오차(추정 ÷ 실제 − 1)</th>
        </tr>
      </thead>
      <tbody>
        {[
          ['전체', r.overall] as const,
          ...Object.entries(r.by_grade).map(([k, m]) => [`등급 ${k}`, m] as const),
        ].map(([k, m]) => (
          <tr key={k}>
            <td className="pr-3">{k}</td>
            <td className="pr-3">{m.n}</td>
            <td className="pr-3">
              {m.mean_error === null
                ? '—'
                : `${m.mean_error >= 0 ? '+' : ''}${(m.mean_error * 100).toFixed(1)}%`}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

interface Metrics {
  n: number;
  median_abs_error: number | null;
  mean_error: number | null;
  within_5: number | null;
  within_10: number | null;
  in_range: number | null;
}
interface ModeResult {
  mode: 'rolling' | 'ahead';
  eval_trades: number;
  no_estimate: number;
  overall: Metrics;
  by_grade: Record<string, Metrics>;
  by_method: Record<string, Metrics>;
  by_floor: Record<string, Metrics>;
  causes: string[];
}
interface ConfigJson {
  floor: boolean;
  halfLife: number | null;
}
interface BacktestJson {
  by_official?: Record<
    string,
    {
      official: string;
      last_confirmed_month: string;
      periods: { trainEnd: string; validation: string[]; evaluation: string[] };
      validation: { config: ConfigJson; n: number; median_abs_error: number | null }[];
      chosen: ConfigJson;
      rolling: ModeResult | null;
      ahead: ModeResult | null;
    }
  >;
}

const MODE_COLS = ['구분', '건수', '중앙 절대오차율', '평균 오차', '±5%', '±10%', '범위 안'];

function ModeTable({ r }: { r: ModeResult }) {
  return (
    <div className="rounded-card border border-border p-3">
      <p className="text-sm font-medium">
        {r.mode === 'rolling' ? 'rolling(주 지표)' : 'ahead(참고)'} · 평가 {r.eval_trades}건(추정
        없음 {r.no_estimate})
      </p>
      <table className="mt-1 text-sm">
        <thead className="text-ink-muted">
          <tr>
            {MODE_COLS.map((h) => (
              <th key={h} className="pr-3 text-left font-normal">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[
            ['전체', r.overall] as const,
            ...Object.entries(r.by_grade).map(([k, m]) => [`등급 ${k}`, m] as const),
            ...Object.entries(r.by_method).map(([k, m]) => [k, m] as const),
            ...Object.entries(r.by_floor).map(([k, m]) => [`층 ${k}`, m] as const),
          ].map(([k, m]) => (
            <tr key={k}>
              <td className="pr-3">{k}</td>
              <td className="pr-3">{m.n}</td>
              <td className="pr-3">{pct(m.median_abs_error)}</td>
              <td className="pr-3">{pct(m.mean_error)}</td>
              <td className="pr-3">{pct(m.within_5)}</td>
              <td className="pr-3">{pct(m.within_10)}</td>
              <td className="pr-3">{pct(m.in_range)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {r.causes.length > 0 && (
        <ol className="mt-1 list-decimal pl-5 text-xs text-ink-sub">
          {r.causes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ol>
      )}
    </div>
  );
}

const pct = (x: number | null) => (x === null ? '—' : `${(x * 100).toFixed(1)}%`);

function IndexChart({ months, base }: { months: IndexMonth[]; base: string }) {
  const W = 760;
  const H = 220;
  const pad = { l: 40, r: 12, t: 12, b: 28 };
  const vals = months.flatMap((m) => [m.raw, m.smoothed]).filter((v): v is number => v !== null);
  const lo = Math.floor(Math.min(...vals) / 5) * 5;
  const hi = Math.ceil(Math.max(...vals) / 5) * 5;
  const x = (i: number) => pad.l + (i * (W - pad.l - pad.r)) / Math.max(1, months.length - 1);
  const y = (v: number) => pad.t + ((hi - v) * (H - pad.t - pad.b)) / Math.max(1, hi - lo);
  const line = (k: 'raw' | 'smoothed') =>
    months
      .map((m, i) => (m[k] === null ? null : `${x(i).toFixed(1)},${y(m[k]!).toFixed(1)}`))
      .filter(Boolean)
      .join(' ');
  const ticks = [lo, (lo + hi) / 2, hi];
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full max-w-3xl"
      role="img"
      aria-label="월별 시점 보정 지수"
    >
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#e5e7eb" />
          <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize="13" fill="#6b7280">
            {t}
          </text>
        </g>
      ))}
      {months.map((m, i) =>
        i % 6 === 0 || m.month === base ? (
          <text key={m.month} x={x(i)} y={H - 8} textAnchor="middle" fontSize="13" fill="#6b7280">
            {m.month}
          </text>
        ) : null,
      )}
      <polyline
        points={line('raw')}
        fill="none"
        stroke="#9ca3af"
        strokeWidth="1.5"
        strokeDasharray="4 3"
      />
      <polyline points={line('smoothed')} fill="none" stroke="#4f46e5" strokeWidth="2.5" />
      {months.map((m, i) =>
        m.provisional && m.raw !== null ? (
          <circle key={m.month} cx={x(i)} cy={y(m.raw)} r="4" fill="#f59e0b">
            <title>{`${m.month} provisional(거래 ${m.n}건)`}</title>
          </circle>
        ) : null,
      )}
    </svg>
  );
}

export default function EstimatesPage() {
  const est = gangnamLoaders.estimates.useData();
  const idx = gangnamLoaders.index.useData();
  const cx = gangnamLoaders.complexes.useData();
  const [bt, setBt] = useState<BacktestJson | null | 'missing'>(null);
  const [selLog, setSelLog] = useState<SelectionLogEntry[] | null | 'missing'>(null);
  const [grade, setGrade] = useState('');
  const [method, setMethod] = useState('');
  const [dong, setDong] = useState('');
  const [sort, setSort] = useState<'name' | 'mid' | 'n'>('n');
  const [openKey, setOpenKey] = useState<string | null>(null);
  useEffect(() => {
    fetch(SELECTION_LOG_URL)
      .then(async (r): Promise<SelectionLogEntry[] | 'missing'> =>
        r.ok ? ((await r.json()) as SelectionLogEntry[]) : 'missing',
      )
      .then(
        (v) => setSelLog(Array.isArray(v) ? v : 'missing'),
        () => setSelLog('missing'),
      );
  }, []);
  useEffect(() => {
    fetch(BACKTEST_URL)
      .then(async (r): Promise<BacktestJson | 'missing'> =>
        r.ok ? ((await r.json()) as BacktestJson) : 'missing',
      )
      .then(
        (v) => setBt(v),
        () => setBt('missing'),
      );
  }, []);
  const info = useMemo(
    () => new Map((cx.data?.complexes ?? []).map((c) => [c.complex_id, c])),
    [cx.data],
  );
  const rows = useMemo(() => {
    const list = (est.data?.rows ?? []).filter(
      (r) =>
        (!grade || (r.grade ?? '없음') === grade) &&
        (!method || (r.primary_method ?? '없음') === method) &&
        (!dong || info.get(r.complex_id)?.dong_name === dong),
    );
    const name = (r: EstimateRow) => info.get(r.complex_id)?.name ?? r.complex_id;
    return [...list].sort((a, b) =>
      sort === 'name'
        ? name(a) < name(b)
          ? -1
          : 1
        : sort === 'mid'
          ? (b.mid_man ?? 0) - (a.mid_man ?? 0)
          : b.n_comps - a.n_comps,
    );
  }, [est.data, info, grade, method, dong, sort]);

  if (est.status !== 'ready' || idx.status !== 'ready') {
    return <p className="p-8 text-sm">{est.error ?? idx.error ?? '불러오는 중…'}</p>;
  }
  const e = est.data;
  const cal = e.range_calibration ?? null;
  const count = (f: (r: EstimateRow) => string) =>
    e.rows.reduce<Record<string, number>>((a, r) => ((a[f(r)] = (a[f(r)] ?? 0) + 1), a), {});
  const dongs = [...new Set([...info.values()].map((c) => c.dong_name))].sort();

  return (
    <div className="mx-auto max-w-6xl space-y-8 p-8 font-sans text-ink">
      <header>
        <Link to="/dev/complexes" className="text-sm text-primary-ink">
          ← /dev/complexes
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">추정 시세 확인 (개발용)</h1>
        <p className="mt-1 text-sm text-ink-sub">
          기준월 {e.base_month} · 공시가격{' '}
          {e.official_status === 'confirmed'
            ? `확정(${e.official_base_year})`
            : '미확정(배수법·현실화율 역산 꺼짐)'}{' '}
          · 단지×평형대 {e.rows.length}행
        </p>
        <p className="mt-1 text-sm">
          등급{' '}
          {Object.entries(count((r) => r.grade ?? '추정 없음'))
            .map(([k, v]) => `${k} ${v}`)
            .join(' · ')}
        </p>
        <p className="text-sm">
          주 방법{' '}
          {Object.entries(count((r) => r.primary_method ?? '추정 없음'))
            .map(([k, v]) => `${k} ${v}`)
            .join(' · ')}
        </p>
      </header>

      <section>
        <h2 className="text-lg font-semibold">
          시점 보정 지수 (기준월 {idx.data.base_month} = 100)
        </h2>
        <p className="text-xs text-ink-muted">
          점선 raw · 실선 smoothed(3개월 중앙 이동평균) · 주황 점 provisional(거래 {30}건 미만) ·{' '}
          {idx.data.method.model}
        </p>
        <IndexChart months={idx.data.months} base={idx.data.base_month} />
        <p className="mt-2 text-xs text-ink-sub">
          법정동 3년 변동률:{' '}
          {idx.data.dong_change_3y
            .map(
              (d) => `${d.dong_name} ${d.change_pct === null ? '—' : `${d.change_pct}%`}(${d.n})`,
            )
            .join(' · ')}
        </p>
      </section>

      {idx.data.jeonse && (
        <section data-testid="jeonse-index-section">
          <h2 className="text-lg font-semibold">
            전세 지수 (아파트 신규 전세, 기준월 {idx.data.jeonse.base_month} = 100)
          </h2>
          <p className="text-xs text-ink-muted">
            점선 raw · 실선 smoothed · 주황 점 provisional(전세 거래 30건 미만) · 거래{' '}
            {idx.data.jeonse.method.trades_used}건·셀 {idx.data.jeonse.method.cells_used}개 ·{' '}
            {idx.data.jeonse.method.model}
          </p>
          <IndexChart months={idx.data.jeonse.months} base={idx.data.jeonse.base_month} />
          <p className="mt-2 text-xs text-ink-sub">
            법정동 전세 3년 변동률(과거 기록):{' '}
            {idx.data.jeonse.dong_change_3y
              .map(
                (d) => `${d.dong_name} ${d.change_pct === null ? '—' : `${d.change_pct}%`}(${d.n})`,
              )
              .join(' · ')}
          </p>
        </section>
      )}
      {idx.data.officetel && (
        <section data-testid="officetel-index-section">
          <h2 className="text-lg font-semibold">오피스텔 시점 지수 선택</h2>
          <p className="text-sm text-ink-sub">
            {idx.data.officetel.index_basis === 'officetel'
              ? '오피스텔 자체 지수'
              : '아파트 지수로 대신'}{' '}
            · {idx.data.officetel.reason}
          </p>
          {idx.data.officetel.months && (
            <IndexChart months={idx.data.officetel.months} base={idx.data.officetel.base_month} />
          )}
        </section>
      )}

      <section data-testid="floor-effects-section">
        <h2 className="text-lg font-semibold">층 효과 (중간층 F4 = 0)</h2>
        <p className="text-xs text-ink-muted">
          {idx.data.floor_effects.used
            ? '층 보정 씀'
            : '층 보정 안 씀(검증에서 고른 설정, 적용 계수 0 · 추정 계수는 진단용)'}{' '}
          · 최고층을 몰라 구간을 못 정한 거래 {idx.data.floor_effects.unknown_n}건
        </p>
        <table className="mt-1 text-sm">
          <thead className="text-ink-muted">
            <tr>
              {['구간', '추정 계수(로그)', '중간층 대비', '적용 계수', '거래 수'].map((h) => (
                <th key={h} className="pr-4 text-left font-normal">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {idx.data.floor_effects.bands.map((f) => (
              <tr key={f.band}>
                <td className="pr-4">
                  {f.band} {FLOOR_BAND_LABEL[f.band]}
                </td>
                <td className="pr-4">{f.effect}</td>
                <td className="pr-4">{pct(Math.exp(f.effect) - 1)}</td>
                <td className="pr-4">{f.applied}</td>
                <td className="pr-4">{f.n}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section data-testid="range-calibration-section">
        <h2 className="text-lg font-semibold">범위 보정</h2>
        {cal ? (
          <>
            <p className="text-xs text-ink-muted">
              검증 {cal.window.from}~{cal.window.to} 오차 e = log(실제 ÷ 추정 중심)의 10%·90% 분위 ·
              설정{' '}
              {est.data.config
                ? configLabel({ floor: est.data.config.floor, halfLife: est.data.config.half_life })
                : '—'}
            </p>
            <table className="mt-1 text-sm">
              <thead className="text-ink-muted">
                <tr>
                  {['등급', 'q10', 'q90', '하한', '상한', 'n', '합친 등급'].map((h) => (
                    <th key={h} className="pr-4 text-left font-normal">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(['A', 'B', 'C'] as const).map((g) => {
                  const c = cal.by_grade[g];
                  return (
                    <tr key={g}>
                      <td className="pr-4">{g}</td>
                      <td className="pr-4">{c?.q10 ?? '—'}</td>
                      <td className="pr-4">{c?.q90 ?? '—'}</td>
                      <td className="pr-4">{c ? pct(Math.exp(Math.min(0, c.q10)) - 1) : '—'}</td>
                      <td className="pr-4">{c ? pct(Math.exp(Math.max(0, c.q90)) - 1) : '—'}</td>
                      <td className="pr-4">{c?.n ?? 0}</td>
                      <td className="pr-4">{c?.merged_with ?? '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        ) : (
          <p className="text-sm text-ink-muted">범위 보정값 없음(사례 25~75% 분위)</p>
        )}
      </section>

      <section>
        <h2 className="text-lg font-semibold">설정 선택 기록</h2>
        <p className="text-xs text-ink-muted">
          build:estimates가 돌 때마다 확정월 기준으로 구간을 다시 잡고 검증 구간에서 6가지 설정을
          다시 골라요(같은 기준월이면 마지막 항목을 바꿔요).
        </p>
        {selLog === null ? (
          <p className="text-sm">불러오는 중…</p>
        ) : selLog === 'missing' ? (
          <p className="text-sm text-ink-muted">
            개발 서버에서 npm run build:estimates 뒤에 보여요
          </p>
        ) : (
          <table className="mt-2 w-full text-left text-sm" data-testid="selection-log">
            <thead className="text-ink-muted">
              <tr>
                <th className="pr-3 font-normal">실행</th>
                <th className="pr-3 font-normal">기준월</th>
                <th className="pr-3 font-normal">검증 · 평가</th>
                <th className="pr-3 font-normal">6가지 설정(검증 rolling 중앙 절대오차율)</th>
                <th className="pr-3 font-normal">고른 설정</th>
                <th className="pr-3 font-normal">이유</th>
              </tr>
            </thead>
            <tbody>
              {selLog.map((x) => (
                <tr key={x.base_month} className="border-t border-border align-top">
                  <td className="pr-3">{x.run_at.slice(0, 16).replace('T', ' ')}</td>
                  <td className="pr-3">{x.base_month}</td>
                  <td className="pr-3 text-xs">
                    {x.windows.validation.join('·')} · {x.windows.evaluation.join('·')}
                  </td>
                  <td className="pr-3 text-xs">
                    {Object.entries(x.scores)
                      .map(([k, v]) => `${k} ${pct(v)}`)
                      .join(' / ')}
                  </td>
                  <td className="pr-3">{x.chosen}</td>
                  <td className="pr-3 text-xs">{x.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {e.floor_caution && (
          <p className="mt-2 text-xs text-ink-sub" data-testid="floor-caution-diag">
            층 구간 검증 오차(화면 주의 표시: 10% 초과·10건 이상):{' '}
            {(['F1', 'F2', 'F3', 'F4', 'F5'] as const)
              .map((b) => {
                const c = e.floor_caution![b];
                return `${b} ${c ? `${(c.mape * 100).toFixed(1)}%(${c.n})` : '—'}`;
              })
              .join(' · ')}
          </p>
        )}
      </section>

      <section>
        <h2 className="text-lg font-semibold">백테스트</h2>
        {bt === null ? (
          <p className="text-sm">불러오는 중…</p>
        ) : bt === 'missing' || !bt.by_official ? (
          <p className="text-sm text-ink-muted">
            개발 서버에서 npm run backtest:estimates(-- --mode=ahead) 뒤에 보여요
          </p>
        ) : (
          Object.values(bt.by_official).map((b) => (
            <div key={b.official} className="mt-2">
              <p className="text-sm">
                공시가격 {b.official} · 확정월 {b.last_confirmed_month} · 검증{' '}
                {b.periods.validation.join('·')} · 평가 {b.periods.evaluation.join('·')} · 고른 설정{' '}
                <strong>{configLabel(b.chosen)}</strong>
              </p>
              <p className="text-xs text-ink-muted">
                검증(rolling):{' '}
                {b.validation
                  .map((v) => `${configLabel(v.config)} ${pct(v.median_abs_error)}`)
                  .join(' / ')}
              </p>
              {b.rolling && (
                <div className="mt-2 rounded-card border border-border p-3">
                  <p className="text-sm font-medium">
                    치우침 감시(rolling 평균 오차, 등급별) — 보정은 검증 구간 근거로만
                  </p>
                  <BiasTable r={b.rolling} />
                </div>
              )}
              <div className="mt-2 grid gap-4 lg:grid-cols-2" data-testid="backtest-modes">
                {b.rolling ? (
                  <ModeTable r={b.rolling} />
                ) : (
                  <p className="text-sm text-ink-muted">rolling 결과 없음</p>
                )}
                {b.ahead ? (
                  <ModeTable r={b.ahead} />
                ) : (
                  <p className="text-sm text-ink-muted">ahead 결과 없음</p>
                )}
              </div>
            </div>
          ))
        )}
      </section>

      <section>
        <h2 className="text-lg font-semibold">단지 × 평형대</h2>
        <div className="mt-2 flex flex-wrap gap-3 text-sm">
          <label>
            등급{' '}
            <select
              value={grade}
              onChange={(ev) => setGrade(ev.target.value)}
              className="border border-border"
            >
              <option value="">전체</option>
              {['A', 'B', 'C', '없음'].map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
          <label>
            방법{' '}
            <select
              value={method}
              onChange={(ev) => setMethod(ev.target.value)}
              className="border border-border"
            >
              <option value="">전체</option>
              {[...Object.keys(METHOD_LABEL), '없음'].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <label>
            법정동{' '}
            <select
              value={dong}
              onChange={(ev) => setDong(ev.target.value)}
              className="border border-border"
            >
              <option value="">전체</option>
              {dongs.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <label>
            정렬{' '}
            <select
              value={sort}
              onChange={(ev) => setSort(ev.target.value as typeof sort)}
              className="border border-border"
            >
              <option value="n">사례 수</option>
              <option value="mid">중심값</option>
              <option value="name">단지 이름</option>
            </select>
          </label>
          <span className="text-ink-muted">{rows.length}행</span>
        </div>
        <table className="mt-3 w-full text-sm" data-testid="estimates-table">
          <thead className="border-b border-border text-left text-ink-muted">
            <tr>
              {[
                '단지',
                '법정동',
                '평형대',
                '중심',
                '범위',
                '등급',
                '주 방법',
                '교차검증',
                '사례',
              ].map((h) => (
                <th key={h} className="py-1 pr-3 font-normal">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 400).map((r) => {
              const k = `${r.complex_id}|${r.area_band}`;
              const c = info.get(r.complex_id);
              return (
                <Fragment key={k}>
                  <tr
                    className="cursor-pointer border-b border-border/60 hover:bg-surface"
                    onClick={() => setOpenKey(openKey === k ? null : k)}
                  >
                    <td className="py-1 pr-3">{c?.name ?? r.complex_id}</td>
                    <td className="pr-3">{c?.dong_name}</td>
                    <td className="pr-3">{AREA_BAND_LABEL[r.area_band]}</td>
                    <td className="pr-3">{r.mid_man === null ? '—' : formatManShort(r.mid_man)}</td>
                    <td className="pr-3">
                      {r.mid_man === null ? '—' : formatRange(r.low_man!, r.high_man!)}
                    </td>
                    <td className="pr-3">{r.grade ?? '—'}</td>
                    <td className="pr-3">{r.primary_method ?? '추정 없음'}</td>
                    <td className="pr-3">{r.cross_check ? `${r.cross_check.diff_pct}%` : '—'}</td>
                    <td className="pr-3">{r.n_comps}</td>
                  </tr>
                  {openKey === k && (
                    <tr>
                      <td colSpan={9} className="bg-surface p-3 text-xs">
                        <p>
                          대상 전용 {r.target_area_m2}㎡ · ㎡당{' '}
                          {r.per_m2 ? `${r.per_m2.mid}만` : '—'} · 제외: 직거래{' '}
                          {r.excluded.direct_deal}건, 이상치 {r.excluded.outlier}건 · 인근
                          분양권·입주권 ㎡당 {r.nearby_presale_per_m2 ?? '—'}만(참고, 계산에 안 씀)
                        </p>
                        <ul className="mt-1 list-disc pl-4">
                          {r.reasons.map((x) => (
                            <li key={x}>{x}</li>
                          ))}
                        </ul>
                        <table className="mt-2">
                          <tbody>
                            {r.comps.map((cp) => (
                              <tr
                                key={`${cp.contract_date}-${cp.floor}-${cp.price_man}-${cp.area_m2}`}
                              >
                                <td className="pr-3">{cp.contract_date}</td>
                                <td className="pr-3">{cp.area_m2}㎡</td>
                                <td className="pr-3">{cp.floor}층</td>
                                <td className="pr-3">{formatManShort(cp.price_man)}</td>
                                <td className="pr-3">보정 {formatManShort(cp.adj_price_man)}</td>
                                <td className="pr-3">{cp.r === null ? '' : `r ${cp.r}`}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
        {rows.length > 400 && (
          <p className="text-xs text-ink-muted">앞 400행만 보여요. 필터로 좁혀 주세요.</p>
        )}
      </section>
    </div>
  );
}
