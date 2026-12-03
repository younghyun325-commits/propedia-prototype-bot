/**
 * P30 E-1 S13 지도 위 규제 칩 줄(요청 4, 동 칩 줄 바로 아래 전체 폭): 서울 전역 아파트 토지거래허가구역 · 조정대상지역 · 투기과열지구.
 * 칩 글은 regulationText 'chip' 변형(이름 + 범위)과 확인 전 배지·기간 상태. 한 번 누르면(Enter·Space 같음) 인스펙터 규제 화면이
 * 바로 열린다(state/regulationNav.ts). 같은 칩을 다시 눌러도 닫지 않는다(지금 연 칩은 aria-current).
 * 칩 이름은 한 줄(nowrap·shrink-0), 줄이 넘치면 가로 스크롤 + 가려진 쪽만 흐린 가장자리(P28.2 useEdgeFade).
 */
import type { CSSProperties } from 'react'
import { regulationsLoader } from '../../../data/loadRegulations'
import { REGULATION_IDS, regulationById } from '../../../data/regulations'
import { REGULATION_CHIP_ORDER, docIdForRegulation } from '../../../config/regulationLinks'
import { regulationText, todaySeoulIso } from '../../../lib/regulationText'
import { RegulationBadge } from '../../../components/RegulationSummary'
import { GlassPanel } from '../ui/GlassPanel'
import { useMapStore } from '../state/useMapStore'
import { openRegulationInspector } from '../state/regulationNav'
import { useEdgeFade } from './useEdgeFade'

export function RegulationChips({ style }: { style: CSSProperties }) {
  const regs = regulationsLoader.useData()
  const selected = useMapStore((s) => (s.selected?.kind === 'regulation' ? s.selected.id : null))
  const fade = useEdgeFade<HTMLDivElement>()
  const today = todaySeoulIso()
  // 자료를 받기 전에도 줄(스크롤 요소)은 그려 둔다 — 흐린 가장자리 측정(useEdgeFade)이 처음 그릴 때 요소를 잡아야 해서
  const list = regs.data
    ? REGULATION_CHIP_ORDER.filter((id) => REGULATION_IDS.includes(id))
        .map((id) => regulationById(regs.data, id))
        .filter((r) => r !== null)
    : []
  return (
    <GlassPanel
      as="nav"
      aria-label="규제 지정"
      data-testid="regulation-chips"
      aria-busy={regs.data ? undefined : true}
      className="absolute flex items-center px-1.5"
      style={style}
    >
      <div
        ref={fade.ref}
        className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto"
        style={fade.style}
        data-fade-left={fade.edge.left ? 'on' : 'off'}
        data-fade-right={fade.edge.right ? 'on' : 'off'}
      >
        {list.map((reg) => {
          const doc = docIdForRegulation(reg.id)
          const t = regulationText(reg, 'chip', today)
          const on = selected === doc
          return (
            <button
              key={reg.id}
              type="button"
              data-testid="regulation-chip"
              data-regulation={reg.id}
              data-status={t.status}
              aria-current={on ? 'true' : undefined}
              onClick={() => openRegulationInspector(doc)}
              title={[t.title, t.scope, t.statusText].filter(Boolean).join(' · ')}
              className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs whitespace-nowrap focus-visible:outline-2 focus-visible:outline-brand-indigo ${on ? 'bg-brand-indigo text-white' : 'bg-white/70 text-ink hover:bg-white'}`}
            >
              <span className="font-semibold">{t.title}</span>
              {reg.id !== 'land-permit-seoul-apt' && (
                <span className={on ? 'text-white/85' : 'text-ink-muted'} data-testid="regulation-scope">
                  {t.scope}
                </span>
              )}
              {t.statusText && <span className="font-semibold" data-testid="regulation-status">{t.statusText}</span>}
              <RegulationBadge text={t.badge} />
            </button>
          )
        })}
      </div>
    </GlassPanel>
  )
}
