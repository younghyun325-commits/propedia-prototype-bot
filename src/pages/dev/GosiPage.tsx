import { useMemo, useState } from 'react';
import { gosiCoverage } from '../../data/gosi';
import { Link } from 'react-router-dom';
import { gangnamLoaders } from '../../data/loadGangnam';
import {
  TIER_CLASS_LABEL,
  deadlineState,
  linkBasisText,
  type PendingReview,
  type ScopeBasis,
} from '../../data/gosi';
import { todaySeoul } from '../../lib/depositNotes';
import { reviewYamlSnippet, type ReviewChoice } from '../../lib/gosiView';

/**
 * 개발용: 계획·사업 고시 근거 확인 화면(/dev/gosi). 사이드바에 넣지 않는다.
 * public/data/gangnam/gosi.json(npm run import:gosi, 프로토타입 추출 결과를 옮긴 것)을 그대로 보여 준다.
 */

const SCOPE_BASIS_TEXT: Record<ScopeBasis, string> = {
  sgg_all: '강남구 전체 법정동(SGG)',
  saenghwal: '같은 지역생활권 법정동(SAENGHWAL)',
  bjd: '법정동 코드 그대로(BJD)',
  parcel_prefix: '필지 PNU 앞 10자리(PARCEL)',
  city_wide: '법정동에 붙이지 않음(SIDO, 시 전체)',
};

/** P9 A-3 검수 대기 표. 버튼은 YAML 조각을 클립보드에 복사만 한다(파일을 쓰지 않는다) */
function ReviewSection({ list, total }: { list: PendingReview[]; total: number }) {
  const [copied, setCopied] = useState<Record<string, ReviewChoice>>({});
  const today = todaySeoul();
  const decided = total - list.length + Object.keys(copied).length;
  const copy = async (p: PendingReview, c: ReviewChoice) => {
    const text = reviewYamlSnippet(p, c, today);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      window.prompt('복사해서 gosi-review.yaml 맨 아래에 붙여 넣으세요', text);
    }
    setCopied((x) => ({ ...x, [p.key]: c }));
  };
  return (
    <section data-testid="gosi-review">
      <h2 className="text-lg font-semibold">검수 대기 {list.length}건</h2>
      <p className="text-sm" data-testid="review-progress">
        {total}건 중 {decided}건 판단함 · 버튼을 누르면 YAML 조각이 복사돼요.
        data-src/manual/gosi-review.yaml 맨 아래에 붙여 넣고 <code>npm run import:gosi</code>를
        실행하세요.
      </p>
      <p className="text-xs text-ink-muted">
        근거 문장만으로 판단이 어려우면 프로토타입을 띄워 적힌 쪽을 보세요. 판단이 어려운 항목은
        skip으로 두면 됩니다.
      </p>
      <table className="mt-2 w-full text-left text-sm" data-testid="review-table">
        <thead className="text-ink-muted">
          <tr>
            <th className="font-normal">제목</th>
            <th className="font-normal">사유</th>
            <th className="font-normal">근거 문장</th>
            <th className="font-normal">문서·쪽</th>
            <th className="font-normal">프로토타입 쪽 경로</th>
            <th className="font-normal">적용 범위</th>
            <th className="font-normal">판단</th>
          </tr>
        </thead>
        <tbody>
          {list.map((p) => (
            <tr key={p.key} className="border-t border-border align-top" data-testid="review-row">
              <td>
                {p.title}
                <p className="text-xs text-ink-muted">
                  {p.key} · {p.item_type}
                  {p.review_kind ? ` · ${p.review_kind}` : ''} · {p.tier}
                </p>
              </td>
              <td className="text-xs">{p.reason}</td>
              <td className="text-xs text-ink-sub">“{p.evidence}”</td>
              <td className="text-xs">
                {p.doc_title ?? p.doc_id}
                {p.gosi_no ? ` · ${p.gosi_no}` : ''}
                {p.published_at ? ` · ${p.published_at}` : ''} · {p.pdf_page}쪽
              </td>
              <td className="text-xs">
                <code>{p.page_path ?? '—'}</code>
              </td>
              <td className="text-xs">
                {p.scope_type} {p.scope_ref.join(', ')}
              </td>
              <td className="whitespace-nowrap">
                {(['accept', 'reject', 'skip'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => void copy(p, c)}
                    className={`mr-1 rounded border px-2 py-0.5 text-xs ${copied[p.key] === c ? 'border-primary-ink bg-primary-soft' : 'border-border'}`}
                    data-testid={`review-${c}`}
                  >
                    {c}
                  </button>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export default function GosiPage() {
  const g = gangnamLoaders.gosi.useData();
  const cx = gangnamLoaders.complexes.useData();
  const [dong, setDong] = useState('');
  const [tier, setTier] = useState('');
  const [basis, setBasis] = useState('');
  const dongName = useMemo(
    () => new Map((cx.data?.complexes ?? []).map((c) => [c.bjd_code, c.dong_name])),
    [cx.data],
  );
  const cxName = useMemo(
    () => new Map((cx.data?.complexes ?? []).map((c) => [c.complex_id, c.name])),
    [cx.data],
  );
  if (g.status !== 'ready')
    return (
      <p className="p-8 text-sm">
        {g.error
          ? `gosi.json을 불러오지 못했어요(${g.error}). npm run import:gosi`
          : '불러오는 중…'}
      </p>
    );
  const f = g.data;
  const items = f.items.filter(
    (i) =>
      (!dong || i.bjd_codes.includes(dong)) &&
      (!tier || `${i.tier}${i.tier_class ? `-${i.tier_class}` : ''}` === tier) &&
      (!basis || i.scope_basis === basis),
  );
  const tiers = [
    ...new Set(f.items.map((i) => `${i.tier}${i.tier_class ? `-${i.tier_class}` : ''}`)),
  ];
  const sel = 'h-8 rounded border border-border px-2 text-sm';

  return (
    <div className="mx-auto max-w-6xl space-y-8 p-8 font-sans text-ink">
      <header>
        <Link to="/dev/estimates" className="text-sm text-primary-ink">
          ← /dev/estimates
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">계획·사업 고시 근거 (개발용)</h1>
        <p className="mt-1 text-sm text-ink-sub">
          {f.source.repo} {f.source.commit?.slice(0, 7) ?? '(커밋 모름)'} · 추출{' '}
          {f.source.extracted_at.from} ~ {f.source.extracted_at.to} · 프로토타입 DB{' '}
          {f.source.db_build_at ?? '—'} · 가져온 날짜 {f.built_on} · 기한 상태는 오늘(
          {todaySeoul()}) 기준
        </p>
        <p className="text-sm" data-testid="gosi-excluded">
          제외: 근거 문장 확인 실패 {f.excluded.evidence_fail} · 검수 대기 {f.excluded.needs_review}{' '}
          · 사람이 reject {f.excluded.manual_rejected} · 검수로 올림 {f.review.accepted} · 참고 순위
          없는 배경 {f.excluded.background_unranked} · 단계 이름표{' '}
          {f.source.stage_labels_from ?? '없음(코드만)'}
        </p>
      </header>

      <section data-testid="gosi-coverage">
        <h2 className="text-lg font-semibold">들어온 고시 범위(coverage)</h2>
        {(() => {
          const c = f.coverage ?? gosiCoverage(f, Object.keys(f.by_bjd).length);
          return (
            <>
              <table className="mt-2 text-sm">
                <tbody>
                  {(
                    [
                      ['문서', c.documents],
                      ['applies 항목', c.items_applies],
                      ['항목·사업이 붙은 동', `${c.dongs_with_items} / ${c.dongs_total}`],
                      ['사업', c.projects],
                      ['검수 대기', c.pending_review],
                    ] as const
                  ).map(([k, v]) => (
                    <tr key={k}>
                      <th className="pr-6 text-left font-normal text-ink-muted">{k}</th>
                      <td>{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-sm text-ink-sub" data-testid="gosi-review-note">
                검수 대기 {c.pending_review}건은 모두 배경(background) 항목이라 통과시켜도 동별 고시
                수는 늘지 않아요. 동별 데이터를 늘리려면 프로토타입에서 강남구 공고·고시 문서를 더
                추출해야 해요.
              </p>
            </>
          );
        })()}
      </section>

      <ReviewSection
        list={f.pending_review}
        total={f.pending_review.length + f.review.accepted + f.review.rejected}
      />

      <section>
        <h2 className="text-lg font-semibold">문서 {f.documents.length}개</h2>
        <table className="mt-2 w-full text-left text-sm">
          <thead className="text-ink-muted">
            <tr>
              <th className="font-normal">ID</th>
              <th className="font-normal">제목</th>
              <th className="font-normal">고시번호</th>
              <th className="font-normal">게시일</th>
              <th className="font-normal">받은 곳</th>
              <th className="font-normal">원문</th>
            </tr>
          </thead>
          <tbody>
            {f.documents.map((d) => (
              <tr key={d.doc_id} className="border-t border-border">
                <td>{d.doc_id}</td>
                <td>{d.short_title ?? d.title}</td>
                <td>{d.gosi_no ?? '—'}</td>
                <td>{d.published_at ?? '—'}</td>
                <td>{d.source_name ?? '—'}</td>
                <td>
                  {d.source_url ? (
                    <a href={d.source_url} target="_blank" rel="noreferrer" className="underline">
                      링크
                    </a>
                  ) : (
                    '—'
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2 className="text-lg font-semibold">
          항목 {items.length}/{f.items.length}
        </h2>
        <div className="mt-2 flex flex-wrap gap-2">
          <select
            className={sel}
            value={dong}
            onChange={(e) => setDong(e.target.value)}
            aria-label="법정동"
          >
            <option value="">법정동 전체</option>
            {Object.keys(f.by_bjd).map((b) => (
              <option key={b} value={b}>
                {dongName.get(b) ?? b}
              </option>
            ))}
          </select>
          <select
            className={sel}
            value={tier}
            onChange={(e) => setTier(e.target.value)}
            aria-label="tier"
          >
            <option value="">tier 전체</option>
            {tiers.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <select
            className={sel}
            value={basis}
            onChange={(e) => setBasis(e.target.value)}
            aria-label="scope_basis"
          >
            <option value="">scope_basis 전체</option>
            {Object.keys(SCOPE_BASIS_TEXT).map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </div>
        <table className="mt-2 w-full text-left text-sm" data-testid="gosi-items">
          <thead className="text-ink-muted">
            <tr>
              <th className="font-normal">항목</th>
              <th className="font-normal">제목</th>
              <th className="font-normal">tier</th>
              <th className="font-normal">붙은 이유(scope_basis)</th>
              <th className="font-normal">법정동</th>
              <th className="font-normal">근거</th>
            </tr>
          </thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.item_key} className="border-t border-border align-top">
                <td>{i.item_key}</td>
                <td>
                  {i.title}
                  {i.summary && <p className="text-xs text-ink-muted">{i.summary}</p>}
                </td>
                <td>
                  {i.tier}
                  {i.tier_class ? ` · ${TIER_CLASS_LABEL[i.tier_class]}` : ''}
                </td>
                <td>
                  {SCOPE_BASIS_TEXT[i.scope_basis]}
                  <p className="text-xs text-ink-muted">
                    {i.scope_type} {i.scope_ref.join(', ')}
                    {i.scope_note ? ` — ${i.scope_note}` : ''}
                  </p>
                </td>
                <td className="text-xs">
                  {i.bjd_codes.length === 0
                    ? '—'
                    : i.bjd_codes.length > 3
                      ? `${i.bjd_codes.length}개 동`
                      : i.bjd_codes.map((b) => dongName.get(b) ?? b).join(', ')}
                </td>
                <td className="text-xs text-ink-sub">
                  “{i.evidence}” ({i.doc_id} {i.pdf_page}쪽)
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2 className="text-lg font-semibold">사업 {f.projects.length}개</h2>
        <table className="mt-2 w-full text-left text-sm" data-testid="gosi-projects">
          <thead className="text-ink-muted">
            <tr>
              <th className="font-normal">사업</th>
              <th className="font-normal">법정동</th>
              <th className="font-normal">단계</th>
              <th className="font-normal">기준일</th>
              <th className="font-normal">기한</th>
              <th className="font-normal">수치</th>
            </tr>
          </thead>
          <tbody>
            {f.projects.map((p) => (
              <tr key={p.project_key} className="border-t border-border align-top">
                <td>
                  {p.name}
                  <p className="text-xs text-ink-muted">{p.project_key}</p>
                </td>
                <td>{dongName.get(p.bjd_code) ?? p.bjd_code}</td>
                <td>
                  {p.sub_stage_code} {p.stage_label ?? ''}
                  {p.sub_status ? ` · ${p.sub_status}` : ''}
                </td>
                <td>{p.stage_as_of}</td>
                <td className="text-xs">
                  {p.deadlines
                    .map(
                      (d) =>
                        `${d.title} ${d.starts_on ?? ''}~${d.due_on} (${deadlineState(d, todaySeoul())})`,
                    )
                    .join(' / ') || '—'}
                </td>
                <td className="text-xs">{p.facts.length}개</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2 className="text-lg font-semibold">단지 연결 {f.complex_links.length}개</h2>
        <table className="mt-2 w-full text-left text-sm" data-testid="gosi-links">
          <thead className="text-ink-muted">
            <tr>
              <th className="font-normal">단지</th>
              <th className="font-normal">사업</th>
              <th className="font-normal">PNU</th>
              <th className="font-normal">연결 근거</th>
            </tr>
          </thead>
          <tbody>
            {f.complex_links.map((l) => (
              <tr key={`${l.complex_id}-${l.project_key}`} className="border-t border-border">
                <td>{cxName.get(l.complex_id) ?? l.complex_id}</td>
                <td>{l.project_key}</td>
                <td>{l.pnu}</td>
                <td>
                  {l.link_basis} — {linkBasisText(l)}
                  {l.verified ? ' (검수 끝)' : ''}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
