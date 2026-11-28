/**
 * P63-1 결정 E: 지도를 따라 동을 바꿨을 때 위쪽 작은 알림 "○○동으로 바꿨어요"(2초, 읽기 프로그램에도 알림 — role="status").
 * 자리는 보이는 지도 영역 왼쪽 위(색 기준 칩 아래) — 오른쪽 위 보기 버튼 묶음과 겹치지 않게. 3D 안내 두 가지(결정 F)도 같은 자리.
 */
import { useDongNotice } from '../state/dongFollow'

export function DongSwitchNotice({ left, top }: { left: number; top: number }) {
  const text = useDongNotice((s) => s.text)
  return (
    <div className="pointer-events-none absolute z-30" style={{ left, top }} aria-live="polite" role="status" data-testid="dong-switch-notice-live">
      {text && (
        <span className="inline-block rounded-full bg-ink/80 px-3 py-1 text-xs font-semibold text-white shadow" data-testid="dong-switch-notice">
          {text}
        </span>
      )}
    </div>
  )
}
