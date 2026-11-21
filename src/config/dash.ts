/**
 * P37 G·P38 E 대시보드 부품 모양 상수(모서리·간격·그림자·글자 단계). 부품(src/components/dash/)은 px·hex를 직접 쓰지 않고 이 값만 쓴다.
 * 색은 여기에 두지 않는다(src/config/colors.ts·Tailwind 토큰만). 글자 크기는 P28 Tailwind fontSize 단계(xs·sm·base) 이름만 쓴다.
 */
export const DASH = {
  /** 접히는 섹션·카드 모서리(px) */
  radius: 12,
  /** 숫자 칸 모서리(px) */
  tileRadius: 10,
  /** 섹션 사이 간격(px) — P37 사업 카드가 쓰는 기본 간격 */
  gap: 8,
  /** 간격 3단계(px): 작게 8 · 보통 12 · 크게 16 */
  space: { sm: 8, md: 12, lg: 16 },
  /** 섹션 머리 안쪽 여백(px) */
  headPadX: 12,
  headPadY: 8,
  /** 섹션 본문 안쪽 여백(px) */
  bodyPad: 12,
  /** 그림자 1단계(Tailwind 클래스 — 값은 tailwind.config.js) */
  shadowClass: 'shadow-sm',
  /** 제목·본문 글자 단계(P28 3단계 상수 이름) */
  titleText: 'text-sm',
  bodyText: 'text-xs',
  /** 작은 패널(지도 버튼 묶음·첫 방문 카드) 안쪽 여백(px) */
  compactPad: 8,
} as const;
