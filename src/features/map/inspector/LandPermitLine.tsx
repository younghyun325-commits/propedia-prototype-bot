/**
 * P30 F 필지 패널의 토지거래허가 줄(요청 16). 판정은 lib/landPermit.ts, 문장은 쉬운 말, 확인 전 배지 늘.
 * 모를 때는 토지이음 첫 화면 링크(PNU를 붙인 주소를 만들지 않는다).
 */
import type { ParcelAt } from '../api/parcel'
import { regulationsLoader } from '../../../data/loadRegulations'
import { regulationById } from '../../../data/regulations'
import { EUM_LINK_TEXT, EUM_URL, landPermitStatus, zoneNamesOf } from '../../../lib/landPermit'
import { regulationText, todaySeoulIso } from '../../../lib/regulationText'
import { RegulationBadge } from '../../../components/RegulationSummary'
import TermText from '../../../components/TermText'
import { usePermitSets } from '../parcel/usePermitSets'
import { Card, Section } from './parts'

export function LandPermitLine({ d }: { d: ParcelAt }) {
  const regs = regulationsLoader.useData()
  const sets = usePermitSets()
  const reg = regulationById(regs.data, 'land-permit-seoul-apt')
  if (!d.pnu || !reg) return null
  const today = todaySeoulIso()
  const t = regulationText(reg, 'panel', today)
  const r = sets
    ? landPermitStatus(
        { pnu: d.pnu, landUseZones: zoneNamesOf(d.land?.zones), isApartmentComplexPnu: sets.apartment.has(d.pnu), isOfficetelPnu: sets.officetel.has(d.pnu) },
        reg,
        today,
      )
    : null
  return (
    <Section title={reg.name} testId="parcel-land-permit">
      <Card>
        <div data-regulation={reg.id} data-status={r?.status ?? 'loading'} data-basis={r?.basis ?? ''} data-testid="land-permit-status" className="space-y-1 text-xs">
          {r ? (
            <p className="leading-relaxed" data-testid="land-permit-text">
              <TermText text={r.text} />
              <RegulationBadge text={t.badge} />
            </p>
          ) : (
            <p role="status" className="text-ink-muted">판정 자료를 불러오는 중</p>
          )}
          {t.statusText && <p className="font-medium text-warn-text" data-testid="regulation-status">{t.statusText}</p>}
          {r?.otherText && <p className="text-ink-muted" data-testid="land-permit-other">{r.otherText}</p>}
          {r?.status === 'unknown' && (
            <a href={EUM_URL} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="inline-block text-brand-indigo underline" data-testid="land-permit-eum">
              {EUM_LINK_TEXT}
            </a>
          )}
          {t.period && <p className="text-ink-muted">기간 {t.period}</p>}
        </div>
      </Card>
    </Section>
  )
}
