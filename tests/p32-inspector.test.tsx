/**
 * P32 D 단지 인스펙터 "왜 이 색이에요?": 상태 배지 + 평형대 기준, 항목 순서(가격 → 평형대 → 규제 → 꼭 → 있으면 좋음 → 자료),
 * 빨강·노랑 까닭 한 줄, 여러 평형대 표(접힘), 근거 보기, 권유 문구 없음. 실제 자료(시나리오)로 색마다 하나씩.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, within } from '@testing-library/react';
import FitWhy from '../src/components/fit/FitWhy';
import { classifyAll, classifyComplex, type FitResult, type FitStatus } from '../src/engine/fit';
import { profileFromSections } from '../src/engine/conditions/profile';
import { PRESETS } from '../src/dev/presets';
import { countDataOf } from './helpers/p31Data';
import { forbiddenIn } from '../src/lib/wording';
import { fitSummaryLine } from '../src/lib/fitView';

afterEach(() => cleanup());

const ORDER = ['price', 'budget', 'band', 'regulation', 'pref', 'grade'];
const rank = (key: string, level?: string) => {
  if (key.startsWith('pref.')) return 4 + (level === 'nice' ? 0.5 : 0);
  return ORDER.indexOf(key);
};
const PUSHY = ['사세요', '피하세요', '추천', '유망', '적합', '사지 마', '서두르'];

function examples(): Record<
  FitStatus,
  { name: string; r: FitResult; trace: ReturnType<typeof classifyAll>['trace'] }
> {
  const out: Partial<
    Record<
      FitStatus,
      { name: string; r: FitResult; trace: ReturnType<typeof classifyAll>['trace'] }
    >
  > = {};
  for (const id of ['baseline', 'hanyang7_jeonse', 'officetel_wolse'] as const) {
    const s = PRESETS.find((p) => p.id === id)!.build().sections;
    const a = classifyAll(
      profileFromSections(s, { now: '2026-11-20T00:00:00.000Z', batchId: 'm' }),
      countDataOf(s),
    );
    for (const [cid, r] of Object.entries(a.value.byId)) {
      // 색마다 사유가 잘 보이는 단지(빨강은 가격·규제처럼 까닭이 둘 이상인 것 먼저)
      const cur = out[r.status];
      const score =
        r.items.length +
        (r.status === 'red' ? r.items.filter((i) => i.severity === 'red').length * 10 : 0);
      const curScore = cur
        ? cur.r.items.length +
          (cur.r.status === 'red' ? cur.r.items.filter((i) => i.severity === 'red').length * 10 : 0)
        : -1;
      if (!cur || score > curScore)
        out[r.status] = { name: a.value.meta[cid]!.name, r, trace: a.trace };
    }
  }
  return out as Record<
    FitStatus,
    { name: string; r: FitResult; trace: ReturnType<typeof classifyAll>['trace'] }
  >;
}

describe('P32 왜 이 색이에요?', () => {
  const ex = examples();
  for (const st of ['green', 'yellow', 'red', 'gray'] as const)
    it(`${st}: 배지·항목 순서·까닭 한 줄·근거 보기·권유 문구 없음`, () => {
      const { r, trace } = ex[st];
      const v = render(<FitWhy result={r} trace={trace} />);
      const box = v.getByTestId('fit-why');
      expect(box.dataset.status).toBe(st);
      expect(within(box).getByTestId('fit-why-badge').dataset.status).toBe(st);
      if (r.band)
        expect(within(box).getByTestId('fit-why-badge-band').textContent).toMatch(/기준$/);
      const items = within(box).getAllByTestId('fit-item');
      expect(items.length).toBe(r.items.length);
      const ranks = r.items.map((i) => rank(i.key, i.level));
      expect([...ranks].sort((a, b) => a - b)).toEqual(ranks);
      const summary = fitSummaryLine(r);
      if (st === 'red' || st === 'yellow') {
        expect(summary).toMatch(st === 'red' ? /^조건 밖인 까닭: / : /^확인이 필요한 까닭: /);
        expect(within(box).getByTestId('fit-why-summary').textContent).toBe(summary);
      } else expect(within(box).queryByTestId('fit-why-summary')).toBeNull();
      expect(within(box).getByTestId('fit-why-trace').textContent).toContain('근거 보기');
      const text = box.textContent ?? '';
      expect(forbiddenIn(text)).toEqual([]);
      for (const w of PUSHY) expect(text).not.toContain(w);
    });

  it('빨강 까닭 한 줄 예: "조건 밖인 까닭: 가격, 토지거래허가"', () => {
    const r = classifyComplex({
      complexId: 'x',
      assetType: 'apartment',
      usage: 'jeonse',
      bands: [
        {
          band: '30',
          exists: true,
          estimate: { low: 200000, mid: 210000, high: 220000, grade: 'A' },
          funds: { low: 150000, high: 170000, depositMan: 50000, depositGe: false },
        },
      ],
      priceBasis: 'fundsNeeded',
      priceLimitMan: 100000,
      budgetKnown: true,
      limitRules: [],
      prefs: [],
      regulation: {
        severity: 'block',
        text: '토지거래허가구역 아파트는 사면 2년 동안 직접 살아야 해서, 바로 전세·월세를 줄 수 없어요.',
        badge: '확인 전',
        regId: 'land-permit-seoul-apt',
      },
      estimateAsOf: '2026-10',
    }).value;
    expect(fitSummaryLine(r)).toBe('조건 밖인 까닭: 가격, 토지거래허가');
    expect(r.items.find((i) => i.key === 'regulation')!.fact).toContain('(확인 전)');
  });

  it('여러 평형대면 평형대별 결과 표를 접어 둔다', () => {
    const r = classifyComplex({
      complexId: 'x',
      assetType: 'apartment',
      usage: 'live',
      bands: [
        { band: '20', exists: true, estimate: { low: 1, mid: 2, high: 3, grade: 'A' } },
        { band: '30', exists: false, estimate: null },
      ],
      priceBasis: 'maxPrice',
      priceLimitMan: 10,
      budgetKnown: true,
      limitRules: [],
      prefs: [],
      regulation: null,
      estimateAsOf: null,
    }).value;
    const v = render(<FitWhy result={r} trace={null} />);
    const d = v.getByTestId('fit-why-bands');
    expect(d.tagName).toBe('DETAILS');
    expect(d.textContent).toContain('20평대');
    expect(d.textContent).toContain('30평대');
  });
});
