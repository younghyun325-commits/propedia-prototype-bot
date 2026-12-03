import { useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { gangnamLoaders } from '../../data/loadGangnam';
import { formatIsoDateKst, formatManWon } from '../../data/format';
import { AREA_BAND_LABEL, type AreaBand } from '../../engine/areaBand';
import type {
  GangnamSource,
  GangnamStats,
  RentGroup,
  RentsFile,
  SaleGroup,
  SalesFile,
} from '../../data/gangnam';

/**
 * 개발용: 강남구 단지·실거래 데이터 확인 화면(/dev/complexes). 사이드바에 넣지 않는다.
 * 사실 값만 보여 준다(점수·순위·추천 없음). 동(棟) 정보는 결과물에 없다.
 */

type Tab = 'apt' | 'officetel' | 'presale';
const TAB_LABEL: Record<Tab, string> = { apt: '아파트', officetel: '오피스텔', presale: '분양권' };
const METHOD_LABEL: Record<string, string> = {
  pnu_name: 'PNU+이름',
  pnu_only: 'PNU 단독',
  pnu_buildyear: 'PNU+건축연도',
  bjd_name: '법정동+이름',
  unmatched: '미매칭',
};
const SOURCE_LABEL: Record<string, string> = {
  'apt-trade': '아파트 매매',
  'apt-rent': '아파트 전월세',
  'offi-trade': '오피스텔 매매',
  'offi-rent': '오피스텔 전월세',
  presale: '분양권·입주권',
};
const KIND_LABEL = { presale_right: '분양권', occupancy_right: '입주권' } as const;

function Card({
  title,
  children,
  testId,
}: {
  title: string;
  children: ReactNode;
  testId?: string;
}) {
  return (
    <section className="rounded-card border border-border bg-white px-5 py-4" data-testid={testId}>
      <h2 className="mb-3 text-sm font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const coord = (lat: number | null, lon: number | null, src: string | null) =>
  lat === null || lon === null
    ? '좌표 없음'
    : `${lat.toFixed(5)}, ${lon.toFixed(5)} (${src === 'gis_building' ? 'GIS건물통합정보 중심점' : src})`;
const COMPLEX_SOURCE_LABEL: Record<string, string> = {
  kapt: 'K-apt',
  rtms_only: '실거래에만 있음',
};

function Sources({ sources, generatedAt }: { sources: GangnamSource[]; generatedAt: string }) {
  return (
    <p className="text-xs text-ink-muted" data-testid="gangnam-sources">
      생성 {formatIsoDateKst(generatedAt)} · 출처:{' '}
      {sources.map((s) => `${s.title}(${s.fetched_at.slice(0, 10)})`).join(' · ')}
    </p>
  );
}

function NotReady({ file, error }: { file: string; error: string | null }) {
  return (
    <p role="status" className="rounded-card bg-warn-bg px-4 py-3 text-sm text-warn-text">
      {file}을 불러오지 못했어요{error ? `(${error})` : ''}. 아직 만들기 전이면{' '}
      <code>npm run fetch:gangnam</code>을 실행하세요.
    </p>
  );
}

function SalesTable({ groups }: { groups: SaleGroup[] }) {
  if (!groups.length) return <p className="text-sm text-ink-muted">최근 12개월 매매가 없어요</p>;
  return (
    <div className="space-y-3">
      {groups.map((g) => (
        <div key={g.band}>
          <p className="mb-1 text-sm font-medium">
            {AREA_BAND_LABEL[g.band as AreaBand]} · 12개월 {g.count_12m}건
            {g.count_12m > g.trades.length ? ` (최근 ${g.trades.length}건 표시)` : ''}
          </p>
          <table className="w-full text-sm" data-testid={`sales-${g.band}`}>
            <thead className="text-left text-xs text-ink-muted">
              <tr>
                <th className="py-1">계약일</th>
                <th>전용면적</th>
                <th>층</th>
                <th>거래금액</th>
                <th>거래 유형</th>
              </tr>
            </thead>
            <tbody>
              {g.trades.map((t, i) => (
                <tr key={i} className="border-t border-border">
                  <td className="py-1">{t.contract_date}</td>
                  <td>{t.area_m2}㎡</td>
                  <td>{t.floor}</td>
                  <td>{formatManWon(t.price_man)}</td>
                  <td>{t.deal_type || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}

function RentsSummary({ groups }: { groups: RentGroup[] }) {
  if (!groups.length) return <p className="text-sm text-ink-muted">최근 12개월 전월세가 없어요</p>;
  return (
    <table className="w-full text-sm" data-testid="rents-summary">
      <thead className="text-left text-xs text-ink-muted">
        <tr>
          <th className="py-1">평형대</th>
          <th>전세 건수</th>
          <th>전세 보증금 중앙값(25%~75%)</th>
          <th>월세 건수</th>
          <th>월세 보증금·월세 중앙값</th>
        </tr>
      </thead>
      <tbody>
        {groups.map((g) => (
          <tr key={g.band} className="border-t border-border">
            <td className="py-1">{AREA_BAND_LABEL[g.band as AreaBand]}</td>
            <td>{g.jeonse?.count ?? 0}</td>
            <td>
              {g.jeonse
                ? `${formatManWon(g.jeonse.deposit_median)} (${formatManWon(g.jeonse.deposit_p25)}~${formatManWon(g.jeonse.deposit_p75)})`
                : '—'}
            </td>
            <td>{g.monthly?.count ?? 0}</td>
            <td>
              {g.monthly
                ? `${formatManWon(g.monthly.deposit_median)} / 월 ${formatManWon(g.monthly.rent_median)}`
                : '—'}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function StatsCard({ s }: { s: GangnamStats }) {
  const c = s.complexes;
  return (
    <Card title="요약" testId="gangnam-stats">
      <div className="grid gap-4 text-sm md:grid-cols-4">
        <div>
          <p className="text-xs text-ink-muted">
            아파트 단지({c.included_kapt_types.join('·')} + 실거래만)
          </p>
          <p data-testid="stat-complexes">
            {c.published}개 (K-apt {c.published_by_source.kapt ?? 0} · 실거래만{' '}
            {c.published_by_source.rtms_only ?? 0}) / K-apt 전체 {c.kapt_total}개
          </p>
          <p className="text-xs text-ink-muted">제외 {c.excluded.length}개(그 밖의 분류)</p>
        </div>
        <div>
          <p className="text-xs text-ink-muted">매칭률</p>
          <p data-testid="stat-match">
            거래 가중 {pct(c.trade_weighted_rate)} · 실거래 단지 {pct(c.complex_rate)} (
            {c.apt_seq_matched}/{c.apt_seq_total}) · K-apt {pct(c.kapt_rate)}
          </p>
          <p className="text-xs text-ink-muted">
            P5.1 규칙: 거래 가중 {pct(c.baseline.trade_weighted_rate)} · 실거래 단지{' '}
            {pct(c.baseline.complex_rate)} · K-apt {pct(c.baseline.kapt_rate)} · 새로 연결{' '}
            {c.newly_linked.length}개
          </p>
          <p className="text-xs text-ink-muted">
            {Object.entries(c.by_method)
              .map(([k, v]) => `${METHOD_LABEL[k] ?? k} ${v}`)
              .join(' · ')}
          </p>
        </div>
        <div>
          <p className="text-xs text-ink-muted">
            좌표(GIS건물통합정보 {s.coords.base_date ?? '—'})
          </p>
          <p data-testid="stat-coords">
            아파트 {s.coords.complexes_ok}/{s.coords.complexes_total} · 오피스텔{' '}
            {s.coords.officetels_ok}/{s.coords.officetels_total}
          </p>
        </div>
        <div>
          <p className="text-xs text-ink-muted">분양권 단지 / 공시가격</p>
          <p>
            {s.presale.complexes}개(K-apt 연결 {s.presale.linked}, 신축 예정 {s.presale.unlinked}) ·{' '}
            {s.official_prices.status === 'collected'
              ? `${s.official_prices.units}호`
              : s.official_prices.status === 'layout_unconfirmed'
                ? '레이아웃 확인 대기'
                : '수집 전'}
          </p>
        </div>
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-ink-sub">월별 건수(해제 제외)</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="text-xs" data-testid="monthly-counts">
            <thead>
              <tr>
                <th className="pr-3 text-left">월</th>
                {Object.keys(s.monthly).map((k) => (
                  <th key={k} className="pr-3 text-right">
                    {SOURCE_LABEL[k] ?? k}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(Object.values(s.monthly)[0] ?? []).map((m, i) => (
                <tr key={m.month}>
                  <td className="pr-3">{m.month}</td>
                  {Object.values(s.monthly).map((ms, j) => (
                    <td key={j} className="pr-3 text-right">
                      {ms[i]?.count ?? '—'}
                      {ms[i]?.cancelled ? ` (해제 ${ms[i]!.cancelled})` : ''}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-ink-sub">
          미매칭 상위 10개 · 좌표 의심·누락 {s.coords.suspects.length}개
        </summary>
        <ul className="mt-2 space-y-0.5 text-xs" data-testid="unmatched-top">
          {c.unmatched_top.map((u) => (
            <li key={u.apt_seq}>
              {u.apt_seq} {u.apt_name} ({u.bjd_code} {u.jibun}) 매매 {u.trade_count}건
              {u.candidates.length ? ` · 후보 ${u.candidates.join(', ')}` : ''}
            </li>
          ))}
        </ul>
        <ul className="mt-2 space-y-0.5 text-xs" data-testid="geo-suspects">
          {s.coords.suspects.slice(0, 30).map((g) => (
            <li key={g.id}>
              {g.id} {g.name}: {g.reason} {g.address}
            </li>
          ))}
        </ul>
      </details>
    </Card>
  );
}

function bandGroups<T extends { id: string }>(file: { groups: T[] } | null, id: string): T[] {
  return file ? file.groups.filter((g) => g.id === id) : [];
}

export default function ComplexesPage() {
  // ?tab=apt|officetel|presale&id=… 로 바로 열 수 있다(확인용 링크)
  const [params] = useSearchParams();
  const initialTab = params.get('tab');
  const [tab, setTab] = useState<Tab>(
    initialTab === 'officetel' || initialTab === 'presale' ? initialTab : 'apt',
  );
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string | null>(params.get('id'));
  const stats = gangnamLoaders.stats.useData();
  const complexes = gangnamLoaders.complexes.useData(tab === 'apt');
  const trades = gangnamLoaders.trades.useData(tab === 'apt');
  const rents = gangnamLoaders.rents.useData(tab === 'apt');
  const offis = gangnamLoaders.officetels.useData(tab === 'officetel');
  const offiTrades = gangnamLoaders.officetelTrades.useData(tab === 'officetel');
  const offiRents = gangnamLoaders.officetelRents.useData(tab === 'officetel');
  const presale = gangnamLoaders.presale.useData(tab === 'presale');

  const items = useMemo(() => {
    const t = q.trim();
    const match = (...xs: string[]) => !t || xs.some((x) => x.includes(t));
    if (tab === 'apt' && complexes.status === 'ready') {
      return complexes.data.complexes
        .filter((c) => match(c.name, c.dong_name))
        .map((c) => ({
          id: c.complex_id,
          title: c.name,
          sub: `${c.dong_name} · 36개월 매매 ${c.trade_count_36m}건`,
        }));
    }
    if (tab === 'officetel' && offis.status === 'ready') {
      return offis.data.buildings
        .filter((b) => match(b.name, b.dong_name, ...b.name_variants))
        .map((b) => ({
          id: b.building_id,
          title: b.name,
          sub: `${b.dong_name} · 36개월 매매 ${b.trade_count_36m}건`,
        }));
    }
    if (tab === 'presale' && presale.status === 'ready') {
      return presale.data.complexes
        .filter((c) => match(c.name, c.dong_name))
        .map((c) => ({
          id: c.id,
          title: c.name,
          sub: `${c.dong_name} · ${c.linked ? 'K-apt 연결됨' : '신축 예정'} · ${c.trade_count_36m}건`,
        }));
    }
    return [];
  }, [tab, q, complexes, offis, presale]);

  const detail = (): ReactNode => {
    if (!sel) return <p className="text-sm text-ink-muted">왼쪽에서 고르면 상세를 보여 줘요</p>;
    if (tab === 'apt' && complexes.status === 'ready') {
      const c = complexes.data.complexes.find((x) => x.complex_id === sel);
      if (!c) return null;
      return (
        <div className="space-y-4" data-testid="complex-detail">
          <dl className="grid grid-cols-[8rem_1fr] gap-y-1 text-sm">
            <dt className="text-ink-muted">출처·단지 코드</dt>
            <dd>
              {COMPLEX_SOURCE_LABEL[c.source]} · {c.kapt_code ?? '—'}
              {c.kapt_type ? ` (${c.kapt_type})` : ''}
            </dd>
            <dt className="text-ink-muted">주소</dt>
            <dd>
              {c.road_address || '—'} / {c.jibun_address}
            </dd>
            <dt className="text-ink-muted">세대·동·승인</dt>
            <dd>
              {c.households ?? '—'}세대 · {c.buildings ?? '—'}개 동 · {c.approved_on ?? '—'}
            </dd>
            <dt className="text-ink-muted">매칭</dt>
            <dd>
              {c.source === 'rtms_only'
                ? 'K-apt에 없음'
                : c.match_methods.length
                  ? c.match_methods.map((m) => METHOD_LABEL[m]).join(', ')
                  : '실거래 없음'}{' '}
              · aptSeq {c.apt_seqs.join(', ') || '—'}
            </dd>
            <dt className="text-ink-muted">PNU · 좌표</dt>
            <dd>
              {c.pnu ?? '—'} · {coord(c.lat, c.lon, c.coord_source)}
            </dd>
            <dt className="text-ink-muted">평형대</dt>
            <dd>{c.area_bands.map((b) => AREA_BAND_LABEL[b]).join(', ') || '—'} (전용면적 기준)</dd>
          </dl>
          <h3 className="text-sm font-semibold">평형대별 최근 12개월 매매</h3>
          <SalesTable
            groups={bandGroups(
              trades.status === 'ready' ? (trades.data as SalesFile) : null,
              c.complex_id,
            )}
          />
          <h3 className="text-sm font-semibold">전월세 요약(12개월)</h3>
          <RentsSummary
            groups={bandGroups(
              rents.status === 'ready' ? (rents.data as RentsFile) : null,
              c.complex_id,
            )}
          />
          <p className="text-xs text-ink-muted">공시가격 요약: 수집 방식 결정 전이라 아직 없어요</p>
        </div>
      );
    }
    if (tab === 'officetel' && offis.status === 'ready') {
      const b = offis.data.buildings.find((x) => x.building_id === sel);
      if (!b) return null;
      return (
        <div className="space-y-4" data-testid="officetel-detail">
          <dl className="grid grid-cols-[8rem_1fr] gap-y-1 text-sm">
            <dt className="text-ink-muted">이름 변형</dt>
            <dd>{b.name_variants.join(' / ')}</dd>
            <dt className="text-ink-muted">주소 · 건축연도</dt>
            <dd>
              {b.jibun_address} · {b.build_year ?? '—'}
            </dd>
            <dt className="text-ink-muted">PNU · 좌표</dt>
            <dd>
              {b.pnu} · {coord(b.lat, b.lon, b.coord_source)}
            </dd>
          </dl>
          <h3 className="text-sm font-semibold">평형대별 최근 12개월 매매</h3>
          <SalesTable
            groups={bandGroups(
              offiTrades.status === 'ready' ? offiTrades.data : null,
              b.building_id,
            )}
          />
          <h3 className="text-sm font-semibold">전월세 요약(12개월)</h3>
          <RentsSummary
            groups={bandGroups(offiRents.status === 'ready' ? offiRents.data : null, b.building_id)}
          />
        </div>
      );
    }
    if (tab === 'presale' && presale.status === 'ready') {
      const c = presale.data.complexes.find((x) => x.id === sel);
      if (!c) return null;
      const groups = presale.data.groups.filter((g) => g.id === sel);
      return (
        <div className="space-y-3" data-testid="presale-detail">
          <p className="text-sm">
            {c.linked ? `K-apt 연결됨 (${c.id})` : `신축 예정 (${c.id})`} · {c.dong_name}
          </p>
          {groups.map((g) => (
            <table key={g.band} className="w-full text-sm">
              <caption className="text-left text-sm font-medium">
                {AREA_BAND_LABEL[g.band as AreaBand]} · 12개월 {g.count_12m}건
              </caption>
              <tbody>
                {g.trades.map((t, i) => (
                  <tr key={i} className="border-t border-border">
                    <td className="py-1">{t.contract_date}</td>
                    <td>{t.area_m2}㎡</td>
                    <td>{t.floor}층</td>
                    <td>{formatManWon(t.price_man)}</td>
                    <td>{KIND_LABEL[t.trade_kind]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
          {!groups.length && <p className="text-sm text-ink-muted">최근 12개월 거래가 없어요</p>}
        </div>
      );
    }
    return null;
  };

  const listState = tab === 'apt' ? complexes : tab === 'officetel' ? offis : presale;

  return (
    <div className="min-h-screen bg-surface px-10 py-8 font-sans text-ink">
      <div className="mx-auto max-w-[1400px] space-y-4">
        <div className="flex items-baseline gap-3">
          <h1 className="text-2xl font-bold">강남구 단지·실거래 확인</h1>
          <span className="rounded bg-ink px-1.5 py-0.5 text-xs text-white">dev</span>
          <Link to="/dev/data" className="ml-auto text-sm text-primary-ink underline">
            금리·상품
          </Link>
          <Link to="/dev/rules" className="text-sm text-primary-ink underline">
            룰 테이블
          </Link>
        </div>
        <p className="text-sm text-ink-sub">
          국토교통부 실거래가·공동주택 단지 정보와 GIS건물통합정보 건물 중심점 좌표를 그대로 보여
          줘요. 평형대는 전용면적 기준이고, 해제된 거래는 빼고 건수만 남겼어요.
        </p>
        {stats.status === 'ready' ? (
          <>
            <StatsCard s={stats.data} />
            <Sources sources={stats.data.sources} generatedAt={stats.data.generated_at} />
          </>
        ) : stats.status === 'error' ? (
          <NotReady file="gangnam/stats.json" error={stats.error} />
        ) : null}

        <div role="tablist" aria-label="데이터 종류" className="flex gap-2">
          {(Object.keys(TAB_LABEL) as Tab[]).map((t) => (
            <button
              key={t}
              role="tab"
              type="button"
              aria-selected={tab === t}
              onClick={() => {
                setTab(t);
                setSel(null);
              }}
              className={`rounded-control border px-4 py-2 text-sm ${tab === t ? 'border-primary bg-primary-soft text-primary-ink' : 'border-border bg-white'}`}
            >
              {TAB_LABEL[t]}
            </button>
          ))}
        </div>

        <div className="grid gap-4 md:grid-cols-[360px_1fr]">
          <Card title={`${TAB_LABEL[tab]} 검색`}>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="이름·법정동"
              aria-label="이름·법정동 검색"
              className="mb-3 w-full rounded-control border border-border px-3 py-2 text-sm"
            />
            {listState.status === 'error' ? (
              <NotReady file={`gangnam/${tab}`} error={listState.error} />
            ) : (
              <ul
                className="max-h-[60vh] space-y-1 overflow-y-auto text-sm"
                data-testid="complex-list"
              >
                {items.slice(0, 300).map((it) => (
                  <li key={it.id}>
                    <button
                      type="button"
                      onClick={() => setSel(it.id)}
                      className={`w-full rounded px-2 py-1.5 text-left hover:bg-surface ${sel === it.id ? 'bg-primary-soft' : ''}`}
                    >
                      <span className="block font-medium">{it.title}</span>
                      <span className="block text-xs text-ink-muted">{it.sub}</span>
                    </button>
                  </li>
                ))}
                {items.length === 0 && <li className="text-ink-muted">결과가 없어요</li>}
              </ul>
            )}
          </Card>
          <Card title="상세">{detail()}</Card>
        </div>
        {tab === 'officetel' && <OfficetelMerges />}
      </div>
    </div>
  );
}

/** P11 A-2 합쳐진 오피스텔 단지와 근거(이름별 건축연도 최빈값·거래 수·전용면적·지번), 사람 결정은 officetel-overrides.yaml */
function OfficetelMerges() {
  const oc = gangnamLoaders.officetelComplexes.useData();
  if (oc.status !== 'ready') return null;
  const f = oc.data;
  return (
    <Card
      title={`오피스텔 합친 단지 ${f.merges.length}개 · 사람 결정으로 나눈 쌍 ${f.splits?.length ?? 0}개`}
    >
      <p className="mb-2 text-xs text-ink-muted">
        자동 규칙: 같은 법정동, 이름 포함 관계, 실거래 건축연도 최빈값 차이 2년 이하. 사람 결정은
        data-src/officetel-overrides.yaml(split | merge | null)이 우선해요.
      </p>
      <table className="w-full text-left text-sm" data-testid="officetel-merges">
        <thead className="text-xs text-ink-muted">
          <tr>
            <th className="py-1">법정동</th>
            <th>묶음(대표)</th>
            <th>결정</th>
            <th>이름</th>
            <th>건축연도 최빈값</th>
            <th>거래</th>
            <th>전용면적</th>
            <th>지번 최빈값</th>
          </tr>
        </thead>
        <tbody>
          {[
            ...f.merges.map((m) => ({ ...m, kind: m.decided_by ?? 'auto' })),
            ...(f.splits ?? []).map((x) => ({ ...x, into: '(나눔)', kind: 'override split' })),
          ].flatMap((m) =>
            (
              m.evidence ??
              m.names.map((n) => ({
                name: n,
                build_year_mode: null,
                records: 0,
                area_m2: null,
                jibun_mode: null,
              }))
            ).map((e, i) => (
              <tr key={`${m.bjd_code}-${m.into}-${e.name}`} className="border-t border-border">
                <td className="py-1">{i === 0 ? m.bjd_code : ''}</td>
                <td>{i === 0 ? m.into : ''}</td>
                <td>{i === 0 ? m.kind : ''}</td>
                <td>{e.name}</td>
                <td>{e.build_year_mode ?? '—'}</td>
                <td>{e.records}</td>
                <td>{e.area_m2 ? `${e.area_m2.min}~${e.area_m2.max}㎡` : '—'}</td>
                <td>{e.jibun_mode ?? '—'}</td>
              </tr>
            )),
          )}
        </tbody>
      </table>
    </Card>
  );
}
