/**
 * P63-1 결정 E: 지도를 옮기면 화면 가운데 동으로 범위를 따라 바꾼다(대시보드만).
 * - 줌 14 이상에서 지도가 멈춘 뒤 0.8초 동안 가운데가 다른 동이면 그 동으로(주소는 replace — 뒤로 가기 기록을 늘리지 않음).
 * - 단지 카드가 열려 있으면 따라가지 않는다(보던 것을 잃지 않게). 카드를 닫으면 그때 가운데 동으로 맞춘다.
 * - 줌 14 미만(구 전체를 볼 때)은 바꾸지 않는다. 가운데가 강남구 밖·동 경계 자료 없음이면 바꾸지 않는다.
 * - 바꾸면 위쪽에 "○○동으로 바꿨어요"를 2초(읽기 프로그램에도 알림).
 * 사용자가 정한 조건(예산·목적·칩·대출 더해 보기)은 건드리지 않는다 — 범위(appLayer.bjd)만 바뀐다.
 */
import { create } from 'zustand'
import { withJosa } from '../../../lib/josa'

export const DONG_FOLLOW = { minZoom: 14, settleMs: 800, noticeMs: 2000 } as const

/** 단지 카드로 보는 선택 종류(이 카드가 열려 있으면 따라가지 않음) */
export const CARD_KINDS: readonly string[] = ['cx', 'apt']

/**
 * planView = "계획대로 지어지면" 보기 — 그동안은 따라가지 않는다(§5-6 계획 보기 규칙 그대로: 화면 검사에서 동이 바뀌면
 * 계획 모형·육면체가 사라지는 것을 찾음 — REPORT_P63-1.md §5, 원인 확인은 P63 본작업).
 */
export function followTarget(p: { zoom: number | null; centerBjd: string | null; scopeBjd: string | null; cardOpen: boolean; planView?: boolean }): string | null {
  if (p.cardOpen || p.planView) return null
  if ((p.zoom ?? 0) < DONG_FOLLOW.minZoom) return null
  if (!p.centerBjd || p.centerBjd === p.scopeBjd) return null
  return p.centerBjd
}

export const dongSwitchedText = (name: string): string => `${withJosa(name, '으로/로')} 바꿨어요`

interface NoticeStore {
  text: string | null
  seq: number
}
export const useDongNotice = create<NoticeStore>(() => ({ text: null, seq: 0 }))
let hideTimer: ReturnType<typeof setTimeout> | null = null
export function showDongNotice(name: string): void {
  showMapNotice(dongSwitchedText(name))
}
/** 같은 자리의 짧은 알림(P63-1 결정 F 3D 안내 두 가지도 여기로 — 2초) */
export function showMapNotice(text: string): void {
  if (hideTimer) clearTimeout(hideTimer)
  useDongNotice.setState((s) => ({ text, seq: s.seq + 1 }))
  hideTimer = setTimeout(() => {
    hideTimer = null
    useDongNotice.setState({ text: null })
  }, DONG_FOLLOW.noticeMs)
}
