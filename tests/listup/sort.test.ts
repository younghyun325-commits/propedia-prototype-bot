/** A04 G 정렬 4단계, ? 개수 무시, 같은 입력 → 같은 순서(100회), 보조 기준 자동 바꿈 + describeSort 문장 */
import { describe, expect, it } from 'vitest';
import { AUTO_SECONDARY_NOTE, describeSort, effectiveSecondary, sortItems, sortSpecOf, type SortKeys } from '../../src/engine/listup/sort';
import { listupRun } from '../../src/engine/listup/run';
import { forbiddenIn } from '../../src/lib/wording';
import type { ListupItem, SecondaryKey } from '../../src/engine/listup/types';
import { dataOf, f, hub, money, profileOf, row, est, TODAY } from './helpers';

const it0 = (id: string, met: number, unmet: number, unknown = 0, name = id): ListupItem => ({
  cx_id: id, url_id: id, name, bjd: '', dong_name: '', type: 'apt', fitAreas: [], priceBasis: null, conds: [], metCount: met, unmetCount: unmet, unknownCount: unknown, mustUnknown: [], priceGroup: 'no_budget',
});
const k = (x: Partial<SortKeys> = {}): SortKeys => ({ commuteMin: null, priceMargin: null, households: null, approved: null, ...x });

describe('A04 sortItems', () => {
  it('✓ 많은 순 → ✗ 적은 순 → 보조 → 이름', () => {
    const items = [it0('a', 3, 2), it0('b', 4, 3), it0('c', 3, 1), it0('d', 3, 2, 0, '가'), it0('e', 3, 2, 0, '나')];
    const keys = new Map([['a', k({ households: 500 })], ['b', k()], ['c', k()], ['d', k({ households: 100 })], ['e', k({ households: 100 })]]);
    expect(sortItems(items, keys, 'households').map((x) => x.cx_id)).toEqual(['b', 'c', 'a', 'd', 'e']);
  });
  it('? 개수는 정렬에 쓰지 않는다', () => {
    const items = [it0('a', 2, 0, 5, '나'), it0('b', 2, 0, 0, '가')];
    const keys = new Map([['a', k()], ['b', k()]]);
    expect(sortItems(items, keys, 'commute').map((x) => x.cx_id)).toEqual(['b', 'a']);
  });
  it('보조 기준 4종(모르면 뒤로)', () => {
    const items = [it0('a', 1, 0), it0('b', 1, 0), it0('c', 1, 0)];
    const keys = new Map([
      ['a', k({ commuteMin: 50, priceMargin: 10, households: 10, approved: '2000-01-01' })],
      ['b', k({ commuteMin: 30, priceMargin: 99, households: 900, approved: '2020-01-01' })],
      ['c', k()],
    ]);
    const order = (s: SecondaryKey) => sortItems(items, keys, s).map((x) => x.cx_id);
    expect(order('commute')).toEqual(['b', 'a', 'c']);
    expect(order('price_margin')).toEqual(['b', 'a', 'c']);
    expect(order('households')).toEqual(['b', 'a', 'c']);
    expect(order('newish')).toEqual(['b', 'a', 'c']);
  });
  it('같은 입력이면 100번 모두 같은 순서', () => {
    const data = dataOf(Array.from({ length: 40 }, (_, i) => row(`kapt:${i}`, { name: `단지${i % 7}`, households: (i * 37) % 1300, area_types_m2: [84], summary: { est: { '30': est(100_000 + i * 1000, 90_000, 110_000 + i * 1000) } } })));
    const p = profileOf({}, money(150_000, 200_000));
    const first = listupRun(p, data, { today: TODAY }).items.map((x) => x.cx_id);
    for (let i = 0; i < 100; i++) expect(listupRun(p, data, { today: TODAY }).items.map((x) => x.cx_id)).toEqual(first);
  });
  it('통근이 기본인데 통근 값이 하나도 없으면 가격 여유로 바꾸고 sortNote', () => {
    expect(effectiveSecondary('commute', new Map([['a', k()]]))).toEqual({ secondary: 'price_margin', note: AUTO_SECONDARY_NOTE });
    expect(effectiveSecondary('commute', new Map([['a', k({ commuteMin: 3 })]]))).toEqual({ secondary: 'commute' });
    expect(effectiveSecondary('households', new Map())).toEqual({ secondary: 'households' });
    const cx = row('a');
    const r = listupRun(profileOf({ commute: f({ hubId: 'h', minutes: 30 }) }), dataOf([cx], { commute: { h: hub('h', 'empty') } }), { today: TODAY });
    expect(r.sortSpec.secondary).toBe('price_margin');
    expect(r.sortNote).toBe(AUTO_SECONDARY_NOTE);
    const ok = listupRun(profileOf({ commute: f({ hubId: 'h', minutes: 30 }) }), dataOf([cx], { commute: { h: hub('h', 'ok', { a: 20 }) } }), { today: TODAY });
    expect(ok.sortSpec.secondary).toBe('commute');
    expect(ok.sortNote).toBeUndefined();
  });
});

describe('A04 describeSort', () => {
  it('보조 기준 4종 문장, 금지어·순위 표현 없음', () => {
    const want: Record<SecondaryKey, string> = { commute: '통근 시간이 짧은', price_margin: '가격 여유가 큰', households: '세대수가 많은', newish: '준공이 최근인' };
    for (const s of Object.keys(want) as SecondaryKey[]) {
      const t = describeSort(sortSpecOf(s), s === 'price_margin' ? AUTO_SECONDARY_NOTE : undefined);
      expect(t).toContain('충족한 조건이 많은 순이에요. 같으면 못 맞춘 조건이 적은 순');
      expect(t).toContain(want[s]);
      expect(forbiddenIn(t)).toEqual([]);
      expect(t).not.toMatch(/\d+\s*위|추천|베스트|순위|랭킹|점수|1등|최고/);
    }
  });
});
