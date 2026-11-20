/**
 * P32 A 단지 조건 비교(신호등) 엔진 fit.ts: 판정 순서·회색 조건·가격 경계값·단조성·예산 없음·여러 평형대·오피스텔 규제·
 * 토지거래허가 × 활용 방식·기간 지난 날짜·C등급·'꼭' 자료 없음.
 */
import { describe, expect, it } from 'vitest';
import {
  classifyAll,
  classifyComplex,
  FIT_RANK,
  type ClassifyInput,
  type FitBandInput,
  type FitStatus,
} from '../src/engine/fit';
import { PRESETS } from '../src/dev/presets';
import { profileFromSections } from '../src/engine/conditions/profile';
import { countDataOf } from './helpers/p31Data';
import type { AnalysisSections } from '../src/store/analysis';

const NOW = '2026-11-20T00:00:00.000Z';
const band = (over: Partial<FitBandInput> = {}): FitBandInput => ({
  band: '30',
  exists: true,
  estimate: { low: 100000, mid: 110000, high: 120000, grade: 'A' },
  ...over,
});
const base = (over: Partial<ClassifyInput> = {}): ClassifyInput => ({
  complexId: 'x',
  assetType: 'apartment',
  usage: 'live',
  bands: [band()],
  priceBasis: 'maxPrice',
  priceLimitMan: 130000,
  budgetKnown: true,
  limitRules: [],
  prefs: [],
  regulation: {
    severity: 'none',
    text: '직접 살 집으로 산다면, 사기 전에 구청 허가를 받아야 해요.',
    badge: '확인 전',
    regId: 'land-permit-seoul-apt',
  },
  estimateAsOf: '2026-10',
  ...over,
});
const st = (x: ClassifyInput): FitStatus => classifyComplex(x).value.status;

describe('P32 fit — 판정 순서', () => {
  it('기본: 가격 pass + A등급 + 규제 none → 초록, 항목 순서 가격 → 평형대 → 규제 → 꼭 → 있으면 좋음 → 등급', () => {
    const r = classifyComplex(
      base({
        prefs: [
          {
            id: 'academy',
            label: '학원가 가까움',
            level: 'nice',
            verdict: 'pass',
            fact: '학원가 가까움(있으면 좋음): 1km 안 학원 100곳',
          },
          {
            id: 'elementary',
            label: '초품아',
            level: 'must',
            verdict: 'pass',
            fact: '초품아(꼭): 어느초등학교까지 직선거리 100m',
          },
        ],
      }),
    ).value;
    expect(r.status).toBe('green');
    expect(r.items.map((i) => i.key)).toEqual([
      'price',
      'band',
      'regulation',
      'pref.elementary',
      'pref.academy',
      'grade',
    ]);
  });

  it('빨강 사유가 하나라도 있으면 다른 조건과 관계없이 빨강', () => {
    const reds: Partial<ClassifyInput>[] = [
      { priceLimitMan: 90000 },
      { prefs: [{ id: 'elementary', label: '초품아', level: 'must', verdict: 'fail', fact: 'f' }] },
      { bands: [band({ exists: false, estimate: null })] },
      { regulation: { severity: 'block', text: 't', badge: null, regId: 'land-permit-seoul-apt' } },
    ];
    for (const r of reds) {
      expect(st(base(r))).toBe('red');
      // 추정 없음 + C등급 + 예산 없음과 겹쳐도 빨강
      expect(
        st(
          base({
            ...r,
            budgetKnown: false,
            bands: r.bands ?? [
              band({ estimate: { low: 100000, mid: 110000, high: 120000, grade: 'C' } }),
            ],
          }),
        ),
      ).toBe('red');
    }
  });

  it('회색은 추정 없음 + 빨강 사유 없음일 때만', () => {
    expect(st(base({ bands: [band({ estimate: null })] }))).toBe('gray');
    expect(st(base({ bands: [band({ estimate: null })], budgetKnown: false }))).toBe('gray');
    expect(
      st(
        base({
          bands: [band({ estimate: null })],
          regulation: { severity: 'block', text: 't', badge: null, regId: 'r' },
        }),
      ),
    ).toBe('red');
    // 어느 평형대도 거래 기록이 없는 단지(평형대가 없다고 단정하지 않음)
    expect(st(base({ bands: [band({ exists: false, estimate: null, anyBand: false })] }))).toBe(
      'gray',
    );
    expect(st(base({ bands: [band({ exists: false, estimate: null, anyBand: true })] }))).toBe(
      'red',
    );
  });

  it('가격 경계값: 상한 = 기준 → pass, 하한 = 기준 → partial, 하한 > 기준 → fail', () => {
    const price = (lim: number) =>
      classifyComplex(base({ priceLimitMan: lim })).value.items.find((i) => i.key === 'price')!
        .verdict;
    expect(price(120000)).toBe('pass');
    expect(price(119999)).toBe('partial');
    expect(price(100000)).toBe('partial');
    expect(price(99999)).toBe('fail');
    // 전세·월세: 필요한 내 돈 범위
    const f = (lim: number) =>
      classifyComplex(
        base({
          usage: 'jeonse',
          priceBasis: 'fundsNeeded',
          priceLimitMan: lim,
          bands: [
            band({ funds: { low: 40000, high: 60000, depositMan: 60000, depositGe: false } }),
          ],
        }),
      ).value.items.find((i) => i.key === 'price')!.verdict;
    expect(f(60000)).toBe('pass');
    expect(f(40000)).toBe('partial');
    expect(f(39999)).toBe('fail');
  });

  it('노랑 사유: 걸침 · 있으면 좋음 못 채움 · C등급 · 꼭 자료 없음 · 규제 check · 예산 없음', () => {
    expect(st(base({ priceLimitMan: 110000 }))).toBe('yellow');
    expect(
      st(
        base({
          prefs: [
            { id: 'academy', label: '학원가 가까움', level: 'nice', verdict: 'fail', fact: 'f' },
          ],
        }),
      ),
    ).toBe('yellow');
    expect(st(base({ bands: [band({ estimate: { low: 1, mid: 1, high: 1, grade: 'C' } })] }))).toBe(
      'yellow',
    );
    expect(
      st(
        base({
          prefs: [
            { id: 'elementary', label: '초품아', level: 'must', verdict: 'unknown', fact: 'f' },
          ],
        }),
      ),
    ).toBe('yellow');
    expect(
      st(base({ regulation: { severity: 'check', text: 't', badge: null, regId: 'r' } })),
    ).toBe('yellow');
    expect(st(base({ budgetKnown: false }))).toBe('yellow');
    // 있으면 좋음 자료 없음은 색을 바꾸지 않는다
    expect(
      st(
        base({
          prefs: [
            { id: 'academy', label: '학원가 가까움', level: 'nice', verdict: 'unknown', fact: 'f' },
          ],
        }),
      ),
    ).toBe('green');
  });

  it('예산 0·없음 → 초록 0(가격 unknown, 추정 있으면 노랑·없으면 회색)', () => {
    const r = classifyComplex(base({ priceLimitMan: null, budgetKnown: false })).value;
    expect(r.status).toBe('yellow');
    expect(r.items.find((i) => i.key === 'price')!.verdict).toBe('unknown');
    expect(
      st(base({ priceLimitMan: null, budgetKnown: false, bands: [band({ estimate: null })] })),
    ).toBe('gray');
  });

  it('여러 평형대: 가장 좋은 결과(초록 > 노랑 > 회색 > 빨강)와 그 평형대, 평형대별 결과', () => {
    const r = classifyComplex(
      base({
        priceLimitMan: 115000,
        bands: [
          band({ band: '20', exists: false, estimate: null }),
          band({ band: '30' }),
          band({ band: '40+', estimate: { low: 50000, mid: 60000, high: 70000, grade: 'B' } }),
        ],
      }),
    ).value;
    expect(r.status).toBe('green');
    expect(r.band).toBe('40+');
    expect(r.perBand).toEqual([
      { band: '20', status: 'red' },
      { band: '30', status: 'yellow' },
      { band: '40+', status: 'green' },
    ]);
    const g = classifyComplex(
      base({
        bands: [
          band({ band: '20', exists: false, estimate: null }),
          band({ band: '30', estimate: null }),
        ],
      }),
    ).value;
    expect([g.status, g.band]).toEqual(['gray', '30']);
  });

  it('단조성: 예산(가격 기준)을 올리면 상태가 나빠지지 않는다(무작위 단지 200개 × 예산 단계)', () => {
    let seed = 42;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const grades = ['A', 'B', 'C', null] as const;
    for (let i = 0; i < 200; i++) {
      const low = 50000 + Math.floor(rnd() * 300000);
      const high = low + Math.floor(rnd() * 100000);
      const est =
        rnd() < 0.15
          ? null
          : { low, mid: (low + high) / 2, high, grade: grades[Math.floor(rnd() * 4)]! };
      const rental = rnd() < 0.5;
      const dep = Math.floor(rnd() * low);
      const x = base({
        usage: rental ? 'jeonse' : 'live',
        priceBasis: rental ? 'fundsNeeded' : 'maxPrice',
        bands: [
          band({
            exists: rnd() > 0.1,
            estimate: est,
            funds:
              est && rental
                ? { low: low - dep, high: high - dep, depositMan: dep, depositGe: false }
                : null,
          }),
        ],
        regulation: rnd() < 0.2 ? { severity: 'check', text: 't', badge: null, regId: 'r' } : null,
      });
      let prev = -1;
      for (let lim = 10000; lim <= 600000; lim += 10000) {
        const rank = FIT_RANK[st({ ...x, priceLimitMan: lim })];
        expect(rank).toBeGreaterThanOrEqual(prev);
        prev = rank;
      }
    }
  });
});

describe('P32 fit — 실제 자료(classifyAll)', () => {
  const sectionsOf = (id: string): AnalysisSections =>
    PRESETS.find((p) => p.id === id)!.build().sections;
  const allOf = (s: AnalysisSections, today?: string) =>
    classifyAll(profileFromSections(s, { now: NOW, batchId: 'm' }), countDataOf(s, today)).value;

  it('오피스텔은 규제 영향 none(초록이 나올 수 있다)', () => {
    const a = allOf(sectionsOf('officetel_wolse'));
    const rs = Object.values(a.byId).map((r) => r.items.find((i) => i.key === 'regulation'));
    expect(rs.every((i) => i && i.severity === 'none')).toBe(true);
    expect(Object.values(a.byId).some((r) => r.status === 'green')).toBe(true);
  });

  it('토지거래허가 아파트 + 전세 놓기 → 빨강, 같은 단지 실거주 → 규제 none', () => {
    const jeonse = sectionsOf('hanyang7_jeonse');
    const a = allOf(jeonse);
    const withPnu = Object.entries(a.byId).filter(
      ([, r]) => r.items.find((i) => i.key === 'regulation')?.verdict === 'fail',
    );
    expect(withPnu.length).toBeGreaterThan(700);
    for (const [, r] of withPnu) expect(r.status).toBe('red');
    const live = allOf({ ...jeonse, listing: { ...jeonse.listing, use: 'live' } });
    for (const [id] of withPnu)
      expect(live.byId[id]!.items.find((i) => i.key === 'regulation')!.severity).toBe('none');
  });

  it('기간이 지난 날짜(2027-01-01)면 토지거래허가 block → check(노랑 사유)', () => {
    const a = allOf(sectionsOf('hanyang7_jeonse'), '2027-01-01');
    const regs = Object.values(a.byId).map((r) => r.items.find((i) => i.key === 'regulation')!);
    expect(regs.some((i) => i.severity === 'red')).toBe(false);
    expect(regs.filter((i) => i.severity === 'yellow').length).toBeGreaterThan(700);
    expect(regs.find((i) => i.severity === 'yellow')!.fact).toContain(
      '기간이 지나 다시 확인이 필요해요',
    );
  });

  it('C등급 → 노랑, 꼭 자료 없음(위치 없는 단지) → 노랑 사유', () => {
    const a = allOf(sectionsOf('baseline'));
    const c = Object.values(a.byId).find(
      (r) =>
        r.items.some((i) => i.key === 'grade' && i.verdict === 'partial') &&
        !r.items.some((i) => i.severity === 'red'),
    )!;
    expect(c.status).toBe('yellow');
    const h = allOf(sectionsOf('hanyang7_jeonse'));
    const unk = Object.values(h.byId)
      .flatMap((r) => r.items)
      .filter((i) => i.key.startsWith('pref.') && i.verdict === 'unknown');
    expect(unk.length).toBeGreaterThan(0);
    for (const i of unk) expect(i.severity).toBe('yellow');
  });

  it('경계값 시나리오(보유 자산 0): 초록 0', () => {
    const a = allOf(sectionsOf('boundary'));
    expect(Object.values(a.byId).filter((r) => r.status === 'green')).toHaveLength(0);
  });
});
