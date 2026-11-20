/**
 * P19 F 자료 출처 화면(/sources, 공개). 자료마다 카드 하나: 이름·제공 기관·데이터 ID·사용한 항목·기준일·이용 조건 요지·원 사이트·이 앱에서 한 가공.
 * 카드 내용은 src/config/dataSources.ts 한 곳. 첫 화면 묶음에 넣지 않고 지연 로드한다(lazyScreens.tsx SourcesLazy).
 * 원 사이트 링크는 검색어 없이 페이지만, 새 탭, referrer 없음.
 */
import { Link } from 'react-router-dom';
import { BANK_LOGO_NOTE, DATA_SOURCE_CARDS, SOURCES_DISCLAIMER, TERMS_PENDING, UNUSED_SOURCES } from '../config/dataSources';
import { DISCLAIMER_TEXT } from '../components/Disclaimer';

export const SOURCES_TITLE = '자료 출처와 이용 조건';

export default function SourcesPage() {
  return (
    <div className="min-h-screen bg-surface font-sans text-ink">
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-8">
        <Link to="/analyze/conditions" className="text-sm text-primary-ink underline">
          분석 화면으로 돌아가기
        </Link>
        <h1 className="mt-4 text-title">{SOURCES_TITLE}</h1>
        <p className="mt-2 text-sm font-semibold text-ink" data-testid="sources-disclaimer">
          {SOURCES_DISCLAIMER}
        </p>
        <p className="mt-1 text-sm text-ink-sub">
          이용 조건은 확인한 것만 적었어요. 아직 확인하지 못한 자료는 &ldquo;{TERMS_PENDING}&rdquo;이라고 적었어요. 입력하신 재산·소득·대출 값은 이 브라우저 밖으로 보내지 않아요.
        </p>
        <p className="mt-1 text-sm text-ink-sub" data-testid="sources-bank-logo-note">
          {BANK_LOGO_NOTE}
        </p>
        <ul className="mt-6 space-y-4">
          {DATA_SOURCE_CARDS.map((c) => (
            <li key={c.id} className="rounded-card border border-border bg-white p-4 text-sm" data-testid="source-card" data-source-id={c.id}>
              <h2 className="text-base font-semibold">{c.name}</h2>
              <dl className="mt-2 grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-[8rem_1fr]">
                <dt className="text-ink-muted">제공 기관</dt>
                <dd>{c.provider}</dd>
                {c.ids.length > 0 && (
                  <>
                    <dt className="text-ink-muted">데이터 ID</dt>
                    <dd data-testid="source-ids">{c.ids.join(' · ')}</dd>
                  </>
                )}
                <dt className="text-ink-muted">사용한 항목</dt>
                <dd>{c.used}</dd>
                <dt className="text-ink-muted">기준일</dt>
                <dd data-testid="source-asof">{c.asOf}</dd>
                <dt className="text-ink-muted">이용 조건</dt>
                <dd data-testid="source-terms">{c.terms}</dd>
                <dt className="text-ink-muted">원 사이트</dt>
                <dd>
                  <a href={c.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="break-all text-primary-ink underline" data-testid="source-link">
                    {c.url}
                  </a>
                </dd>
                {c.links && c.links.length > 0 && (
                  <>
                    <dt className="text-ink-muted">근거 링크</dt>
                    <dd>
                      <ul className="space-y-0.5">
                        {c.links.map((l) => (
                          <li key={l.url}>
                            <a href={l.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="break-all text-primary-ink underline" data-testid="source-link">
                              {l.title}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </dd>
                  </>
                )}
                <dt className="text-ink-muted">이 앱에서 한 가공</dt>
                <dd>
                  <ul className="list-disc pl-4">
                    {c.processing.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                </dd>
              </dl>
            </li>
          ))}
        </ul>
        <section className="mt-8 text-sm" data-testid="sources-unused">
          <h2 className="text-base font-semibold">검토했지만 지금은 쓰지 않는 자료</h2>
          <ul className="mt-2 space-y-1">
            {UNUSED_SOURCES.map((u) => (
              <li key={u.name}>
                <span className="font-medium">{u.name}</span> <span className="text-ink-muted">({u.ids.join(' · ')})</span> — {u.reason}
              </li>
            ))}
          </ul>
        </section>
        <p className="mt-8 text-xs leading-5 text-ink-muted">{DISCLAIMER_TEXT}</p>
      </main>
    </div>
  );
}
