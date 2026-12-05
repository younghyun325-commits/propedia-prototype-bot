/**
 * DS14-C 추정가 자료 받기 — 늦게 받는 작은 덩어리(목록·요약 탭 머리·확인 요청 1단계·공시가격 탭이 dynamic import로만 부름 — `/`·`/list` 첫 묶음 밖).
 * 같은 출처 정적 파일 두 개(build:estimates-recent가 미리 계산): 카드용(평형대별 숫자 하나) · 사이드바용(칩별 범위·방법). 실패하면 빈 값(오류 띠 없음).
 */
import { EST_COPY, eokBand, type EstCardFile, type EstFile } from './estModel';

const once = <F,>(url: string) => {
  let p: Promise<F | null> | null = null;
  return (): Promise<F | null> =>
    (p ??= fetch(url)
      .then((r) => (r.ok ? (r.json() as Promise<F>) : null))
      .catch(() => {
        p = null;
        return null;
      }));
};
const cardFile = once<EstCardFile>('/data/gangnam/complex-estimate-card.json');
export const loadEstFile = once<EstFile>('/data/gangnam/complex-estimate.json');

/** 카드용 글 지도: cx_id → 평형대 → "25억대"(배지 "추정"은 화면이 붙임). 그 평형대에 최근 3개월 거래가 없을 때만 값이 있음 */
export type EstCardText = Record<string, Record<string, string>>;
export async function loadEstCard(): Promise<EstCardText> {
  const f = await cardFile();
  const out: EstCardText = {};
  for (const [cx, bands] of Object.entries(f?.complexes ?? {})) out[cx] = Object.fromEntries(Object.entries(bands).map(([b, v]) => [b, eokBand(v)]));
  return out;
}

/** 확인 요청 1단계 머리줄 "추정 25억대"(카드와 같은 값 — 고른 평형 순서대로 첫 값) */
export function estHead(map: EstCardText, cx: string, prefer: readonly string[]): string | null {
  const c = map[cx];
  if (!c) return null;
  const b = prefer.find((x) => c[x]) ?? Object.keys(c)[0];
  return b ? `${EST_COPY.badge} ${c[b]}` : null;
}
