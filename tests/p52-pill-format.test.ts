/**
 * P52 D166·D167 유리 상자 모양 규칙: 칸 순서 초록 → 파랑 → 노랑, 0인 칸은 속 빈 점·옅은 회색, 10 이상 숫자 그대로, 그림 이름 식, 금지어 없음.
 * 글꼴(glyphs)이 없어 format 표현식 대신 상자 전체를 그림 한 장으로 그린다(D167 해석) — 그림 이름 식이 칸 수를 담는다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { fitStyle } from '../src/lib/fitView';
import { PILL_EMPTY, PILL_INK, PILL_ORDER, PILL_SORT_KEY, parsePillImageId, pillIconExpr, pillImageId, pillSlots, pillText } from '../src/features/map/map/fitPills';
import { appCxLayers, APP_CX_PILL_LAYER } from '../src/features/map/map/fitPins';
import { FORBIDDEN_WORDS } from '../src/lib/wording';

const ROOT = path.resolve(__dirname, '..');

describe('P52 유리 상자 칸', () => {
  it('칸 순서는 초록 → 파랑 → 노랑 고정', () => {
    expect(PILL_ORDER).toEqual(['green', 'blue', 'yellow']);
    expect(pillSlots({ yellow: 5, green: 2, blue: 1 }, true).map((s) => s.cat)).toEqual(['green', 'blue', 'yellow']);
  });
  it('0인 칸은 지우지 않고 속 빈 점(○) + 옅은 회색 숫자, 아닌 칸은 신호등 색 점(●) + 진한 숫자', () => {
    const [g, b, y] = pillSlots({ green: 0, blue: 1, yellow: 5 }, true);
    expect(g).toMatchObject({ cat: 'green', n: 0, empty: true, dot: '○', dotColor: PILL_EMPTY, numColor: PILL_EMPTY });
    expect(b).toMatchObject({ cat: 'blue', n: 1, empty: false, dot: '●', dotColor: fitStyle('blue').fill, numColor: PILL_INK });
    expect(y).toMatchObject({ cat: 'yellow', n: 5, dotColor: fitStyle('yellow').fill });
    expect(PILL_INK).toBe('#1f2328');
    expect(PILL_EMPTY).toBe('#9aa0a6');
  });
  it('10 이상도 숫자 그대로(99+ 같은 줄임 없음), 칸 사이 공백 두 칸', () => {
    expect(pillText(pillSlots({ green: 2, blue: 0, yellow: 135 }, true))).toBe('● 2  ○ 0  ● 135');
    expect(pillText(pillSlots({ green: 12, yellow: 0 }, false))).toBe('● 12  ○ 0');
  });
  it('그림 이름 식 = 칸 수 + 파랑 칸 + 바탕 + 배율, 이름을 다시 읽을 수 있다', () => {
    expect(pillIconExpr(true, 'photo', 1.25)).toEqual([
      'concat', 'fit-pill|', ['to-string', ['get', 'green']], '|', ['to-string', ['get', 'blue']], '|', ['to-string', ['get', 'yellow']], '|', '1', '|', 'photo', '|', '1.25',
    ]);
    expect(pillImageId(2, 7, 5, false, 'normal', 1)).toBe('fit-pill|2|0|5|0|normal|1');
    expect(parsePillImageId('fit-pill|2|1|5|1|solid|1.125')).toEqual({ g: 2, b: 1, y: 5, blueOn: true, variant: 'solid', scale: 1.125 });
    expect(parsePillImageId('fit-pat-red')).toBeNull();
    expect(parsePillImageId('fit-pill|2|1|5|1|glass|1')).toBeNull();
  });
  it('기호 층: icon-image 식·겹침 허용 안 함·sort key(초록 많은 묶음 → 노랑 많은 묶음)', () => {
    const l = appCxLayers('#5d34a9', ['==', ['get', 'id'], ''], { iconExpr: pillIconExpr(false, 'normal', 1), filter: ['has', 'point_count'], visible: true }).find((x) => x.id === APP_CX_PILL_LAYER) as {
      type: string;
      layout: Record<string, unknown>;
    };
    expect(l.type).toBe('symbol');
    expect(l.layout['icon-allow-overlap']).toBe(false);
    expect(l.layout['symbol-sort-key']).toEqual(PILL_SORT_KEY);
    expect(PILL_SORT_KEY).toEqual(['-', 0, ['+', ['*', ['get', 'green'], 10000], ['get', 'yellow']]]);
    expect(l.layout['text-field']).toBeUndefined();
  });
  it('조건 비교일 때 옛 흰 원(app-cx-cluster)은 숨기고 유리 상자를 보인다', () => {
    const on = appCxLayers('#000', [], { iconExpr: [], filter: [], visible: true });
    expect((on.find((x) => x.id === 'app-cx-cluster') as { layout: Record<string, unknown> }).layout.visibility).toBe('none');
    const off = appCxLayers('#000', [], { iconExpr: [], filter: [], visible: false });
    expect((off.find((x) => x.id === 'app-cx-cluster') as { layout: Record<string, unknown> }).layout.visibility).toBe('visible');
  });
  it('금지어·순위 말 없음(상자는 점과 숫자뿐), HTML 마커·backdrop-filter로 그리지 않는다', () => {
    const files = ['src/features/map/map/fitPills.ts', 'src/features/map/map/pillImage.ts'];
    for (const f of files) {
      const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
      for (const w of [...FORBIDDEN_WORDS, '많은 순', '인기', '순위', '점수']) expect(src, `${f}: ${w}`).not.toContain(w);
      expect(src).not.toContain('backdrop-filter');
      expect(src).not.toContain('Marker');
    }
  });
});
