/**
 * P39 동별 탭·동 배지·정렬 이름·3D 안내에 판단 문구 금지어("추천·순위·인기·유망" + wording.ts 목록)가 없다.
 * "조건 맞음"은 P33 D16대로 "가격·교육 조건 맞음(추정 중심)"으로만 쓰므로 여기에도 없다(신호등 이름 FIT_TEXT를 씀).
 */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DONG_COPY, DONG_TAB_LABEL, dongSortLabel } from '../src/lib/dongCopy';
import { DASH_TAB_LABEL } from '../src/lib/dashCopy';
import { VIEW_3D_SCOPE_HINT } from '../src/features/map/three/ids';
import { FIT_LEGEND_SCOPE_GU } from '../src/lib/fitView';
import { dongBadgeView } from '../src/features/map/map/dongBadges';
import { forbiddenIn } from '../src/lib/wording';

const EXTRA = ['추천', '순위', '인기', '유망', '랭킹', '1위', '베스트'];

function texts(): string[] {
  const out: string[] = [DONG_TAB_LABEL, ...Object.values(DASH_TAB_LABEL), VIEW_3D_SCOPE_HINT, FIT_LEGEND_SCOPE_GU];
  for (const v of Object.values(DONG_COPY)) out.push(typeof v === 'function' ? (v as (n: never) => string)(3 as never) : v);
  for (const m of ['fit', 'age'] as const) for (const k of ['name', 'most'] as const) out.push(dongSortLabel(k, m));
  out.push(dongBadgeView('1168010100', '역삼동', { total: 5, green: 1, yellow: 2, red: 1, gray: 1 }, 'fit', true, null).aria);
  out.push(dongBadgeView('1168010100', '역삼동', { total: 5, green: 1, yellow: 2, red: 1, gray: 1 }, 'fit', false, null).aria);
  return out;
}

describe('P39 금지어', () => {
  it('문구에 금지어·순위 말이 없다', () => {
    for (const t of texts()) {
      expect(forbiddenIn(t), t).toEqual([]);
      for (const w of EXTRA) expect(t.includes(w), `${t} ← ${w}`).toBe(false);
      expect(/조건 맞음/.test(t) && !t.includes('가격·교육'), t).toBe(false);
    }
  });
  it('동별 탭·배지 코드 파일의 화면 글(주석 제외)에도 없다', () => {
    for (const f of ['src/features/map/panel/DongTab.tsx', 'src/features/map/map/DongBadge.tsx', 'src/features/map/map/dongBadges.ts', 'src/lib/dongCopy.ts']) {
      const src = fs
        .readFileSync(f, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');
      for (const w of EXTRA) expect(src.includes(w), `${f} ← ${w}`).toBe(false);
    }
  });
});
