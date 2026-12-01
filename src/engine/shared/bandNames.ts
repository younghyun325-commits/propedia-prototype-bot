/**
 * 리스트업 평형대 코드 → 화면 이름(A05 `/list` 카드에서 옮김 — A06 설명 문장·숫자 가드가 같은 이름을 쓴다). 순수.
 * 평 환산 숫자(㎡ ÷ 3.3)를 만들지 않는다 — 기존 평형대 이름 그대로(P44 D100).
 */
export const BAND_NAME: Readonly<Record<string, string>> = {
  '10': '10평대',
  '20': '20평대',
  '30': '30평대',
  '40p': '40평대 이상',
  O1: '전용 25㎡ 미만',
  O2: '전용 25~40㎡',
  O3: '전용 40~60㎡',
  O4: '전용 60㎡ 이상',
};
export const bandName = (band: string): string => BAND_NAME[band] ?? band;
