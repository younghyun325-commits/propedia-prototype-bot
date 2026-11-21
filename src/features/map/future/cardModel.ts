/**
 * P37 D 사업 카드 문구·표 행(순수, tests/p37-project-card·p37-merge-card·p37-renderings-ui). 화면은 FutureCard.tsx.
 * 숫자는 빌드 결과 그대로(높이를 다시 계산하지 않음). 가격·시세 영향·판단 말을 쓰지 않는다.
 */
import type { FutureNumber, FutureNumberNote, FutureProjectOut, FutureProjectsFile, FutureRenderingOut } from '../../../data/future'
import type { FeedItem } from '../api/map'
import { PENDING_LABEL, PRECISION_LABEL } from './ids'
import { futureForExisting, labelText, pageLink, topFloors } from './model'

export type NumKey = keyof FutureProjectOut['numbers']
export const NUMBER_LABEL: Record<NumKey, string> = {
  max_floors: '계획 최고 층수',
  height_m: '계획 높이',
  far_percent: '용적률',
  bcr_percent: '건폐율',
  households: '세대수',
  area_m2: '구역 면적',
}
export const NUMBER_UNIT: Record<NumKey, string> = { max_floors: '층', height_m: 'm', far_percent: '%', bcr_percent: '%', households: '세대', area_m2: '㎡' }
const NUM_ORDER: NumKey[] = ['max_floors', 'height_m', 'far_percent', 'bcr_percent', 'households', 'area_m2']
export const NOT_IN_GOSI = '고시에 없음'
export const PENDING_LINE = '미래 모습 자료 준비 중(고시 숫자 대기)'
export const DRAFT_NOTE_FALLBACK = '용역사가 그린 초안이라 실제와 다를 수 있어요'

export const fmtNum = (v: number, unit: string) => `${v.toLocaleString('ko-KR', { maximumFractionDigits: 1 })}${unit}`

/** P41 A-3 고시 피드 항목의 숫자 메모 한 줄: "세대수 5,893세대 · 건축위원회 심의에서 최종 결정(10쪽)" */
export const numberNoteLine = (n: FutureNumberNote) => `${NUMBER_LABEL[n.field]} ${fmtNum(n.value, NUMBER_UNIT[n.field])} · ${n.note}(${n.page}쪽)`
export type FloorRule = FutureProjectsFile['floor_height_rule']

/** 핵심 숫자 3개: 계획 최고 층수(B면 최고 동 층수) · 용적률(종류) · 세대수. 값이 없으면 n null → "고시에 없음" */
export function coreStats(p: FutureProjectOut): { key: 'floors' | 'far' | 'households'; label: string; n: FutureNumber | null; unit: string }[] {
  const floors = p.precision === 'B' ? topFloors(p) : (p.numbers.max_floors ?? topFloors(p))
  return [
    { key: 'floors', label: p.precision === 'B' ? '최고 동 층수' : '계획 최고 층수', n: floors, unit: '층' },
    { key: 'far', label: p.numbers.far_percent?.kind ? `용적률(${p.numbers.far_percent.kind})` : '용적률', n: p.numbers.far_percent, unit: '%' },
    { key: 'households', label: '세대수', n: p.numbers.households, unit: '세대' },
  ]
}

export interface NumRow {
  key: string
  label: string
  /** 값 글자. heightRule이면 "높이 약 n m(층수 × 층고 n m, 확인 전)" — 규칙 배지를 함께 단다 */
  text: string
  n: FutureNumber
  heightRule: boolean
}
/** 숫자 표 행: 고시 숫자(구역 면적은 고시 값만 — 도형 면적은 보이지 않음) + B 동별 층수 + 층수 × 규칙 높이 */
export function numberRows(p: FutureProjectOut, rule: FloorRule): NumRow[] {
  const rows: NumRow[] = []
  for (const k of NUM_ORDER) {
    const n = p.numbers[k]
    if (n) rows.push({ key: k, label: n.kind ? `${NUMBER_LABEL[k]}(${n.kind})` : NUMBER_LABEL[k], text: fmtNum(n.value, NUMBER_UNIT[k]), n, heightRule: false })
  }
  for (const h of p.heights) {
    const who = h.building_id ? `${h.building_id}동 ` : ''
    if (h.building_id) rows.push({ key: `floors-${h.building_id}`, label: `${who}층수`, text: fmtNum(h.floors.value, '층'), n: h.floors, heightRule: false })
    if (h.height_basis === 'floors_x_rule')
      rows.push({
        key: `height-${h.building_id ?? 'zone'}`,
        label: `${who}높이`,
        text: `높이 약 ${fmtNum(h.height_m, 'm')}(층수 × 층고 ${rule.m ?? '(규칙 값 없음)'}m, 확인 전)`,
        n: h.floors,
        heightRule: true,
      })
  }
  return rows
}
/** 원문 쪽이 붙은 숫자 개수(높이 계산 행은 층수와 같은 숫자라 세지 않음) */
export const numberCount = (p: FutureProjectOut, rule: FloorRule) => numberRows(p, rule).filter((r) => !r.heightRule).length

export function renderingsSummary(items: readonly FutureRenderingOut[]): string {
  const img = items.filter((r) => r.rights !== 'link_only' && r.image).length
  const link = items.length - img
  return [img ? `이미지 ${img}개` : '', link ? `링크 ${link}개` : ''].filter(Boolean).join(' · ')
}

const normNo = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, '')
/** 관련 고시: 피드 항목 중 project_ids에 이 사업이 있거나 고시 번호가 이 사업 출처와 같은 것, 날짜 최신순 */
export function relatedGosi(p: Pick<FutureProjectOut, 'id' | 'sources'>, items: readonly FeedItem[]): FeedItem[] {
  const nos = new Set(p.sources.map((s) => normNo(s.gosi_no)).filter(Boolean))
  return items
    .filter((it) => it.project_ids?.includes(p.id) || (!!it.gosi_no && nos.has(normNo(it.gosi_no))))
    .sort((a, b) => (a.published_at < b.published_at ? 1 : a.published_at > b.published_at ? -1 : 0))
}

/** '미래 모습' 섹션 요약 한 줄: "계획 최고 n층 · 계획 범위 · 검토 전" */
export function sectionSummary(p: FutureProjectOut): string {
  return `${labelText({ ...p, review: { status: '검토 끝', by: null, on: null } })} · ${PRECISION_LABEL[p.precision]} · ${p.review.status}`
}

/** 사업 목록 줄 오른쪽 작은 배지: 근거 수준 또는 자료 대기(회색). 해당 없으면 null */
export function precisionOrPending(r: ReturnType<typeof futureForExisting>): string | null {
  return !r ? null : r.kind === 'ready' ? PRECISION_LABEL[r.project.precision] : PENDING_LABEL
}

/** 숫자 칸 아래 한 줄·누를 때 동작 */
export function statSub(n: FutureNumber): { pageText: string; href: string | null } {
  const l = pageLink(n.url, n.page)
  return { pageText: l.pageText, href: l.href }
}
