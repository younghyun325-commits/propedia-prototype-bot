/** A04 H 완화 제안: 0·1·2곳일 때만, 돈 조건 풀기 없음, 늘어나는 것만, 최대 3개, 순서, 없으면 relaxNote */
import { describe, expect, it } from 'vitest';
import { listupRun } from '../../src/engine/listup/run';
import { NO_RELAX_NOTE } from '../../src/engine/listup/sort';
import { dataOf, est, f, hub, money, profileOf, row, TODAY } from './helpers';

const many = (n: number, extra = {}) => Array.from({ length: n }, (_, i) => row(`kapt:${i}`, { households: 300, area_types_m2: [84], ...extra }));

describe('A04 relax', () => {
  it('남은 단지가 3곳 이상이면 계산하지 않음', () => {
    const r = listupRun(profileOf({ must: f(['large_complex']) }), dataOf([...many(2), ...many(3).map((x, i) => ({ ...x, cx_id: `big${i}`, households: 2000 }))]), { today: TODAY });
    expect(r.counts.items).toBe(3);
    expect(r.relax).toEqual([]);
    expect(r.relaxNote).toBeUndefined();
  });
  it('0곳: 필수 → 선택 · 평형 한 단계 · 오피스텔 더하기, 늘어나는 순 최대 3개(같으면 표 순서)', () => {
    const rows = [
      ...many(5, { area_types_m2: [84] }), // 대단지 필수 때문에 빠짐(300세대)
      ...Array.from({ length: 2 }, (_, i) => row(`o${i}`, { type: 'officetel' as const, area_types_m2: [84], households: 2000 })),
      row('big', { households: 2000, area_types_m2: [55] }), // 59㎡ 아래 → 한 단계(49.5㎡) 넓히면 나옴
    ];
    const p = profileOf({ must: f(['large_complex']), area_m2: f({ min: 59, max: 85 }), property_types: f(['apartment']) });
    const r = listupRun(p, dataOf(rows), { today: TODAY });
    expect(r.counts.items).toBe(0);
    expect(r.relax.map((x) => x.id)).toEqual(['must_to_optional:large_complex', 'add_officetel', 'area_one_step:down']);
    expect(r.relax.map((x) => x.count)).toEqual([5, 2, 1]);
    expect(r.relax[0]!.sentence).toBe("필수 조건 '대단지'를 선택으로 바꾸면 5곳이 나와요.");
    expect(r.relax.length).toBeLessThanOrEqual(3);
  });
  it('돈 조건은 풀지 않는다(가격으로만 빠지면 제안 없음 + relaxNote)', () => {
    const rows = many(4, { summary: { est: { '30': est(300_000, 280_000, 320_000) } } });
    const r = listupRun(profileOf({}, money(100_000, 150_000)), dataOf(rows), { today: TODAY });
    expect(r.counts.items).toBe(0);
    expect(r.relax).toEqual([]);
    expect(r.relaxNote).toBe(NO_RELAX_NOTE);
    for (const x of r.relax) expect(x.id).not.toMatch(/cash|income|loan|price|money/);
  });
  it('통근 +10분은 통근 값이 있을 때만 시도', () => {
    const a = row('a');
    const p = profileOf({ commute: f({ hubId: 'h', minutes: 30 }), must: f(['large_complex']) });
    const none = listupRun(p, dataOf([a], { commute: { h: hub('h', 'empty') } }), { today: TODAY });
    expect(none.relax.map((x) => x.id)).not.toContain('commute_plus10');
    const b = row('b', { households: 2000 });
    const ok = listupRun(profileOf({ commute: f({ hubId: 'h', minutes: 30 }) }), dataOf([b], { commute: { h: hub('h', 'ok', { b: 45 }) } }), { today: TODAY });
    expect(ok.counts.items).toBe(0); // 45 > 30 + 10 → COMMUTE
    expect(ok.relax[0]).toMatchObject({ id: 'commute_plus10', count: 1, sentence: '통근 허용을 30분에서 40분으로 늘리면 1곳이 나와요.' });
  });
});
