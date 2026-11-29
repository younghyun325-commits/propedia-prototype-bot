/**
 * P37 D 미래 사업 카드(인스펙터, 지연 로드). 구조 = 머리 / 핵심 숫자 3개 / 접히는 섹션(기본 접힘, 제목 줄에 한 줄 요약) — P38 대시보드 부품으로 감싸기 쉽게.
 * - FutureProjectCard: sel=future:{id}(지금 지도 사업과 같은 곳이 아닌 미래 사업)
 * - FutureSection: 지금 지도 사업 카드 맨 위의 '미래 모습' 섹션(같은 곳, 새 결정 4) 또는 자료 대기 한 줄
 * - FutureNearby: 단지 인스펙터 "1km 안의 미래 사업 n곳"(단지 중심에서 구역 경계까지, 새 결정 2)
 * 문구·표 행은 cardModel.ts(순수). 가격·시세 영향·판단 말을 쓰지 않는다(사실·근거·원문 쪽만).
 */
import { useState } from 'react'
import { X } from 'lucide-react'
import Accordion from '../../../components/dash/Accordion'
import StatTile from '../../../components/dash/StatTile'
import RuleMark from '../../../components/RuleMark'
import type { FutureNumber, FutureProjectOut, FutureRenderingOut } from '../../../data/future'
import SourceCard from '../../../components/media/SourceCard'
import { MEDIA_COPY, renderingSource } from '../../../domain/media'
import { useFeed, type FeedItem } from '../api/map'
import { useMapStore } from '../state/useMapStore'
import { Badge } from '../inspector/parts'
import { docByGosiNo, evidenceItemForDoc, gosiPlainLoader, pageImageUrl, pagesManifestLoader } from '../../../lib/pageImage'
import { FIXTURE_BANNER, FLOOR_HEIGHT_RULE_KEY, FUTURE_NOTICE, NEARBY_BASIS, NEARBY_M, PRECISION_HELP, PRECISION_LABEL, futureFixtureMode } from './ids'
import { MASSING_COPY, drawableProjects, futureForExisting, nearbyFutureProjects, pageLink, stageLine } from './model'
import { preNoticeText } from './preNotice'
import {
  DRAFT_NOTE_FALLBACK, NOT_IN_GOSI, PENDING_LINE, coreStats, fmtNum, numberCount, numberRows, relatedGosi, renderingsSummary, sectionSummary, statSub,
  type FloorRule,
} from './cardModel'
import { goToFeedItem, selectFutureProject, showPlanOnMap } from './select'

/** 원문 쪽: 주소가 있으면 새 창 링크(PDF면 #page=n), 없으면 글만 */
function SourceLink({ p, n }: { p: Pick<FutureProjectOut, 'sources'>; n: FutureNumber }) {
  const src = p.sources.find((s) => s.id === n.source)
  const l = pageLink(n.url, n.page)
  return (
    <span data-testid="future-source">
      {src?.title && (
        <span className="block truncate text-ink-muted" title={src.title}>
          {src.title}
        </span>
      )}
      {l.href ? (
        <a href={l.href} target="_blank" rel="noopener noreferrer" className="underline" data-testid="future-page-link" data-pdf={l.pdf ? '1' : '0'}>
          {l.pageText}
        </a>
      ) : (
        <span data-testid="future-page-text">{l.pageText}</span>
      )}
    </span>
  )
}

/**
 * 핵심 숫자 3개. P45 C-3: 그 쪽의 원문 이미지가 있으면(출처 고시 번호 → 문서 → manifest) 근거 창으로 연다.
 * 이미지가 없을 때만 지금처럼 원문 쪽 새 창(주소가 없으면 쪽 번호 글만).
 */
function CoreStats({ p }: { p: FutureProjectOut }) {
  const manifest = pagesManifestLoader.useData()
  const plain = gosiPlainLoader.useData()
  const open = useMapStore((s) => s.openEvidence)
  return (
    <div className="grid grid-cols-3 gap-2" data-testid="future-core">
      {coreStats(p).map((t) => {
        if (!t.n) return <StatTile key={t.key} testId={`future-stat-${t.key}`} label={t.label} value={NOT_IN_GOSI} tone="muted" />
        const s = statSub(t.n)
        const v = fmtNum(t.n.value, t.unit)
        const doc = docByGosiNo(plain.data, p.sources.find((x) => x.id === t.n!.source)?.gosi_no)
        const img = doc ? pageImageUrl(manifest.data, doc.doc_id, t.n.page) : null
        const onClick = img && doc
          ? () => open([evidenceItemForDoc(doc, t.n!.page, t.label)], 0)
          : s.href
            ? () => void window.open(s.href!, '_blank', 'noopener,noreferrer')
            : undefined
        return (
          <StatTile
            key={t.key}
            testId={`future-stat-${t.key}`}
            label={t.label}
            value={v}
            sub={s.pageText}
            onClick={onClick}
            ariaLabel={img ? `${t.label} ${v}, ${s.pageText} 원문 보기` : s.href ? `${t.label} ${v}, ${s.pageText} 새 창으로 열기` : undefined}
          />
        )
      })}
    </div>
  )
}

/** 단계 줄: 목록 이름 그대로(쉬운 설명은 P45), 지나온 단계 채운 점 · 지금 강조 · 남은 단계 빈 점 */
function StageLine({ p }: { p: FutureProjectOut }) {
  return (
    <ol className="space-y-1 text-xs" data-testid="future-stages">
      {stageLine(p.kind, p.stage_index).map((s) => (
        <li key={s.name} className="flex items-center gap-2" data-state={s.state} aria-current={s.state === 'current' ? 'step' : undefined}>
          <span
            aria-hidden="true"
            className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full border-2 border-brand-indigo ${s.state === 'todo' ? 'bg-white' : 'bg-brand-indigo'} ${s.state === 'current' ? 'ring-2 ring-brand-indigo/30' : ''}`}
          />
          <span className={s.state === 'current' ? 'font-semibold' : s.state === 'todo' ? 'text-ink-muted' : ''}>{s.name}</span>
          {s.state === 'current' && <span className="text-ink-muted">(지금)</span>}
        </li>
      ))}
    </ol>
  )
}

/** 숫자 표: 항목 · 값 · 원문(출처 제목 + 쪽) · 검토 상태 */
function NumbersTable({ p, rule }: { p: FutureProjectOut; rule: FloorRule }) {
  return (
    <table className="w-full border-collapse text-xs" data-testid="future-numbers">
      <thead className="text-left text-ink-muted">
        <tr>
          <th scope="col" className="py-1 pr-2 font-medium">항목</th>
          <th scope="col" className="py-1 pr-2 font-medium">값</th>
          <th scope="col" className="py-1 pr-2 font-medium">원문</th>
          <th scope="col" className="py-1 font-medium">검토</th>
        </tr>
      </thead>
      <tbody>
        {numberRows(p, rule).map((r) => (
          <tr key={r.key} className="border-t border-ink/10 align-top" data-testid="future-number-row" data-key={r.key}>
            <td className="py-1 pr-2">{r.label}</td>
            <td className="py-1 pr-2 tabular-nums">
              {r.heightRule ? (
                <span data-testid="future-height-rule">
                  {r.text}
                  <RuleMark rules={[{ rule_key: FLOOR_HEIGHT_RULE_KEY, verified: rule.verified, value_null: rule.m === null }]} testId="future-height-rule-mark" />
                </span>
              ) : (
                r.text
              )}
              {r.n?.note && (
                <span className="block text-xs text-ink-muted" data-testid="future-number-note">
                  {r.n.note}
                </span>
              )}
            </td>
            <td className="max-w-[9rem] py-1 pr-2">
              <SourceLink p={p} n={r.n} />
            </td>
            <td className="whitespace-nowrap py-1">{p.review.status}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** 조감도: link_only = 출처 카드(이미지·썸네일을 불러오지 않음), kogl_1·permission = 이미지 + 출처 + 초안 안내(+ 허락 범위) */
export function RenderingsBody({ items }: { items: readonly FutureRenderingOut[] }) {
  return (
    <ul className="space-y-2" data-testid="future-renderings">
      {items.map((r) =>
        // P57 5-1·5-2 link_only = 공통 출처 카드(기관·제목·날짜·원문 링크·이미지 안 싣는 까닭·초안 문장·확인 전 배지)
        r.rights === 'link_only' ? (
          <li key={r.id} data-testid="future-rendering" data-rights={r.rights}>
            <SourceCard src={renderingSource(r)} draft linkTestId="future-rendering-link" />
          </li>
        ) : (
        <li key={r.id} className="rounded-lg bg-white/70 p-2 text-xs" data-testid="future-rendering" data-rights={r.rights}>
          {r.image && (
            <figure className="mb-1">
              <img src={`/${r.image.replace(/^public\//, '')}`} loading="lazy" decoding="async" alt={`${r.title} 조감도`} className="w-full rounded" />
              <figcaption className="mt-1 text-ink-muted" data-testid="future-rendering-note">
                {r.caption_note || DRAFT_NOTE_FALLBACK}
              </figcaption>
            </figure>
          )}
          <p className="font-semibold">{r.title}</p>
          <p className="text-ink-muted">
            {r.publisher} · {r.date ? r.date.replaceAll('-', '.') : MEDIA_COPY.noDate}
          </p>
          {r.rights === 'permission' && r.permission_scope && (
            <p className="text-ink-muted" data-testid="future-rendering-scope">
              허락 범위: {r.permission_scope}
            </p>
          )}
          <a href={r.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block font-semibold underline" data-testid="future-rendering-link">
            원문에서 보기 ↗
          </a>
        </li>
        ),
      )}
    </ul>
  )
}

function RelatedGosi({ items }: { items: readonly FeedItem[] }) {
  if (!items.length)
    return (
      <p className="text-xs text-ink-muted" data-testid="future-gosi-none">
        피드에 연결된 고시가 아직 없어요
      </p>
    )
  return (
    <ul className="space-y-1" data-testid="future-gosi">
      {items.map((it) => (
        <li key={it.doc_id}>
          <button
            type="button"
            onClick={() => goToFeedItem(it.doc_id)}
            className="w-full rounded-lg bg-white/70 p-2 text-left text-xs hover:bg-white"
            data-testid="future-gosi-item"
            data-doc={it.doc_id}
          >
            <span className="block font-semibold">{it.short_title ?? it.title}</span>
            <span className="text-ink-muted">
              {it.gosi_no ?? ''} · {it.published_at.replaceAll('-', '.')}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

/** 근거 수준 배지: 누르거나 포커스하면 뜻 */
function PrecisionBadge({ precision }: { precision: 'A' | 'B' }) {
  const [show, setShow] = useState(false)
  const id = `future-precision-help-${precision}`
  return (
    <span className="inline-flex flex-col">
      <button
        type="button"
        className="rounded-full bg-brand-sky/20 px-2 py-0.5 text-xs font-semibold text-ink"
        aria-describedby={id}
        aria-expanded={show}
        onClick={() => setShow((v) => !v)}
        onFocus={() => setShow(true)}
        onBlur={() => setShow(false)}
        data-testid="future-precision"
        data-precision={precision}
      >
        {PRECISION_LABEL[precision]}
      </button>
      <span id={id} role="note" hidden={!show} className="mt-1 text-xs text-ink-muted" data-testid="future-precision-help">
        {PRECISION_HELP[precision]}
      </span>
    </span>
  )
}

const NO_RULE: FloorRule = { rule_key: 'future.floor_height_m', m: null, verified: false }

/** sel=future:{id} 사업 카드 */
export function FutureProjectCard({ id }: { id: string }) {
  const file = useMapStore((s) => s.future.file)
  const rule = file?.floor_height_rule ?? NO_RULE
  const feed = useFeed().data?.items
  const p = drawableProjects(file).find((x) => x.id === id)
  if (!p)
    return (
      <div className="p-4 text-sm" data-testid="future-card-missing" role="status">
        미래 사업 자료를 찾지 못했어요
      </div>
    )
  const gosi = relatedGosi(p, feed ?? [])
  return (
    <article className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4" data-testid="future-card" data-project={p.id} aria-labelledby="future-card-title">
      {__FUTURE_FIXTURE__ && futureFixtureMode() && (
        <p className="rounded-lg bg-warn-bg px-2 py-1 text-xs font-semibold text-warn-text" role="note" data-testid="future-fixture-banner">
          {FIXTURE_BANNER}
        </p>
      )}
      <header className="space-y-1" data-testid="future-card-head">
        <div className="flex items-start gap-2">
          <h2 id="future-card-title" className="min-w-0 flex-1 text-base font-semibold leading-snug">
            {p.name}
          </h2>
          <button
            type="button"
            aria-label="닫기"
            onClick={() => useMapStore.getState().clearSelection()}
            className="shrink-0 rounded p-1 hover:bg-white/70"
            data-testid="future-card-close"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="flex flex-wrap items-start gap-1.5 text-xs">
          <span className="text-ink-muted" data-testid="future-kind">
            {p.kind}
          </span>
          <PrecisionBadge precision={p.precision} />
          <Badge text={p.review.status} tone={p.review.status === '검토 전' ? 'warn' : 'muted'} testId="future-review" />
        </div>
      </header>
      <MassingNote project={p.id} />
      <CoreStats p={p} />
      <Accordion title="단계" summary={`지금: ${p.stage}`} testId="future-acc-stage">
        <StageLine p={p} />
      </Accordion>
      <Accordion title="숫자" summary={`숫자 ${numberCount(p, rule)}개 · 모두 원문 쪽 있음`} testId="future-acc-numbers">
        <NumbersTable p={p} rule={rule} />
      </Accordion>
      {p.renderings.length > 0 && (
        <Accordion title="조감도" summary={renderingsSummary(p.renderings)} testId="future-acc-renderings">
          <RenderingsBody items={p.renderings} />
        </Accordion>
      )}
      <Accordion title="관련 고시" summary={`고시 ${gosi.length}건`} testId="future-acc-gosi">
        <RelatedGosi items={gosi} />
      </Accordion>
      <p className="text-xs text-ink-muted" data-testid="future-card-notice">
        {FUTURE_NOTICE}
      </p>
    </article>
  )
}

/**
 * P60 계획 모형이 있으면(받았으면) 카드에 한 묶음: '추정·확인 전' 배지(확인 전) · "계획 도면을 보고 만든 추정 모형이에요. 실제와 다를 수 있어요." · 출처 링크.
 * 모형이 없으면(LOD0 육면체) 아무것도 그리지 않는다.
 */
export function MassingNote({ project }: { project: string }) {
  const m = useMapStore((s) => s.massing[project])
  if (!m) return null
  return (
    <div className="space-y-1 rounded-lg bg-white/70 p-2 text-xs" data-testid="massing-note" data-lod={m.lod} data-confirmed={m.confirmed ? '1' : '0'}>
      <p className="flex flex-wrap items-center gap-1.5">
        {!m.confirmed && <Badge text={MASSING_COPY.badge} tone="warn" testId="massing-badge" />}
        <span data-testid="massing-note-text">{MASSING_COPY.cardNote}</span>
      </p>
      {MASSING_COPY.planStage[m.plan_stage ?? 'unknown'] && (
        <p className="text-ink-muted" data-testid="massing-plan-stage" data-plan-stage={m.plan_stage ?? 'unknown'}>
          {MASSING_COPY.planStage[m.plan_stage ?? 'unknown']}
        </p>
      )}
      <p className="text-ink-muted" data-testid="massing-sources">
        {MASSING_COPY.sourcesTitle}:{' '}
        {m.sources.map((s, i) => (
          <span key={s.id} data-role="name">
            {i > 0 && ' · '}
            {s.url ? (
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline" data-testid="massing-source-link">
                {s.title}
              </a>
            ) : (
              s.title
            )}
          </span>
        ))}
        {m.sources.some((s) => s.pre_notice) && (
          <span className="block" data-testid="massing-pre-notice">
            {preNoticeText(m)}
          </span>
        )}
      </p>
    </div>
  )
}

/** 지금 지도 사업 카드의 '미래 모습' 섹션(같은 곳) 또는 자료 대기 한 줄. 해당 없으면 아무것도 그리지 않음 */
export function FutureSection({ featureId }: { featureId: string }) {
  const key = useMapStore((s) => s.projectKeys[featureId])
  const file = useMapStore((s) => s.future.file)
  const open = useMapStore((s) => s.futureSectionOpen)
  const r = futureForExisting(file, key)
  if (!r) return null
  if (r.kind === 'pending')
    return (
      <p className="mb-2 rounded-xl bg-white/65 p-2 text-xs text-ink-muted" role="note" data-testid="future-pending-line" data-project={r.id}>
        {PENDING_LINE}
      </p>
    )
  const p = r.project
  const rule = file?.floor_height_rule ?? NO_RULE
  return (
    <div className="mb-2" data-testid="future-section-wrap">
      <Accordion key={open ? 'open' : 'closed'} title="미래 모습" summary={sectionSummary(p)} defaultOpen={open} testId="future-section">
        <div className="space-y-2">
          <MassingNote project={p.id} />
          <CoreStats p={p} />
          <NumbersTable p={p} rule={rule} />
          {p.renderings.length > 0 && <RenderingsBody items={p.renderings} />}
          <button
            type="button"
            onClick={() => showPlanOnMap(p)}
            className="rounded-control bg-brand-indigo px-3 py-1.5 text-xs font-semibold text-white"
            data-testid="future-show-plan"
          >
            지도에서 계획 보기
          </button>
          <p className="text-xs text-ink-muted">{FUTURE_NOTICE}</p>
        </div>
      </Accordion>
    </div>
  )
}

/** 단지 인스펙터 "1km 안의 미래 사업 n곳"(사실만: 이름·거리·근거 수준·검토 상태). 그릴 미래 사업이 0건이면 그리지 않음 */
export function FutureNearby({ point }: { point: readonly [number, number] }) {
  const status = useMapStore((s) => s.future.status)
  const file = useMapStore((s) => s.future.file)
  if (status !== 'ready') return null
  const list = nearbyFutureProjects(point, drawableProjects(file))
  const km = NEARBY_M / 1000
  return (
    <section className="space-y-1 border-b border-ink/10 px-4 py-3 text-xs" data-testid="future-nearby" data-count={list.length}>
      <p className="font-semibold" data-testid="future-nearby-title">
        {list.length ? `${km}km 안의 미래 사업 ${list.length}곳` : `${km}km 안에 등록된 미래 사업이 없어요`}
      </p>
      <p className="text-ink-muted">거리 기준: {NEARBY_BASIS}</p>
      {list.length > 0 && (
        <details data-testid="future-nearby-list">
          <summary className="cursor-pointer text-ink-muted">목록 보기</summary>
          <ul className="mt-1 space-y-1">
            {list.map(({ project: p, distanceM }) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => selectFutureProject(p.id)}
                  className="w-full rounded-lg bg-white/70 p-2 text-left hover:bg-white"
                  data-testid="future-nearby-item"
                  data-project={p.id}
                >
                  <span className="block font-semibold">{p.name}</span>
                  <span className="text-ink-muted">
                    {distanceM === 0 ? '구역 안' : `${distanceM.toLocaleString('ko-KR')}m`} · {PRECISION_LABEL[p.precision]} · {p.review.status}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
