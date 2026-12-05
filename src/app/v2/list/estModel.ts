/**
 * DS14-C 추정가 표시 규칙(순수 — 화면·시험·자료 스크립트가 같이 씀). 값은 build:estimates-recent가 미리 계산한 파일만 읽는다(다시 계산하지 않음).
 * 화면 말은 늘 "추정가"·"추정 ○억대"(D638) — "시세"·"적정가"·"예상가"는 쓰지 않는다. 판정(색·예산 묶음·n/m)·MCP에는 쓰지 않는다(D639).
 */
export interface EstMethod {
  id: 'M1' | 'M2' | 'M3' | 'M4';
  /** 만 원 */
  v: number;
  /** 쓴 사례 수(거래 또는 이웃 단지) */
  n: number;
}
export type EstEntry = { v: number; lo: number; hi: number; warn: boolean; m: EstMethod[] } | { none: 'few' | 'spread' };

/** 사이드바용(칩별 — complex-estimate.json) */
export interface EstFile {
  version: 1;
  unit: '만원';
  as_of: { apt: string; officetel: string };
  basis: { index: string; pub_year: number; recent_months: number };
  /** 되돌려 맞추기 기준을 넘은 종류만 켬(D639) */
  enabled: { apt: boolean; officetel: boolean };
  method_names: Record<EstMethod['id'], string>;
  counts: { ok: number; few: number; spread: number };
  /** cx_id → 칩 → 추정(최근 3개월 거래가 없는 칩만) */
  complexes: Record<string, Record<string, EstEntry>>;
}
/** 목록 카드용(평형대별 숫자 하나 — complex-estimate-card.json) */
export interface EstCardFile {
  version: 1;
  unit: '만원';
  complexes: Record<string, Record<string, number>>;
}

const fmt = (n: number) => n.toLocaleString('ko-KR');

/** 만 원 → "25억대"·"9천만 원대" */
export function eokBand(man: number): string {
  if (man >= 10000) return `${fmt(Math.floor(man / 10000))}억대`;
  return `${Math.max(1, Math.floor(man / 1000))}천만 원대`;
}

export const EST_COPY = {
  big: (man: number) => `추정 ${eokBand(man)}`,
  why: '최근 3개월 거래가 없어서 추정했어요.',
  more: '자세히',
  few: '추정할 자료가 부족해요.',
  spread: '추정값 차이가 너무 커요.',
  unknownPrice: '확인 불가 ?',
  warn: '방법마다 차이가 커서 정확하지 않을 수 있어요.',
  range: (lo: string, hi: string) => `추정가 범위 ${lo} ~ ${hi}`,
  method: (name: string, v: string) => `${name} ${v}`,
  count: (n: number) => `쓴 방법 ${n}개의 가운데 값이에요.`,
  basis: (ym: string, pubYear: number) => `거래 자료 ${ym.replace('-', '년 ')}월까지 · 공시가격 ${pubYear}년`,
  badge: '추정',
} as const;
