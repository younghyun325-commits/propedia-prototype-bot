/**
 * 하단 시트 (P20, 1024px 미만 보기 전용): 정보(인스펙터) + 좌측 패널 탭(이 동·레이어·사업·고시). P13: 타임라인 탭 뺌.
 * 높이 3단(접힘·절반·전체) — 손잡이 버튼(누를 때마다 다음 단)과 단 버튼으로 바꾼다. 키보드로도 같은 버튼을 쓴다.
 * 겉모양은 GlassPanel 하나 (안쪽 내용은 글래스를 겹치지 않는다).
 */
import { lazy, Suspense, type CSSProperties, type ReactNode } from 'react'
import { GripHorizontal } from 'lucide-react'
import { UI } from '../copy/ui'
import { LeftPanelBody, TAB_LABEL } from '../panel/LeftPanel'
import { useMapStore } from '../state/useMapStore'
import { MAP_LEFT_TABS, type MapLeftTab } from '../state/url'
import { GlassPanel } from './GlassPanel'

const Inspector = lazy(() => import('../inspector/Inspector'))

export type SheetSnap = 'collapsed' | 'half' | 'full'
export type SheetTab = MapLeftTab | 'info'
export const SHEET_SNAPS: SheetSnap[] = ['collapsed', 'half', 'full']
export const SHEET_TABS: SheetTab[] = ['info', ...MAP_LEFT_TABS]
/** 접힘 높이: 손잡이 + 탭 줄 */
export const SHEET_COLLAPSED = 88

export function nextSnap(s: SheetSnap): SheetSnap {
  return SHEET_SNAPS[(SHEET_SNAPS.indexOf(s) + 1) % SHEET_SNAPS.length]!
}

export function sheetHeight(snap: SheetSnap, available: number): number {
  if (snap === 'collapsed') return SHEET_COLLAPSED
  if (snap === 'half') return Math.max(SHEET_COLLAPSED, Math.round(available * 0.5))
  return Math.max(SHEET_COLLAPSED, available)
}

const label = (t: SheetTab) => (t === 'info' ? UI.sheet.info : TAB_LABEL[t])

export function BottomSheet({ style, snap, tab, onSnap, onTab }: {
  style: CSSProperties
  snap: SheetSnap
  tab: SheetTab
  onSnap: (s: SheetSnap) => void
  onTab: (t: SheetTab) => void
}) {
  const setPanelTab = useMapStore((s) => s.setPanelTab)
  const pick = (t: SheetTab) => {
    onTab(t)
    if (t !== 'info') setPanelTab(t)
    if (snap === 'collapsed') onSnap('half')
  }
  let body: ReactNode = null
  if (snap !== 'collapsed') {
    if (tab === 'info')
      body = (
        <Suspense fallback={<p className="p-4 text-ink-muted">{UI.left.loading}</p>}>
          <Inspector bare style={{}} />
        </Suspense>
      )
    else body = <div className="p-4"><LeftPanelBody tab={tab} /></div>
  }
  return (
    <GlassPanel as="section" data-testid="bottom-sheet" data-snap={snap} data-tab={tab} aria-label={UI.sheet.label}
      className="absolute flex flex-col overflow-hidden text-sm" style={{ ...style, borderRadius: '16px 16px 0 0' }}>
      <button
        type="button"
        data-testid="sheet-handle"
        onClick={() => onSnap(nextSnap(snap))}
        aria-label={UI.sheet.handle(UI.sheet.snaps[snap], UI.sheet.snaps[nextSnap(snap)])}
        className="flex h-6 w-full shrink-0 items-center justify-center text-ink-muted focus-visible:outline-2 focus-visible:outline-brand-indigo"
      >
        <GripHorizontal size={20} aria-hidden="true" />
      </button>
      <div className="flex shrink-0 items-center gap-1 border-b border-ink/10 px-2 pb-2">
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto" role="tablist" aria-label={UI.sheet.label}>
        {SHEET_TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            data-testid={`sheet-tab-${t}`}
            onClick={() => pick(t)}
            // P63-2b 결정 B: 창 900px 미만에서만 누름 칸 44px(접힌 시트 88px = 손잡이 24 + 탭 44 + 여백 안)
            className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs focus-visible:outline-2 focus-visible:outline-brand-indigo max-[899px]:min-h-11 max-[899px]:min-w-11 ${tab === t ? 'bg-white/80 font-semibold' : 'text-ink-muted'}`}
          >
            {label(t)}
          </button>
        ))}
        </div>
        <span className="flex shrink-0 gap-0.5 pl-1" role="group" aria-label={UI.sheet.snapGroup}>
          {SHEET_SNAPS.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={snap === s}
              data-testid={`sheet-snap-${s}`}
              onClick={() => onSnap(s)}
              title={UI.sheet.snaps[s]}
              aria-label={UI.sheet.snaps[s]}
              className="inline-flex h-6 w-6 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-brand-indigo max-[899px]:h-11 max-[899px]:w-11"
            >
              <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${snap === s ? 'bg-brand-indigo' : 'bg-ink/25'}`} />
            </button>
          ))}
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" data-testid="sheet-body">{body}</div>
    </GlassPanel>
  )
}
