/**
 * P50 D143 신호등 무늬(한 곳). 색은 colors.ts fitStatus 그대로(lib/fitView fitStyle) — 새 색 없음. 무늬는 색약·흑백에서도 다섯 가지를 가르는 둘째 표시.
 * 그리기는 src/features/map/areas/patternImages.ts(캔버스 타일 → map.addImage, 범례 견본 dataURL)가 이 정의만 읽는다.
 */
import type { FitStatus } from '../engine/fit';

export type PatternKind = 'diamond' | 'grid' | 'brick' | 'diagonal' | 'dots';

export interface FitPattern {
  kind: PatternKind;
  /** 화면에 보이는 이름(범례·문서) */
  name: string;
  /** 타일 한 변(CSS px, 8~12) */
  tile: number;
  /** 무늬 선 굵기(CSS px, 1~1.5) — 점 무늬는 점 반지름 */
  line: number;
}

export const FIT_PATTERNS: Readonly<Record<FitStatus, FitPattern>> = {
  green: { kind: 'diamond', name: '마름모 망', tile: 10, line: 1.25 },
  blue: { kind: 'grid', name: '가로세로 격자', tile: 10, line: 1.25 },
  yellow: { kind: 'brick', name: '벽돌', tile: 12, line: 1.25 },
  red: { kind: 'diagonal', name: '한 방향 사선', tile: 8, line: 1.5 },
  gray: { kind: 'dots', name: '점 무늬', tile: 8, line: 1.25 },
};

/** 지도 이미지 이름 */
export const patternImageId = (s: FitStatus): string => `fit-pat-${s}`;
