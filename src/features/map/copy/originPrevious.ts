// P49 A-2 같은 자리 이전 단지 기록 문구(한 곳). 원본 지도 단지 기록이 재건축 전 옛 단지면 새 단지 카드에서 이렇게 보인다(기록은 지우지 않음).
export const ORIGIN_PREVIOUS_COPY = {
  summary: '이 단지 기록 없음',
  none: '이 단지의 원본 지도 실거래 기록이 아직 없어요.',
  head: (name: string, year: number) => `같은 자리의 이전 단지 기록(${name}, ${year}년)`,
  note: '재건축 전 단지의 기록이라 이 단지 숫자가 아니에요.',
} as const
