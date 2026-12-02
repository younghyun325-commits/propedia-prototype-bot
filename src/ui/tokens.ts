/**
 * DS1 새 디자인 토큰 중 JS에서 쓰는 숫자(한 곳). 색·모서리·간격은 src/ui/tokens.css.
 * CSS 변수는 미디어 쿼리에 쓸 수 없어 중단점은 여기와 각 부품 CSS에 같은 숫자로 적는다(tests/ds1/tokens가 대조).
 */
/** 데스크톱 중단점(이상) — 모바일 < 1024px */
export const BREAKPOINT_DESKTOP = 1024;

/** 더보기(MoreRow) 개조식 한도 — copy:budget(src/copy/check.ts)과 같은 숫자 */
export const MORE_MAX_BULLETS = 3;
export const MORE_MAX_BULLET_CHARS = 25;

/** 버튼 높이(px): 기본 52, 작은 것 44(누름 칸 44px 이상) */
export const BUTTON_HEIGHT = { md: 52, sm: 44 } as const;

/** 상태 배지 기호(withMark) */
export const STATUS_MARK = { ok: '✓', unknown: '?', no: '–' } as const;
export type StatusKind = keyof typeof STATUS_MARK;

/** 글자 수(공백 제외) — 글자 예산과 같은 셈 */
export const countChars = (s: string): number => [...s.replace(/\s+/g, '')].length;
