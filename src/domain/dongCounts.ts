/**
 * P39 D-1 동별 집계 — 한 함수(`selectDongCounts`)만. 동 배지·'동별' 탭 숫자·동 안 단지 목록이 모두 이 결과를 쓴다(같은 계산을 다른 곳에서 다시 하지 않음).
 * 판정은 바꾸지 않는다: 색 기준이 조건 비교면 신호등 결과(lib/fitStore — engine/fit.ts classifyAll, 지도 핀과 같은 값),
 * 건물 나이면 나이 구분(lib/ageStore selectComplexAgeMap)을 동별로 세기만 한다. 점수·순위·추천 없음.
 * - 세는 단지 = 신호등 판정 대상 전체(classifyAll meta: 고른 집 종류의 단지, 위치 없는 단지 포함) — countMatchingComplexes(P31~)와 같은 집합.
 * - 동 코드가 강남구 14개 동 밖이거나 없으면 unknown으로 따로 센다. 구 전체 합계 = 동별 합 + unknown.
 * - 단지 목록은 가나다순 하나만(순위처럼 보이지 않게).
 */
import { FIT_STATUSES, type FitAll, type FitStatus } from '../engine/fit'
import { AGE_CLASSES, type AgeClass } from '../engine/age'
import type { AssetType } from '../engine/areaBand'

export type DongColorMode = 'fit' | 'age'
/** 색(조건 비교: green·yellow·red·gray / 건물 나이: young·remodel·rebuild·unknown)별 수 + total */
export type DongCount = Record<string, number> & { total: number }

export interface DongMember {
  id: string
  name: string
  assetType: AssetType
  /** 지금 색 기준의 값(신호등 상태 또는 나이 구분) */
  cat: string
}

export interface DongCounts {
  mode: DongColorMode
  /** 이 색 기준의 색 이름 순서(목록·타일 순서) */
  cats: readonly string[]
  /** 동 코드 → 수 (14개 동 모두 — 단지가 없으면 0) */
  byDong: Record<string, DongCount>
  /** 동을 알 수 없는 단지 */
  unknown: DongCount
  /** 구 전체 = 동별 합 + unknown */
  total: DongCount
  /** 동 코드 → 단지(가나다순) */
  members: Record<string, DongMember[]>
  unknownMembers: DongMember[]
}

export interface DongCountInput {
  fit: FitAll | null
  /** 단지 id → 나이 구분(selectComplexAgeMap). 없는 단지는 'unknown' */
  ages: Readonly<Record<string, AgeClass>>
  mode: DongColorMode
  /** 강남구 법정동 코드(동 경계 자료 순서) */
  dongs: readonly string[]
}

export const catsOf = (mode: DongColorMode): readonly string[] => (mode === 'age' ? AGE_CLASSES : FIT_STATUSES)

function zero(cats: readonly string[]): DongCount {
  const z: Record<string, number> = { total: 0 }
  for (const c of cats) z[c] = 0
  return z as DongCount
}

const byName = (a: DongMember, b: DongMember): number => a.name.localeCompare(b.name, 'ko') || a.id.localeCompare(b.id)

const memo = new WeakMap<object, Map<string, DongCounts>>()
const NO_FIT = {}

/** 동별 집계(순수, 같은 입력이면 같은 객체) */
export function selectDongCounts(input: DongCountInput): DongCounts {
  const key = `${input.mode}|${input.dongs.join(',')}`
  const anchor = (input.fit ?? NO_FIT) as object
  let byKey = memo.get(anchor)
  if (!byKey) memo.set(anchor, (byKey = new Map()))
  const ageAnchor = input.mode === 'age' ? input.ages : null
  const hitKey = ageAnchor ? `${key}|${ageVersion(ageAnchor)}` : key
  const hit = byKey.get(hitKey)
  if (hit) return hit

  const cats = catsOf(input.mode)
  const known = new Set(input.dongs)
  const byDong: Record<string, DongCount> = {}
  const members: Record<string, DongMember[]> = {}
  for (const d of input.dongs) {
    byDong[d] = zero(cats)
    members[d] = []
  }
  const unknown = zero(cats)
  const unknownMembers: DongMember[] = []
  const total = zero(cats)
  const fit = input.fit
  if (fit)
    for (const [id, r] of Object.entries(fit.byId)) {
      const meta = fit.meta[id]
      const cat: string = input.mode === 'age' ? (input.ages[id] ?? 'unknown') : (r.status as FitStatus)
      const m: DongMember = { id, name: meta?.name ?? id, assetType: meta?.assetType ?? 'apartment', cat }
      const bjd = meta?.bjd ?? ''
      const box = known.has(bjd) ? byDong[bjd]! : unknown
      box[cat] = (box[cat] ?? 0) + 1
      box.total++
      total[cat] = (total[cat] ?? 0) + 1
      total.total++
      ;(known.has(bjd) ? members[bjd]! : unknownMembers).push(m)
    }
  for (const d of input.dongs) members[d]!.sort(byName)
  unknownMembers.sort(byName)
  const out: DongCounts = { mode: input.mode, cats, byDong, unknown, total, members, unknownMembers }
  byKey.set(hitKey, out)
  return out
}

// 나이 결과 객체마다 번호(같은 객체면 같은 결과를 다시 쓴다)
const ageIds = new WeakMap<object, number>()
let ageSeq = 0
function ageVersion(a: object): number {
  let v = ageIds.get(a)
  if (v === undefined) ageIds.set(a, (v = ++ageSeq))
  return v
}

/** 동 안 색별 묶음의 기본 열림(E-2): 초록만(0이면 노랑, 둘 다 0이면 모두 접힘). 나이 기준은 새 건물 → 리모델링 연한 순서로 같은 규칙 */
export function defaultOpenCat(mode: DongColorMode, c: Readonly<Record<string, number>>): string | null {
  // P46: 조건 비교는 초록 → 파랑 → 노랑 순으로 처음 0이 아닌 묶음
  const order = mode === 'age' ? ['young', 'remodel'] : ['green', 'blue', 'yellow']
  return order.find((k) => (c[k] ?? 0) > 0) ?? null
}

/** 정렬(V6 D51): 가나다 | 초록 많은 순(나이 기준이면 '새 건물 많은 순' = young). 같은 수면 가나다순 */
export type DongSort = 'name' | 'most'
export function sortDongs(
  dongs: readonly { code: string; name: string }[],
  counts: DongCounts,
  sort: DongSort,
): { code: string; name: string }[] {
  const lead = counts.mode === 'age' ? 'young' : 'green'
  const n = (code: string) => counts.byDong[code]?.[lead] ?? 0
  return [...dongs].sort((a, b) => (sort === 'most' ? n(b.code) - n(a.code) : 0) || a.name.localeCompare(b.name, 'ko'))
}
