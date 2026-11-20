/**
 * P30 E-4 "나에게 무슨 뜻인가요?" — regulationImpact(H)를 S01 조건(활용 방식·매물 유형, 읽기만)에 맞춰 한두 문장으로.
 * 지도 규제 화면은 특정 필지가 아니라 규제 전체를 보므로, 아파트는 '대상', 오피스텔은 '대상 아님'으로 놓고 판정한다.
 * S01을 아직 채우지 않았으면(활용 방식 없음) 활용 방식별로 짧게 세 줄.
 */
import type { Regulation } from '../../../data/regulations'
import { listingAssetTypes, useAnalysisStore } from '../../../store/analysis'
import { USE_MODE_LABEL } from '../../../lib/depositNotes'
import { regulationImpact, type ImpactUsage } from '../../../lib/regulationImpact'
import TermText from '../../../components/TermText'

const USES: readonly ImpactUsage[] = ['live', 'jeonse', 'wolse']
const TYPE_LABEL = { apartment: '아파트', officetel: '오피스텔' } as const

export function RegulationImpactBlock({ reg, today }: { reg: Regulation; today: string }) {
  const listing = useAnalysisStore((s) => s.listing)
  const types = listingAssetTypes({ listing })
  const use = listing?.use
  const judge = (usage: ImpactUsage, propertyType: 'apartment' | 'officetel') =>
    regulationImpact({ usage, propertyType, landPermit: { status: propertyType === 'apartment' ? 'applies' : 'not-applies' } }, reg, today)
  if (!use) {
    return (
      <ul className="space-y-1 text-xs" data-testid="regulation-impact-all">
        {USES.map((u) => {
          const r = judge(u, 'apartment')
          return (
            <li key={u} data-severity={r.severity}>
              <span className="font-semibold">{USE_MODE_LABEL[u]}</span>: <TermText text={r.text} />
            </li>
          )
        })}
      </ul>
    )
  }
  const multi = types.length > 1
  return (
    <div className="space-y-1 text-xs" data-testid="regulation-impact-mine">
      <p className="text-ink-muted">지금 조건: {USE_MODE_LABEL[use]} · {types.map((t) => TYPE_LABEL[t]).join('·')}</p>
      {types.map((t) => {
        const r = judge(use, t)
        return (
          <p key={t} data-severity={r.severity} data-testid="regulation-impact-line">
            {multi && <span className="font-semibold">{TYPE_LABEL[t]}: </span>}
            <TermText text={r.text} />
          </p>
        )
      })}
    </div>
  )
}
