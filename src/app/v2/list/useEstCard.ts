/**
 * DS14-C 카드용 추정가 글(평형대별 "25억대")을 늦게 받아 나눠 쓰는 작은 훅 — 받는 코드(estLoad)는 dynamic import라 `/list` 첫 묶음에는 이 몇 줄만.
 * 화면이 그린 뒤 한 번 받고(세션 메모리), 실패하면 null(카드는 지금 그대로).
 */
import { useEffect, useReducer } from 'react';
import type { EstCardText } from './estLoad';

let cache: EstCardText | null = null;
let started = false;
const subs = new Set<() => void>();

export function useEstCard(): EstCardText | null {
  const [, force] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    if (cache) return;
    subs.add(force);
    if (!started) {
      started = true;
      void import('./estLoad')
        .then((m) => m.loadEstCard())
        .then((v) => {
          cache = v;
          subs.forEach((s) => s());
        })
        .catch(() => {
          started = false;
        });
    }
    return () => {
      subs.delete(force);
    };
  }, []);
  return cache;
}

/** 그 단지 카드 가격 평형대의 추정 글(그 평형대에 최근 3개월 거래가 없을 때만 파일에 있음) — 평형대를 모르면 고른 평형 순서대로 */
export const estTextOf = (map: EstCardText | null, cx: string, band: string | undefined, prefer: readonly string[]): string | null => {
  const c = map?.[cx];
  if (!c) return null;
  const b = band ?? prefer.find((x) => c[x]);
  return (b && c[b]) || null;
};
