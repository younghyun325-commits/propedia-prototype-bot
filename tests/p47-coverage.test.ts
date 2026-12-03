/**
 * P47 B-1 조건 맞춤순(engine/fitCoverage, D125·D126): 분자·분모, 판정 못함 제외, 관심 동·규제·등급·예산 줄은 분모 밖, 같은 무게,
 * 내림 백분율, 분모 0, 정렬 4단계, 신호등 결과(FitWhy가 보이는 조건 줄)와 같은 개수.
 */
import { describe, expect, it } from 'vitest';
import { compareCoverage, coverageList, coverageOf, coverageFor, splitCoverage, type CoverageRow } from '../src/engine/fitCoverage';
import { classifyAll, type FitItem, type FitResult } from '../src/engine/fit';
import { PRESETS } from '../src/dev/presets';
import { profileFromSections } from '../src/engine/conditions/profile';
import { countDataOf } from './helpers/p31Data';
import { coverageValueText } from '../src/lib/coverageCopy';

const it_ = (key: FitItem['key'], verdict: FitItem['verdict'], level?: 'must' | 'nice'): FitItem => ({ key, verdict, severity: 'none', fact: 'f', ...(level ? { level } : {}) });
const res = (items: FitItem[], status: FitResult['status'] = 'yellow'): FitResult => ({ status, band: '30', items, priceBasis: 'maxPrice', priceLimitMan: 1, perBand: [] });

describe('P47 coverageOf', () => {
  it('맞음·확인 필요·안 맞음·판정 못함, 분모 = 맞음 + 확인 필요 + 안 맞음, 내림 백분율', () => {
    const c = coverageOf(
      res([
        it_('price', 'partial'),
        it_('band', 'pass'),
        it_('regulation', 'fail'),
        it_('pref.station_near', 'pass', 'must'),
        it_('pref.new_5y', 'fail', 'nice'),
        it_('pref.gtx', 'unknown', 'must'),
        it_('grade', 'partial'),
      ]),
      'apartment',
    );
    // 가격 확인 필요, 집 종류 맞음, 평형대 맞음, 역 맞음, 신축 안 맞음, GTX 판정 못함 — 규제·등급은 셈 밖
    expect([c.met, c.check, c.unmet, c.unknown, c.total]).toEqual([3, 1, 1, 1, 5]);
    expect(c.percent).toBe(60);
    expect(c.items.map((i) => i.key)).toEqual(['price', 'assetType', 'band', 'pref.station_near', 'pref.new_5y', 'pref.gtx']);
    expect(coverageValueText(c)).toBe('맞음 3/5 · 60%');
  });
  it("'꼭'과 '있으면 좋음'은 같은 무게(가산 없음), 백분율은 내림", () => {
    const a = coverageOf(res([it_('price', 'pass'), it_('band', 'pass'), it_('pref.new_5y', 'fail', 'must')]), 'apartment');
    const b = coverageOf(res([it_('price', 'pass'), it_('band', 'pass'), it_('pref.new_5y', 'fail', 'nice')]), 'apartment');
    expect([a.met, a.total, a.percent]).toEqual([b.met, b.total, b.percent]);
    expect(a.percent).toBe(75); // 3/4
    // 가격 안 맞음 · 집 종류 맞음 · 평형대 안 맞음 = 1/3 = 33.3… → 33
    const third = coverageOf(res([it_('price', 'fail'), it_('band', 'fail')]), 'apartment');
    expect([third.met, third.total, third.percent]).toEqual([1, 3, 33]);
  });
  it('예산 없음이면 가격 = 판정 못함, 평형대 줄 이름은 오피스텔이면 오피스텔 면적', () => {
    const c = coverageOf(res([it_('price', 'unknown'), it_('budget', 'unknown'), it_('band', 'pass')]), 'officetel');
    expect(c.items.find((i) => i.key === 'price')!.result).toBe('unknown');
    expect(c.items.find((i) => i.key === 'band')!.label).toBe('오피스텔 면적');
    expect([c.met, c.total, c.unknown]).toEqual([2, 2, 1]);
  });
});

describe('P47 정렬(D126)', () => {
  const row = (o: Partial<CoverageRow>): CoverageRow => ({ complexId: o.name ?? 'x', name: 'x', bjd: '1', assetType: 'apartment', status: 'yellow', met: 1, check: 0, unmet: 0, unknown: 0, total: 1, percent: 100, items: [], ...o });
  it('같은 백분율이면 판정 못함이 적은 쪽이 앞(신호등 순서보다 먼저)', () => {
    const rows = [
      row({ name: '가', percent: 100, status: 'green', unknown: 2 }),
      row({ name: '나', percent: 100, status: 'red', unknown: 0 }),
      row({ name: '다', percent: 100, status: 'green', unknown: 1 }),
    ].sort(compareCoverage);
    expect(rows.map((r) => r.name)).toEqual(['나', '다', '가']);
  });
  it('회색은 본 목록에서 빠지고 묶음에만(순서 그대로)', () => {
    const rows = [row({ name: '가', status: 'gray' }), row({ name: '나', status: 'green' }), row({ name: '다', status: 'gray', percent: 50 })];
    const { main, gray } = splitCoverage(rows);
    expect(main.map((r) => r.name)).toEqual(['나']);
    expect(gray.map((r) => r.name)).toEqual(['가', '다']);
  });
  it('백분율 → 판정 못함 → 신호등 순서 → 맞음 수 → 가나다, 판정할 조건 없음은 맨 뒤', () => {
    const rows = [
      row({ name: '라', percent: null, total: 0, met: 0 }),
      row({ name: '다', percent: 80, status: 'red', met: 4 }),
      row({ name: '나', percent: 80, status: 'green', met: 4 }),
      row({ name: '가', percent: 80, status: 'green', met: 8 }),
      row({ name: '마', percent: 80, status: 'green', met: 4 }),
      row({ name: '바', percent: 90, status: 'gray', met: 1 }),
    ].sort(compareCoverage);
    expect(rows.map((r) => r.name)).toEqual(['바', '가', '나', '마', '다', '라']);
  });
});

describe('P47 실제 자료(시나리오 1)', () => {
  const s = PRESETS.find((p) => p.id === 'baseline')!.build().sections;
  const all = classifyAll(profileFromSections(s, { now: '2026-11-24T00:00:00.000Z', batchId: 't' }), countDataOf(s)).value;
  it('목록 = classifyAll의 모든 단지(관심 동이 없으면), 관심 동은 범위만 줄인다(분모는 그대로)', () => {
    const list = coverageList(all);
    expect(list.length).toBe(Object.keys(all.byId).length);
    const dong = list[0]!.bjd;
    const sub = coverageList(all, [dong]);
    expect(sub.every((r) => r.bjd === dong)).toBe(true);
    for (const r of sub) expect(r.total).toBe(list.find((x) => x.complexId === r.complexId)!.total);
    expect(coverageList(all)).toBe(list);
  });
  it('실제 자료: 본 목록에 회색 없음, 회색은 모두 묶음에(합 = 전체)', () => {
    const list = coverageList(all);
    const { main, gray } = splitCoverage(list);
    expect(main.some((r) => r.status === 'gray')).toBe(false);
    expect(gray.every((r) => r.status === 'gray')).toBe(true);
    expect(main.length + gray.length).toBe(list.length);
    expect(gray.length).toBe(Object.values(all.byId).filter((r) => r.status === 'gray').length);
  });
  it('단지마다 맞음·분모 = 그 단지 신호등 조건 줄(가격·평형대·선호)에서 센 수 + 집 종류', () => {
    for (const r of coverageList(all).slice(0, 50)) {
      const fit = all.byId[r.complexId]!;
      const noBudget = fit.items.some((i) => i.key === 'budget');
      const rows = fit.items.filter((i) => i.key === 'band' || i.key.startsWith('pref.') || (i.key === 'price' && !noBudget));
      expect(r.met).toBe(1 + rows.filter((i) => i.verdict === 'pass').length);
      expect(coverageFor(all, r.complexId)!.met).toBe(r.met);
    }
  });
});
