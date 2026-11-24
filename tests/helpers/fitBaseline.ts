/**
 * P46 D118 신호등 기준값 한 곳(시나리오 4개 × 5색, 실제 public/data로 잰 값). 판정을 일부러 바꾸는 단계(P46·P47)에서만 이 값을 바꾼다.
 * 쓰는 테스트: p40·p41·p42·p42d·p43·p44-counts-unchanged, p45-unchanged, p46-baseline·p46-mcp. 바꾼 까닭은 docs/plan/P46-fit-five.md 기준값 표.
 * MCP 묶음 버전은 tests/helpers/mcpBundleVersion.ts.
 */
import type { FitStatus } from '../../src/engine/fit';

export type FitCounts = Record<FitStatus, number>;

/** P39~P45(4색) 기준값 — 기록용(전후 표) */
export const FIT_BASELINE_P45: Record<string, Omit<FitCounts, 'blue'>> = {
  baseline: { green: 2, yellow: 25, red: 396, gray: 290 },
  hanyang7_jeonse: { green: 0, yellow: 0, red: 712, gray: 1 },
  officetel_wolse: { green: 24, yellow: 60, red: 69, gray: 65 },
  boundary: { green: 0, yellow: 183, red: 240, gray: 290 },
};

/** P46 5색 기준값(기록용 — P47 전후 표) */
export const FIT_BASELINE_P46: Record<string, FitCounts> = {
  baseline: { green: 0, blue: 2, yellow: 22, red: 399, gray: 290 },
  hanyang7_jeonse: { green: 0, blue: 0, yellow: 0, red: 712, gray: 1 },
  officetel_wolse: { green: 24, blue: 0, yellow: 60, red: 69, gray: 65 },
  boundary: { green: 0, blue: 0, yellow: 183, red: 240, gray: 290 },
};

/**
 * 지금 기준값(P47 D127: 역 가까움·신축·준신축·대단지 판정을 더했지만 네 시나리오가 이 항목을 고르지 않아 P46 값 그대로)
 */
export const FIT_BASELINE: Record<string, FitCounts> = {
  // 대출을 고른 시나리오: 초록 2곳이 '내 돈만으로'는 부족해 파랑, 대출 추정이 주택담보대출만이라(신용대출 안 더함) 걸침 3곳이 빨강
  baseline: { green: 0, blue: 2, yellow: 22, red: 399, gray: 290 },
  hanyang7_jeonse: { green: 0, blue: 0, yellow: 0, red: 712, gray: 1 },
  officetel_wolse: { green: 24, blue: 0, yellow: 60, red: 69, gray: 65 },
  boundary: { green: 0, blue: 0, yellow: 183, red: 240, gray: 290 },
};

/** 운영 count_matching 강남구 전체(돈 정보 없음 — 조건 0개) */
export const MCP_GU_BASELINE: FitCounts = { green: 0, blue: 0, yellow: 183, red: 240, gray: 290 };
