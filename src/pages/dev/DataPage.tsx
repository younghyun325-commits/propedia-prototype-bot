import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useRates } from '../../data/loadRates';
import { useAllProducts } from '../../data/loadProducts';
import { formatIsoDateKst, formatManWon } from '../../data/format';
import {
  PRODUCT_KINDS,
  SCORE_BANDS,
  type DataSource,
  type Product,
  type ProductKind,
  type RatesFile,
} from '../../data/types';
import { PRODUCT_SORT_LABEL, formatMonthKo, listProducts } from '../../engine/products';

/** 개발용: 수집한 금리(rates.json)·금융상품(products/*.json) 확인 화면. 사이드바에 넣지 않는다. */

const KIND_LABEL: Record<ProductKind, string> = {
  mortgage: '주택담보대출',
  credit: '신용대출',
  deposit: '정기예금',
  savings: '적금',
};
const TIER_LABEL = { 1: '1금융권(은행)', 2: '2금융권(저축은행)' } as const;
const RATE_TYPE_LABEL: Record<string, string> = {
  fixed: '고정',
  variable: '변동',
  mixed: '혼합',
  periodic: '주기',
};

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-card border border-border bg-white px-5 py-4">
      <h2 className="mb-3 text-sm font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}

/** 출처 칩(텍스트만. 외부 링크는 출처 사이트 주소뿐) */
function SourceTag({ source, extra }: { source: DataSource; extra?: string }) {
  return (
    <span
      className="inline-flex items-center rounded border border-border bg-surface px-2 py-0.5 text-xs text-ink-sub"
      title={source.url}
    >
      {source.title}
      {extra ? ` · ${extra}` : ''}
    </span>
  );
}

function NotCollected({ file, cmd, error }: { file: string; cmd: string; error: string }) {
  return (
    <p role="status" className="rounded-card bg-warn-bg px-4 py-3 text-sm text-warn-text">
      {file}을 불러오지 못했어요({error}). 아직 수집 전이면 <code>{cmd}</code>를 실행하세요.
    </p>
  );
}

const pct = (v: number | null) => (v === null ? '—' : `${v.toFixed(2)}%`);

function rateRange(p: Product): string {
  if (p.kind === 'mortgage') {
    const range =
      p.rate_min === null && p.rate_max === null ? '—' : `${pct(p.rate_min)} ~ ${pct(p.rate_max)}`;
    return p.rate_avg === null ? range : `${range} (평균 ${pct(p.rate_avg)})`;
  }
  if (p.kind === 'credit') {
    const vals = SCORE_BANDS.map((b) => p.rate_by_score[b]).filter((v): v is number => v !== null);
    const range = vals.length ? `${pct(Math.min(...vals))} ~ ${pct(Math.max(...vals))}` : '—';
    return p.rate_avg === null ? range : `${range} (평균 ${pct(p.rate_avg)})`;
  }
  return `기본 ${pct(p.rate_base)} · 최고 ${pct(p.rate_max)}`;
}

function productType(p: Product): string {
  if (p.kind === 'mortgage') {
    return [p.collateral, RATE_TYPE_LABEL[p.rate_type] ?? p.rate_type, p.repay_type]
      .filter(Boolean)
      .join(' · ');
  }
  if (p.kind === 'credit') return p.note || '신용대출';
  return `${p.term_months}개월`;
}

function RatesSection({ rates }: { rates: RatesFile }) {
  const months = useMemo(() => {
    const set = new Set<string>();
    for (const s of rates.series) for (const h of s.history) set.add(h.month);
    return [...set].sort().reverse();
  }, [rates]);
  return (
    <Card title="금리 시계열 (예금은행 · 신규취급액 기준 · 월별 · 연 %)">
      <div className="mb-3 flex flex-wrap gap-2">
        <SourceTag source={rates.source} extra={`생성 ${formatIsoDateKst(rates.generated_at)}`} />
      </div>
      <table className="w-full text-sm" data-testid="rates-latest">
        <thead>
          <tr className="border-b border-border text-left text-xs text-ink-muted">
            <th className="py-1.5">key</th>
            <th>항목</th>
            <th>최신</th>
            <th>ECOS 코드</th>
          </tr>
        </thead>
        <tbody>
          {rates.series.map((s) => (
            <tr key={s.key} className="border-b border-border last:border-0">
              <td className="py-1.5">
                <code className="text-xs">{s.key}</code>
              </td>
              <td>{s.label}</td>
              <td className="font-semibold">
                {s.latest.value.toFixed(2)}%{' '}
                <span className="text-xs font-normal text-ink-muted">
                  {formatMonthKo(s.latest.month)}
                </span>
              </td>
              <td className="text-xs text-ink-muted">
                {s.stat_code} / {s.item_code}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <details className="mt-4">
        <summary className="cursor-pointer text-sm text-primary-ink">
          시계열 전체 ({months.length}개월)
        </summary>
        <div className="mt-2 max-h-[420px] overflow-auto">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-white">
              <tr className="border-b border-border text-left text-ink-muted">
                <th className="py-1">월</th>
                {rates.series.map((s) => (
                  <th key={s.key}>{s.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {months.map((m) => (
                <tr key={m} className="border-b border-border">
                  <td className="py-1">{m}</td>
                  {rates.series.map((s) => {
                    const v = s.history.find((h) => h.month === m);
                    return <td key={s.key}>{v ? v.value.toFixed(2) : '—'}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </Card>
  );
}

function ProductsSection({
  products,
  source,
  generatedAt,
}: {
  products: Product[];
  source: DataSource;
  generatedAt: string;
}) {
  const [kind, setKind] = useState<ProductKind>('mortgage');
  const [tier, setTier] = useState<'all' | '1' | '2'>('all');
  const rows = listProducts(products, {
    kind,
    ...(tier === 'all' ? {} : { tier: Number(tier) as 1 | 2 }),
  });
  return (
    <Card title="금융상품">
      <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
        <SourceTag source={source} extra={`생성 ${formatIsoDateKst(generatedAt)}`} />
        <label className="flex items-center gap-1.5">
          종류
          <select
            aria-label="종류"
            className="rounded-control border border-border px-2 py-1"
            value={kind}
            onChange={(e) => setKind(e.target.value as ProductKind)}
          >
            {PRODUCT_KINDS.map((k) => (
              <option key={k} value={k}>
                {KIND_LABEL[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-1.5">
          권역
          <select
            aria-label="권역"
            className="rounded-control border border-border px-2 py-1"
            value={tier}
            onChange={(e) => setTier(e.target.value as 'all' | '1' | '2')}
          >
            <option value="all">전체</option>
            <option value="1">{TIER_LABEL[1]}</option>
            <option value="2">{TIER_LABEL[2]}</option>
          </select>
        </label>
        <span className="text-xs text-ink-muted">
          {PRODUCT_SORT_LABEL} · {rows.length}개
        </span>
      </div>
      <div className="max-h-[560px] overflow-auto">
        <table className="w-full text-sm" data-testid="products-table">
          <thead className="sticky top-0 bg-white">
            <tr className="border-b border-border text-left text-xs text-ink-muted">
              <th className="py-1.5">은행</th>
              <th>상품명</th>
              <th>금리 범위</th>
              <th>유형</th>
              <th>최대 한도</th>
              <th>공시월</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.product_id} className="border-b border-border align-top">
                <td className="py-1.5">
                  {p.bank}
                  <span className="ml-1 text-[11px] text-ink-muted">{p.tier}금융권</span>
                </td>
                <td>{p.name}</td>
                <td>{rateRange(p)}</td>
                <td className="text-xs">{productType(p)}</td>
                <td className="text-xs">
                  {p.max_amount_man === null ? '상품 설명 참고' : formatManWon(p.max_amount_man)}
                </td>
                <td className="text-xs">{p.disclosed_month}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export default function DataPage() {
  const rates = useRates();
  const products = useAllProducts();

  const counts = useMemo(() => {
    if (products.status !== 'ready') return null;
    return PRODUCT_KINDS.map((k) => ({
      kind: k,
      t1: products.data.products.filter((p) => p.kind === k && p.tier === 1).length,
      t2: products.data.products.filter((p) => p.kind === k && p.tier === 2).length,
    }));
  }, [products]);

  return (
    <div className="min-h-screen bg-surface px-10 py-8 font-sans text-ink">
      <div className="mx-auto max-w-[1400px] space-y-4">
        <div className="flex items-baseline gap-3">
          <h1 className="text-2xl font-bold">수집 데이터 확인</h1>
          <span className="rounded bg-ink px-1.5 py-0.5 text-xs text-white">dev</span>
          <Link to="/dev/calc" className="ml-auto text-sm text-primary-ink underline">
            계산 확인
          </Link>
          <Link to="/dev/rules" className="text-sm text-primary-ink underline">
            룰 테이블
          </Link>
        </div>
        <p className="text-sm text-ink-sub">
          금리는 한국은행 ECOS, 상품은 금융감독원 금융상품통합비교공시에서 받은 값을 그대로 보여
          줘요. 가입·신청은 각 금융회사에서 해요.
        </p>

        <Card title="요약">
          <div className="flex flex-wrap gap-6 text-sm">
            <div>
              <p className="text-xs text-ink-muted">금리 생성 시각</p>
              <p data-testid="rates-generated">
                {rates.status === 'ready'
                  ? `${formatIsoDateKst(rates.data.generated_at)} · 시계열 ${rates.data.series.length}개`
                  : rates.status === 'loading'
                    ? '불러오는 중'
                    : '수집 전'}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-muted">상품 생성 시각</p>
              <p data-testid="products-generated">
                {products.status === 'ready'
                  ? `${formatIsoDateKst(products.data.generated_at)} · 전체 ${products.data.products.length}개`
                  : products.status === 'loading'
                    ? '불러오는 중'
                    : '수집 전'}
              </p>
            </div>
            {counts && (
              <table className="text-sm" data-testid="product-counts">
                <thead>
                  <tr className="text-left text-xs text-ink-muted">
                    <th className="pr-4">종류</th>
                    <th className="pr-4">1금융권</th>
                    <th>2금융권</th>
                  </tr>
                </thead>
                <tbody>
                  {counts.map((c) => (
                    <tr key={c.kind}>
                      <td className="pr-4">{KIND_LABEL[c.kind]}</td>
                      <td className="pr-4">{c.t1}</td>
                      <td>{c.t2}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Card>

        {rates.status === 'ready' && <RatesSection rates={rates.data} />}
        {rates.status === 'error' && (
          <NotCollected file="rates.json" cmd="npm run fetch:rates" error={rates.error} />
        )}
        {products.status === 'ready' && (
          <ProductsSection
            products={products.data.products}
            source={products.data.source}
            generatedAt={products.data.generated_at}
          />
        )}
        {products.status === 'error' && (
          <NotCollected
            file="products/*.json"
            cmd="npm run fetch:products"
            error={products.error}
          />
        )}
      </div>
    </div>
  );
}
