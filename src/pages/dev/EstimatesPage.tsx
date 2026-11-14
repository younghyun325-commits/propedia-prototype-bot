import { Fragment, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { gangnamLoaders } from '../../data/loadGangnam';
import type { EstimateRow, IndexMonth } from '../../data/estimates';
import { AREA_BAND_LABEL } from '../../engine/areaBand';
import { METHOD_LABEL } from '../../engine/estimate';
import { formatRange } from '../../lib/estimateView';
import { formatManShort } from '../../lib/money';

/**
 * 개발용: 아파트 추정 시세 확인 화면(/dev/estimates). 사이드바에 넣지 않는다.
 * 백테스트 요약은 개발·미리보기 서버만 /data/dev/price-backtest.json으로 준다(운영 빌드에 없음).
 */

const BACKTEST_URL = '/data/dev/price-backtest.json';

interface Metrics {
  n: number;
  median_abs_error: number | null;
  within_5: number | null;
  within_10: number | null;
  in_range: number | null;
  median_signed_error: number | null;
}
interface BacktestJson {
  results: {
    mode: string;
    last_confirmed_month: string;
    train: { from: string; to: string; base_month: string };
    eval_months: string[];
    eval_trades: number;
    no_estimate: number;
    overall: Metrics;
    by_grade: Record<string, Metrics>;
    by_method: Record<string, Metrics>;
    causes: string[];
  }[];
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
          <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#6b7280">
            {t}
          </text>
        </g>
      ))}
      {months.map((m, i) =>
        i % 6 === 0 || m.month === base ? (
          <text key={m.month} x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#6b7280">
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
  const [grade, setGrade] = useState('');
  const [method, setMethod] = useState('');
  const [dong, setDong] = useState('');
  const [sort, setSort] = useState<'name' | 'mid' | 'n'>('n');
  const [openKey, setOpenKey] = useState<string | null>(null);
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

      <section>
        <h2 className="text-lg font-semibold">백테스트</h2>
        {bt === null ? (
          <p className="text-sm">불러오는 중…</p>
        ) : bt === 'missing' ? (
          <p className="text-sm text-ink-muted">
            개발 서버에서 npm run backtest:estimates 뒤에 보여요
          </p>
        ) : (
          bt.results.map((r) => (
            <div key={r.mode} className="mt-2">
              <p className="text-sm">
                공시가격 {r.mode} · 학습 ~{r.train.to}(기준월 {r.train.base_month}) · 평가{' '}
                {r.eval_months.join('·')} · {r.eval_trades}건(추정 없음 {r.no_estimate})
              </p>
              <table className="mt-1 text-sm">
                <thead className="text-ink-muted">
                  <tr>
                    {['구분', '건수', '중앙 절대오차율', '±5%', '±10%', '범위 안'].map((h) => (
                      <th key={h} className="pr-4 text-left font-normal">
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
                  ].map(([k, m]) => (
                    <tr key={k}>
                      <td className="pr-4">{k}</td>
                      <td className="pr-4">{m.n}</td>
                      <td className="pr-4">{pct(m.median_abs_error)}</td>
                      <td className="pr-4">{pct(m.within_5)}</td>
                      <td className="pr-4">{pct(m.within_10)}</td>
                      <td className="pr-4">{pct(m.in_range)}</td>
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
