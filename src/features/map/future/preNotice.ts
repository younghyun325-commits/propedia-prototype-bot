/**
 * P63-2d 계획 모형 카드의 "배치도 버전" 한 줄(MassingNote만 쓴다 — model.ts는 MCP 묶음에 들어가 묶음 해시가 바뀌지 않게 따로 둠).
 * 배치도가 고시 이전 안(출처 pre_notice)이고 모형 최고층이 고시 최고층보다 낮으면(도곡개포한신 35 < 49) 고시 숫자를 넣은 문장,
 * 그 밖(은마처럼 최고층이 고시와 같음)은 지금 문장 MASSING_COPY.preNotice.
 * 숫자는 모형 결과 파일의 고시 값(기록 data-src/manual/massing/<id>.yaml notice)을 그대로 쓴다 — 코드에 숫자 없음. 없는 칸은 뺀다.
 */
import type { MassingFile } from '../../../data/massing'
import { MASSING_COPY } from './model'

export function preNoticeText(m: Pick<MassingFile, 'notice' | 'features'>): string {
  const n = m.notice
  const towers = m.features.filter((f) => f.properties.part === 'tower').map((f) => f.properties.base_floors + f.properties.floors)
  const top = towers.length ? Math.max(...towers) : 0
  if (n.max_floors === null || top >= n.max_floors) return MASSING_COPY.preNotice
  const parts = [
    `${n.max_floors.toLocaleString('ko-KR')}층`,
    n.max_height_m !== null ? `${n.max_height_m.toLocaleString('ko-KR')} m` : null,
    n.households ? `${n.households.toLocaleString('ko-KR')}세대` : null,
  ].filter((x): x is string => x !== null)
  return `고시(${parts.join('·')})보다 낮은 이전 안 기준 모형이에요.`
}
