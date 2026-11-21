/**
 * P39 A-2 대시보드 사업 카드(지금 지도 사업, ProjectView) 숫자 3칸·섹션 요약(순수 함수).
 * 값은 원본 사업 응답(progress·facts·history)에서 그대로 옮긴다. 없으면 null → 화면에 "자료 없음".
 * 고르는 규칙: 단계 = 지금 단계 이름, 구역 면적 = 고시 수치 중 이름에 '면적'이 든 첫 항목, 고시 날짜 = 이력 중 날짜가 있는 가장 최근 줄.
 */
import type { ProjectFeature } from '../api/feature'
import { fmtValue } from './parts'
import { TEXT_BUDGET } from '../../../config/textBudget'

export const NO_DATA = '자료 없음'

export interface ProjectStats {
  stage: string | null
  area: string | null
  date: string | null
}

const dotDate = (iso: string): string => iso.slice(0, 10).replaceAll('-', '.')

export function projectStats(f: ProjectFeature): ProjectStats {
  const p = f.sections.progress
  const stage = p.current?.title?.trim() || null
  const areaFact = p.facts.find((x) => x.label.includes('면적') && x.value !== null && x.value !== undefined && x.value !== '')
  const area = areaFact ? fmtValue(areaFact.value, areaFact.unit) : null
  const dated = f.sections.history.filter((h) => !!h.date).map((h) => h.date as string).sort()
  const last = dated[dated.length - 1]
  return { stage, area, date: last ? dotDate(last) : null }
}

/** 섹션 머리 한 줄 요약(글자 예산 28자 — 넘치면 자름, 전체는 펼친 본문에 그대로) */
function clip(s: string, max = TEXT_BUDGET.summaryMax): string {
  return s.replace(/\s+/g, '').length <= max ? s : `${s.slice(0, max - 1)}…`
}

export function projectSectionSummaries(f: ProjectFeature): Record<'overview' | 'evidence' | 'parcels' | 'nearby' | 'history', string> {
  const p = f.sections.progress
  const n = f.sections.nearby_apartments ?? { '250': [], '500': [] }
  return {
    overview: clip(p.facts.length ? `고시 수치 ${p.facts.length}개` : '단계·기한'),
    evidence: `${f.evidence.length}건`,
    parcels: `${f.sections.parcels.length}필지`,
    nearby: `250m ${n['250'].length} · 500m ${n['500'].length}`,
    history: `${f.sections.history.length}건`,
  }
}
