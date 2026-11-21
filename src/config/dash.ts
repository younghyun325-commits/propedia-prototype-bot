/**
 * P37 G 대시보드 부품 모양 상수(모서리·간격). P38(지도 대시보드 전환)에서 단지 인스펙터·레이어 패널도 이 부품으로 감싼다.
 * 색은 여기에 두지 않는다(src/config/colors.ts·Tailwind 토큰만).
 */
export const DASH = {
  /** 접히는 섹션·카드 모서리(px) */
  radius: 12,
  /** 숫자 칸 모서리(px) */
  tileRadius: 10,
  /** 섹션 사이 간격(px) */
  gap: 8,
  /** 섹션 머리 안쪽 여백(px) */
  headPadX: 12,
  headPadY: 8,
  /** 섹션 본문 안쪽 여백(px) */
  bodyPad: 12,
} as const;
