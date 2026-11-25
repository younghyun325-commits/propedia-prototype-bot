/**
 * P50 D143 신호등 무늬(한 곳). 색은 colors.ts fitStatus 그대로(lib/fitView fitStyle) — 새 색 없음. 무늬는 색약·흑백에서도 다섯 가지를 가르는 둘째 표시.
 * 그리기는 src/features/map/areas/patternImages.ts(캔버스 타일 → map.addImage, 범례 견본 dataURL)가 이 정의만 읽는다.
 */
import type { FitStatus } from '../engine/fit';

export type PatternKind = 'diamond' | 'stripes' | 'brick' | 'diagonal' | 'dots';

export interface FitPattern {
  kind: PatternKind;
  /** 화면에 보이는 이름(범례·문서) */
  name: string;
  /** 타일 한 변(CSS px, 8~12) — 가로 줄무늬는 줄 간격 */
  tile: number;
  /** 무늬 선 굵기(CSS px, 1~2.5) — 점 무늬는 점 반지름 */
  line: number;
}

/**
 * (P51S D164) 파랑은 "가로세로 격자" → **굵은 가로 줄무늬**(흑백에서 초록 마름모 망과 헷갈려서).
 * 선 0°, 굵기 2.5px(빨강 사선 1.5px 이상), 간격 10px(빨강 사선의 선 사이 거리 8 ÷ √2 ≈ 5.66px의 1.77배 — 1.5배 이상).
 */
export const FIT_PATTERNS: Readonly<Record<FitStatus, FitPattern>> = {
  green: { kind: 'diamond', name: '마름모 망', tile: 10, line: 1.25 },
  blue: { kind: 'stripes', name: '굵은 가로 줄무늬', tile: 10, line: 2.5 },
  yellow: { kind: 'brick', name: '벽돌', tile: 12, line: 1.25 },
  red: { kind: 'diagonal', name: '한 방향 사선', tile: 8, line: 1.5 },
  gray: { kind: 'dots', name: '점 무늬', tile: 8, line: 1.25 },
};

/** 지도 이미지 이름 */
export const patternImageId = (s: FitStatus): string => `fit-pat-${s}`;
