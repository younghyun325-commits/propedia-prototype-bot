/**
 * DS12-C C2(D599) 멀리 본 지도 동 상자 설명(처음 누르거나 마우스를 올리면) — 색 점이 무슨 뜻인지만. 순위·평가 말 없음.
 */
export const plainMapFar = {
  title: (dong: string) => (dong ? `${dong} 단지` : '이 동 단지'),
  green: (n: number) => `내 조건에 맞아요 ${n}곳`,
  blue: (n: number) => `대출을 더하면 맞아요 ${n}곳`,
  yellow: (n: number) => `확인이 필요해요 ${n}곳`,
  hint: '누르면 이 동으로 가요',
  hintTouch: '한 번 더 누르면 이 동으로 가요',
  /** DS12-C C4(D602) 시설 카드: 고른 단지에서 직선거리(고른 단지가 없으면 줄 없음) */
  fromSelected: (name: string, m: number) => `${name}에서 직선거리 ${m >= 1000 ? `${(m / 1000).toFixed(1)}km` : `${Math.round(m / 10) * 10}m`}`,
} as const;
