import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { gangnamLoaders } from '../../data/loadGangnam';
import { LINK_BASIS_TEXT, TIER_CLASS_LABEL, type ScopeBasis } from '../../data/gosi';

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
          {f.source.db_build_at ?? '—'} · 빌드 날짜 {f.built_on}(기한 상태 기준)
        </p>
        <p className="text-sm" data-testid="gosi-excluded">
          제외: 근거 문장 확인 실패 {f.excluded.evidence_fail} · 검수 필요 {f.excluded.needs_review}{' '}
          · 참고 순위 없는 배경 {f.excluded.background_unranked} · 단계 이름표{' '}
          {f.source.stage_labels_from ?? '없음(코드만)'}
        </p>
      </header>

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
                    .map((d) => `${d.title} ${d.starts_on ?? ''}~${d.due_on} (${d.status})`)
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
                  {l.link_basis} — {LINK_BASIS_TEXT[l.link_basis]}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
