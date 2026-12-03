/**
 * P30 E-4 인스펙터 규제 화면(세 규제: 서울 전역 아파트 토지거래허가구역·조정대상지역·투기과열지구).
 * 문구는 모두 regulations.yaml(regulationText)에서 만든다. 자료 파일(feature/regulation/D6~D8)의 원래 문구는 보이지 않고
 * 원문은 "원문 보기" 링크(자료에 적힌 공고 주소)로만 연다. 위에서 아래로:
 * 쉬운 설명 → 어디에 → 무엇에(토지거래허가만) → 언제부터·언제까지 → 나에게 무슨 뜻인가요?(slot) → 출처·확인한 날 → 고정 안내.
 */
import type { ReactNode } from 'react'
import type { Regulation } from '../../../data/regulations'
import { regulationText, REGULATION_CAUTION } from '../../../lib/regulationText'
import TermText from '../../../components/TermText'
import { Card, Section } from './parts'

export const GU_WIDE_NOTE = '강남구 전체가 대상이에요.'
/** E-5: 토지거래허가 화면을 연 동안 지도 강조 안내 */
export const PERMIT_HIGHLIGHT_NOTE = '지도에서 지금 보는 동의 아파트 단지를 옅게 표시했어요.'

export function RegulationInfoView({
  reg,
  today,
  originalUrl,
  impact,
  highlightNote,
}: {
  reg: Regulation
  today: string
  /** 자료 파일에 적힌 공고 원문 주소(없으면 링크 없음) */
  originalUrl: string | null
  /** "나에게 무슨 뜻인가요?" 내용(P30 H regulationImpact) */
  impact?: ReactNode
  /** 지도 강조 안내(토지거래허가) */
  highlightNote?: string | null
}) {
  const t = regulationText(reg, 'inspector', today)
  const guWide = reg.scope.gangnamIncluded && reg.id !== 'land-permit-seoul-apt'
  return (
    <div className="space-y-4" data-testid="regulation-info" data-regulation={reg.id} data-status={t.status}>
      <p className="text-sm leading-relaxed" data-testid="regulation-plain">
        <TermText text={reg.plain} />
      </p>

      <Section title="어디에" testId="regulation-where">
        <Card>
          <p className="text-sm font-semibold" data-testid="regulation-scope">{t.scope}</p>
          {t.scopeDetail && <p className="mt-0.5 text-xs leading-relaxed" data-testid="regulation-scope-detail">{t.scopeDetail}</p>}
          {guWide && <p className="mt-1 text-xs text-ink-muted" data-testid="regulation-gu-wide">{GU_WIDE_NOTE}</p>}
          {highlightNote && <p className="mt-1 text-xs text-ink-muted" data-testid="regulation-highlight-note">{highlightNote}</p>}
        </Card>
      </Section>

      {reg.target && (
        <Section title="무엇에" testId="regulation-what">
          <Card>
            <dl className="grid grid-cols-1 gap-x-3 gap-y-1 text-xs @[420px]:grid-cols-[auto_1fr]">
              <dt className="text-ink-muted">대상</dt>
              <dd>
                <ul className="list-disc pl-4" data-testid="regulation-includes">
                  {reg.target.includes.map((x) => <li key={x}>{x}</li>)}
                </ul>
              </dd>
              <dt className="text-ink-muted">대상 아님</dt>
              <dd>
                <ul className="list-disc pl-4" data-testid="regulation-excludes">
                  {reg.target.excludes.map((x) => <li key={x}>{x}</li>)}
                </ul>
              </dd>
              {reg.obligations && (
                <>
                  <dt className="text-ink-muted">지켜야 할 것</dt>
                  <dd>
                    <ul className="list-disc pl-4" data-testid="regulation-obligations">
                      {reg.obligations.map((x) => <li key={x}>{x}</li>)}
                    </ul>
                  </dd>
                </>
              )}
            </dl>
          </Card>
        </Section>
      )}

      <Section title="언제부터·언제까지" testId="regulation-when">
        <Card>
          <p className="text-xs" data-testid="regulation-period">{t.period ?? '시작일·끝나는 날이 자료에 없어요'}</p>
          {!reg.validUntil && reg.effectiveFrom && <p className="text-xs text-ink-muted">정해진 끝나는 날이 없어요(해제할 때까지).</p>}
          {t.statusText && <p className="mt-1 text-xs font-semibold text-warn-text" data-testid="regulation-status">{t.statusText}</p>}
          {reg.pending && <p className="mt-1 text-xs" data-testid="regulation-pending">예정된 결정: {reg.pending}</p>}
        </Card>
      </Section>

      {impact && (
        <Section title="나에게 무슨 뜻인가요?" testId="regulation-impact">
          <Card>{impact}</Card>
        </Section>
      )}

      <Section title="출처" testId="regulation-sources">
        <ul className="space-y-1 text-xs">
          {reg.sources.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="text-brand-indigo underline">
                {s.title}
              </a>
              {s.publishedOn && <span className="text-ink-muted"> · {s.publishedOn}</span>}
            </li>
          ))}
          {originalUrl && (
            <li>
              <a href={originalUrl} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="text-brand-indigo underline" data-testid="regulation-original">
                원문 보기(공고)
              </a>
            </li>
          )}
        </ul>
        <p className="text-xs text-ink-muted" data-testid="regulation-as-of">이 내용을 확인한 날: {reg.asOf}</p>
        {!reg.verified && <p className="text-xs text-ink-muted">언론 보도 기준이에요. 원문(국토교통부 보도자료·관보·서울시 공고) 대조 전이에요.</p>}
      </Section>

      <p className="rounded-xl bg-warn-bg/60 p-2 text-xs" role="note" data-testid="regulation-caution">{REGULATION_CAUTION}</p>
    </div>
  )
}
