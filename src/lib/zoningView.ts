/** P33 D 용도지역 색인 계산(순수 함수) */
import { ZONING_LEGEND, ZONING_SAME_COLOR_DE } from '../config/zoningExplain';
import { deltaE } from './colorCheck';

/** 지도에서 거의 같은 색(ΔE < 기준)인 다른 종류 이름 */
export function sameColorAs(name: string): string[] {
  const me = ZONING_LEGEND.find((z) => z.name === name);
  if (!me) return [];
  return ZONING_LEGEND.filter((z) => z.name !== name && deltaE(z.color, me.color) < ZONING_SAME_COLOR_DE).map((z) => z.name);
}
