import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatManWon } from '../../data/format';
import {
  GoldsetPageDataSchema,
  applyReviews,
  goldsetAccuracy,
  goldsetToYaml,
  type GoldsetPageData,
  type GoldsetReview,
} from '../../data/goldset';

/**
 * 개발용: 단지 매칭 골드셋 확인 화면(/dev/goldset). 사이드바에 넣지 않는다.
 * 데이터는 개발·미리보기 서버만 /data/dev/goldset.json으로 준다(운영 빌드에는 없다).
 * 확인 결과는 이 브라우저 localStorage에만 저장하고, [YAML 내보내기]로 evals/goldset/complexes.yaml을 덮어쓴다.
 */

const GOLDSET_STORAGE_KEY = 'propedia-goldset-review-v1';
const METHOD_LABEL: Record<string, string> = {
  pnu_name: 'PNU+이름',
  pnu_only: 'PNU 단독',
  pnu_buildyear: 'PNU+건축연도',
  bjd_name: '법정동+이름',
};

function loadReviews(): Record<string, GoldsetReview> {
  try {
    const raw = localStorage.getItem(GOLDSET_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, GoldsetReview>) : {};
  } catch {
    return {};
  }
}

function saveReviews(r: Record<string, GoldsetReview>): void {
  try {
    localStorage.setItem(GOLDSET_STORAGE_KEY, JSON.stringify(r));
  } catch {
    // 저장이 막힌 브라우저면 이번 화면에서만 유지한다
  }
}

type Load =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: GoldsetPageData };

const CHOICES: { value: boolean | null; label: string; testId: string }[] = [
  { value: true, label: '맞음', testId: 'yes' },
  { value: false, label: '틀림', testId: 'no' },
  { value: null, label: '모르겠음', testId: 'unsure' },
];

export default function GoldsetPage() {
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [reviews, setReviews] = useState<Record<string, GoldsetReview>>(loadReviews);

  useEffect(() => {
    let alive = true;
    fetch('/data/dev/goldset.json', { cache: 'no-store' })
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const parsed = GoldsetPageDataSchema.safeParse(await r.json());
        if (!parsed.success) throw new Error('형식이 맞지 않아요');
        if (alive) setLoad({ status: 'ready', data: parsed.data });
      })
      .catch((e: unknown) => {
        if (alive)
          setLoad({ status: 'error', message: e instanceof Error ? e.message : String(e) });
      });
    return () => {
      alive = false;
    };
  }, []);

  const update = (aptSeq: string, patch: Partial<GoldsetReview>, base: GoldsetReview) => {
    setReviews((prev) => {
      const next = { ...prev, [aptSeq]: { ...base, ...prev[aptSeq], ...patch } };
      saveReviews(next);
      return next;
    });
  };

  const items = useMemo(() => (load.status === 'ready' ? load.data.items : []), [load]);
  const merged = useMemo(
    () =>
      applyReviews(
        items.map((x) => x.item),
        reviews,
      ),
    [items, reviews],
  );
  const decided = items.filter(
    (x) => reviews[x.item.apt_seq] !== undefined || x.item.human_checked !== null,
  ).length;
  const acc = goldsetAccuracy(merged);

  const exportYaml = () => {
    const blob = new Blob([goldsetToYaml(merged)], { type: 'text/yaml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'complexes.yaml';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-surface px-4 py-8 font-sans text-ink md:px-10">
      <div className="mx-auto max-w-6xl space-y-4">
        <header className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold">단지 매칭 골드셋 확인</h1>
          <span className="rounded bg-ink px-1.5 py-0.5 text-xs text-white">dev</span>
          <Link to="/dev/complexes" className="ml-auto text-sm text-primary-ink underline">
            단지 확인
          </Link>
        </header>
        <p className="text-sm text-ink-sub">
          실거래 이름과 K-apt 이름이 같은 단지인지 확인해요. 결과는 이 브라우저에만 저장돼요. 끝나면
          [YAML 내보내기]로 받은 파일을 <code>evals/goldset/complexes.yaml</code>에 덮어쓰고{' '}
          <code>npm run eval:matching</code>을 실행하세요.
        </p>
        {load.status === 'loading' && <p role="status">불러오는 중…</p>}
        {load.status === 'error' && (
          <p role="status" className="rounded-card bg-warn-bg px-4 py-3 text-sm text-warn-text">
            골드셋을 불러오지 못했어요({load.message}). 이 화면은 <code>npm run dev</code> 또는{' '}
            <code>npm run preview</code>에서만 열려요.
          </p>
        )}
        {load.status === 'ready' && (
          <>
            <div
              className="sticky top-0 z-10 flex flex-wrap items-center gap-4 rounded-card border border-border bg-white px-5 py-3"
              data-testid="goldset-progress"
            >
              <p className="text-sm font-semibold">
                확인 {decided}/{items.length}
              </p>
              <p className="text-sm text-ink-sub">
                맞음 {acc.correct} · 틀림 {acc.wrong} · 정확도{' '}
                {acc.accuracy === null ? '검수 전' : `${(acc.accuracy * 100).toFixed(1)}%`}
              </p>
              <button
                type="button"
                onClick={exportYaml}
                className="ml-auto rounded-card bg-ink px-4 py-2 text-sm font-semibold text-white"
              >
                YAML 내보내기
              </button>
            </div>
            <ol className="space-y-3">
              {items.map(({ item, context }, i) => {
                const base: GoldsetReview = { human_checked: item.human_checked, note: item.note };
                const r = reviews[item.apt_seq];
                const cur = r ?? base;
                const isDecided = r !== undefined || item.human_checked !== null;
                return (
                  <li
                    key={item.apt_seq}
                    className="rounded-card border border-border bg-white px-5 py-4"
                    data-testid={`goldset-item-${item.apt_seq}`}
                  >
                    <div className="grid gap-4 text-sm md:grid-cols-2">
                      <div>
                        <p className="text-xs text-ink-muted">
                          {i + 1}. 실거래 · {item.apt_seq}
                        </p>
                        <p className="text-base font-semibold">{item.trade_name}</p>
                        <p className="text-xs text-ink-sub">
                          건축연도 {context?.trade_build_year ?? '—'} · 36개월 매매{' '}
                          {item.trade_count}건
                        </p>
                        <table className="mt-2 w-full text-xs">
                          <thead className="text-left text-ink-muted">
                            <tr>
                              <th className="py-0.5">최근 계약일</th>
                              <th>전용면적</th>
                              <th>층</th>
                              <th>금액</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(context?.recent_trades ?? []).map((t, j) => (
                              <tr key={j} className="border-t border-border">
                                <td className="py-0.5">{t.contract_date}</td>
                                <td>{t.area_m2}㎡</td>
                                <td>{t.floor}</td>
                                <td>{formatManWon(t.price_man)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div>
                        <p className="text-xs text-ink-muted">K-apt · {item.kapt_code}</p>
                        <p className="text-base font-semibold">{item.kapt_name}</p>
                        <p className="text-xs text-ink-sub">
                          사용승인 {context?.kapt_approved_on ?? '—'} · 세대수{' '}
                          {context?.kapt_households ?? '—'}
                        </p>
                        <dl className="mt-2 grid grid-cols-[5rem_1fr] gap-y-0.5 text-xs">
                          <dt className="text-ink-muted">법정동</dt>
                          <dd>
                            {context?.dong_name || '—'} ({context?.bjd_code || '—'})
                          </dd>
                          <dt className="text-ink-muted">지번</dt>
                          <dd>{context?.jibun || '—'}</dd>
                          <dt className="text-ink-muted">PNU</dt>
                          <dd>{item.pnu ?? '—'}</dd>
                          <dt className="text-ink-muted">매칭 방법</dt>
                          <dd>{METHOD_LABEL[item.match_method] ?? item.match_method}</dd>
                        </dl>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <div role="radiogroup" aria-label="같은 단지인가요" className="flex gap-2">
                        {CHOICES.map((c) => {
                          const on = isDecided && cur.human_checked === c.value;
                          return (
                            <button
                              key={c.label}
                              type="button"
                              role="radio"
                              aria-checked={on}
                              data-testid={`goldset-${c.testId}-${item.apt_seq}`}
                              onClick={() => update(item.apt_seq, { human_checked: c.value }, base)}
                              className={`rounded-card border px-3 py-1.5 text-sm ${
                                on
                                  ? 'border-ink bg-ink text-white'
                                  : 'border-border bg-white text-ink'
                              }`}
                            >
                              {c.label}
                            </button>
                          );
                        })}
                      </div>
                      <input
                        type="text"
                        aria-label="메모"
                        placeholder="메모(틀림이면 이유)"
                        value={cur.note}
                        onChange={(e) => update(item.apt_seq, { note: e.target.value }, base)}
                        className="min-w-0 flex-1 rounded-card border border-border px-3 py-1.5 text-sm"
                      />
                    </div>
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </div>
    </div>
  );
}
