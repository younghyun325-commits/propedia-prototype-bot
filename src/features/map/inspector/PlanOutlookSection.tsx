/**
 * P49 C-2 단지 카드 접히는 섹션 "계획대로 되면"(D138). 관련 사업이 있을 때만 생긴다(구역 안 또는 '주변 미래 사업'과 같은 거리 규칙).
 * 자리: "좋은 점·아쉬운 점" 바로 아래, 기본 접힘, P48 섹션 올리기 대상(testId dash-sec-plan). 사업마다 개조식 5줄 이하:
 * 어떤 사업 · 지금 n/13단계(남은 단계) · 계획 숫자(누르면 원문 쪽 — 근거 창 이미지가 있으면 그것) · (구역 밖) 구역까지 직선 n m · [계획대로 지어지면 3D로 보기].
 * 고시 "쉽게 말하면"이 있는 고시면 [쉽게 말하면 보기](근거 창, 상자를 여기 다시 넣지 않음). 사업 카드의 기존 내용은 그대로 — 여기는 요약이고 [사업 카드 보기]로 넘어간다.
 * 시점·가격·수익 문장 없음. 맨 아래 고정 문구.
 */
import { useState } from 'react'
import Accordion from '../../../components/dash/Accordion'
import SourceCard from '../../../components/media/SourceCard'
import TermText from '../../../components/TermText'
import { MEDIA_COPY, distanceText, nearbyRenderingsOf, renderingSource, type NearbyRendering } from '../../../domain/media'
import type { PlanOutlookItem, PlanReady } from '../../../domain/planOutlook'
import { useCardPurpose, usePlanOutlook } from './purposeViewData'
import { PLAN_OUTLOOK_COPY as C } from '../../../lib/prosConsCopy'
import { docByGosiNo, evidenceItemForDoc, gosiPlainLoader, pageImageUrl, pagesManifestLoader } from '../../../lib/pageImage'
import { useMapStore } from '../state/useMapStore'
import { selectFutureProject, showPlanOnMap } from '../future/select'
import { getTilt3dState, tilt3dInput } from '../three/viewState'
import { MAP_FLAGS } from '../flags'
import { useAppLayer } from '../state/appLayer'
import { REVIEW_PENDING_BADGE } from '../future/ids'


/** 머리 요약: "은마아파트 재건축 · 3/9단계"(+ " 외 n곳") — 다른 섹션 요약처럼 글만(말줄임 칸 안에 요소를 두지 않음, 시험은 dash-sec-plan-summary) */
function headText(items: PlanOutlookItem[]): string {
  const first = items[0]!
  const st = first.kind === 'ready' ? first.stage : null
  return C.head(first.name, st?.current ?? null, st?.total ?? null, items.length - 1)
}

function ReadyItem({ it }: { it: PlanReady }) {
  const manifest = pagesManifestLoader.useData()
  const plain = gosiPlainLoader.useData()
  const open = useMapStore((s) => s.openEvidence)
  const setView = useMapStore((s) => s.setView)
  const buildings = useMapStore((s) => s.buildings)
  const webgl2 = useMapStore((s) => s.webgl2)
  const bjd = useAppLayer((s) => s.bjd)
  const can3d = getTilt3dState(tilt3dInput(MAP_FLAGS.tilt3d, buildings, bjd, webgl2 === true)) === 'enabled'
  const docOf = (sourceId: string) => docByGosiNo(plain.data, it.sources.find((s) => s.id === sourceId)?.gosiNo)
  // "쉽게 말하면" 원고가 있는 출처 고시(첫 것)
  const plainDoc = it.sources
    .map((s) => docByGosiNo(plain.data, s.gosiNo))
    .find((d) => !!d && (plain.data?.plain ?? []).some((e) => e.doc_id === d.doc_id))
  return (
    <li className="space-y-0.5 text-xs" data-testid="plan-item" data-id={it.id} data-kind="ready">
      <p data-testid="plan-what">
        {C.whatLead(it.projectKind)}(<span data-role="name">{it.name}</span>)
      </p>
      {it.stage && (
        <p data-testid="plan-stage">
          {C.now(it.stage.current, it.stage.total, it.stage.name)} · {C.left(it.stage.left)}
        </p>
      )}
      {it.numbers.length > 0 && (
        <p data-testid="plan-numbers">
          {C.numbersLead}
          {it.numbers.map((n, i) => {
            const doc = docOf(n.source)
            const img = doc ? pageImageUrl(manifest.data, doc.doc_id, n.page) : null
            const onClick =
              img && doc ? () => open([evidenceItemForDoc(doc, n.page, n.text)], 0) : n.href ? () => void window.open(n.href!, '_blank', 'noopener,noreferrer') : null
            return (
              <span key={n.key}>
                {i > 0 && ' · '}
                {onClick ? (
                  <button type="button" className="text-brand-indigo underline" onClick={onClick} aria-label={`${n.text}, ${n.pageText} 원문 보기`} data-testid="plan-number" data-key={n.key}>
                    <span data-role="name">{n.text}</span>
                  </button>
                ) : (
                  <span data-testid="plan-number" data-key={n.key} title={n.pageText}>
                    <span data-role="name">{n.text}</span>
                    <span className="text-ink-muted" data-role="name">
                      ({n.pageText})
                    </span>
                  </span>
                )}
              </span>
            )
          })}
        </p>
      )}
      {it.inside ? (
        <p className="text-ink-muted" data-testid="plan-inside">
          {C.inside}
        </p>
      ) : (
        <p className="text-ink-muted" data-testid="plan-distance">
          <span data-role="name">{C.distance(it.distanceM)}</span>
        </p>
      )}
      <div className="flex flex-wrap gap-x-2 gap-y-0.5">
        <button
          type="button"
          className="text-brand-indigo hover:underline"
          data-testid={can3d ? 'plan-3d' : 'plan-2d'}
          onClick={() => {
            showPlanOnMap(it)
            if (can3d) setView('3d')
          }}
        >
          {can3d ? C.view3d : C.viewPlan}
        </button>
        {plainDoc && (
          <button type="button" className="text-brand-indigo hover:underline" data-testid="plan-plain" onClick={() => open([evidenceItemForDoc(plainDoc, plainDoc.first_page)], 0)}>
            {C.plain}
          </button>
        )}
        <button type="button" className="text-brand-indigo hover:underline" data-testid="plan-card" onClick={() => selectFutureProject(it.id)}>
          {C.card}
        </button>
      </div>
      {it.review === '검토 전' && <p className="text-ink-muted">{REVIEW_PENDING_BADGE}</p>}
    </li>
  )
}

export default function PlanOutlookSection({ point }: { point: readonly [number, number] | null }) {
  const items = usePlanOutlook(point)
  // P56 D190 카드 글자 예산을 넘는 카드만 머리 요약을 숨김(5단계)
  const { squeeze = 0 } = useCardPurpose()
  if (!items.length) return null
  return (
    <Accordion title={C.title} summary={squeeze >= 5 ? undefined : headText(items)} testId="dash-sec-plan" promote>
      <div className="space-y-2" data-testid="plan-body" data-text-budget="plan-outlook">
        <ul className="space-y-2">
          {items.map((it) =>
            it.kind === 'ready' ? (
              <ReadyItem key={it.id} it={it} />
            ) : (
              <li key={it.id} className="text-xs" data-testid="plan-item" data-id={it.id} data-kind="pending">
                <p>
                  <span data-role="name">{it.name}</span>
                </p>
                <p className="text-ink-muted" data-testid="plan-pending">
                  {C.pending}
                </p>
              </li>
            ),
          )}
        </ul>
        <p className="text-xs text-ink-muted" data-testid="plan-footer">
          {C.footer}
        </p>
      </div>
      {/* P57 D201 "주변 사업 조감도"(섹션 안 맨 아래 — plan-outlook 글자 예산 영역 밖, 기록이 없으면 없음) */}
      <NearbyRenderings items={items} />
    </Accordion>
  )
}

/** P57 D201 구역 안 또는 1km 안 사업 중 조감도 기록이 있는 것, 거리 가까운 순(위치 정보), 최대 3개. 판정·목적과 상관없이 같다 */
export function NearbyRenderings({ items }: { items: readonly PlanOutlookItem[] }) {
  const file = useMapStore((s) => s.future.file)
  const list = nearbyRenderingsOf(items, file?.projects ?? [])
  if (!list.length) return null
  return (
    <section className="mt-2 space-y-2 border-t border-border pt-2 text-xs" data-testid="nearby-renderings" data-count={list.length}>
      <p className="font-semibold text-ink">
        <TermText text={MEDIA_COPY.nearbyTitle} />
      </p>
      <ul className="space-y-2">
        {list.map((n) => (
          <NearbyItem key={n.projectId} n={n} />
        ))}
      </ul>
    </section>
  )
}

function NearbyItem({ n }: { n: NearbyRendering }) {
  const [more, setMore] = useState(false)
  const [first, ...rest] = n.renderings
  return (
    <li className="space-y-1" data-testid="nearby-rendering" data-id={n.projectId} data-inside={n.inside ? '1' : '0'}>
      <p>
        <span className="font-semibold" data-role="name">
          {n.projectName}
        </span>
        <span className="ml-1 text-ink-muted" data-role="name" data-testid="nearby-rendering-distance">
          {distanceText(n.inside, n.distanceM)}
        </span>
      </p>
      {first && <SourceCard src={renderingSource(first)} draft testId="nearby-rendering-card" />}
      {rest.length > 0 &&
        (more ? (
          rest.map((r) => <SourceCard key={r.id} src={renderingSource(r)} draft testId="nearby-rendering-card" />)
        ) : (
          <button type="button" className="text-brand-indigo hover:underline" onClick={() => setMore(true)} data-testid="nearby-rendering-more">
            {MEDIA_COPY.moreSource(rest.length)}
          </button>
        ))}
    </li>
  )
}
