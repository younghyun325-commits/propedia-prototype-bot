/**
 * P31 A-5 → P32 B-1: countMatchingComplexes는 fit.ts 초록 단지 수다(이름·인자·반환 모양 유지, byStatus만 더함).
 * 초록은 "가격(추정 중심)·교육 모두 만족"(assetRows matches === true, S13 '이 동' 탭 dongSummaryOf().matches)의 부분집합이다
 * (추정 범위 전체·등급·규제·있으면 좋음까지 봄) — 동별로 초록 ≤ 탭 숫자(docs/plan/P32-fit-rules.md B-5).
 */
import { describe, expect, it } from 'vitest';
import { PRESETS } from '../src/dev/presets';
import { countMatchingComplexes, countUnknown } from '../src/engine/matchCount';
import { profileFromSections } from '../src/engine/conditions/profile';
import { applyChanges } from '../src/engine/conditions/merge';
import { assetRows } from '../src/engine/regions';
import { dongSummaryOf } from '../src/lib/s13Map';
import { countDataOf, s13Parts } from './helpers/p31Data';

const NOW = '2026-11-20T00:00:00.000Z';

describe('P31 countMatchingComplexes', () => {
  for (const preset of PRESETS) {
    it(`${preset.id}: 동별 초록 ≤ S13 '이 동' 탭(dongSummaryOf) · 초록 단지 ⊆ assetRows matches 단지`, () => {
      const st = preset.build();
      const s = st.sections;
      const profile = profileFromSections(s, { now: NOW, batchId: 'm' });
      const c = countMatchingComplexes(profile, countDataOf(s));
      // 반환 모양 고정(P32 약속)
      expect(Object.keys(c).sort()).toEqual(['trace', 'value']);
      // P46 D117 countWithLoan(초록 + 파랑)을 더했다(기존 칸은 그대로)
      expect(Object.keys(c.value).sort()).toEqual(['byDong', 'byStatus', 'countWithLoan', 'total']);
      expect(Object.keys(c.trace).sort()).toEqual(['assumptions', 'formula', 'rules', 'warnings']);

      const parts = s13Parts(s);
      const dongs = parts[0]!.dongs.map((d) => d.bjd_code);
      for (const bjd of dongs) {
        const tab = parts
          .map((p) => dongSummaryOf(p, bjd))
          .reduce((a, x) => a + (x?.matches ?? 0), 0);
        expect(c.value.byDong[bjd] ?? 0).toBeLessThanOrEqual(tab);
      }
      const direct = new Set(parts.flatMap((p) => assetRows(p).filter((r) => r.matches === true).map((r) => r.complex_id)));
      expect(c.value.total).toBeLessThanOrEqual(direct.size);
      expect(c.value.byStatus.green).toBe(c.value.total);
      if (preset.id === 'boundary') expect(c.value.total).toBe(0);
    });
  }

  it("선호 조건: 꼭 → 있으면 좋음으로 바꾸면 초록이 줄지 않고, 고르지 않은 것보다 많지 않다(P32)", () => {
    const s = PRESETS.find((p) => p.id === 'hanyang7_jeonse')!.build().sections;
    const data = countDataOf(s);
    const p0 = profileFromSections(s, { now: NOW, batchId: 'm' });
    const must = countMatchingComplexes(p0, data).value.total;
    const p1 = applyChanges(
      p0,
      [
        { key: 'pref.elementary', value: { selected: true, level: 'nice' }, source: 'user' },
        { key: 'pref.academy', value: { selected: true, level: 'nice' }, source: 'user' },
      ],
      'chip',
      { now: NOW, batchId: 'b' },
    ).profile;
    const none = countMatchingComplexes(p1, data).value.total;
    const noEdu = { ...s, preferences: {} };
    const p2 = profileFromSections(noEdu, { now: NOW, batchId: 'm' });
    expect(none).toBeLessThanOrEqual(countMatchingComplexes(p2, countDataOf(noEdu)).value.total);
    expect(none).toBeGreaterThanOrEqual(must);
  });

  it('관심 동이 있으면 그 동만 센다', () => {
    const s = PRESETS.find((p) => p.id === 'officetel_wolse')!.build().sections;
    const data = countDataOf(s);
    const p0 = profileFromSections(s, { now: NOW, batchId: 'm' });
    const all = countMatchingComplexes(p0, data).value;
    const one = Object.keys(all.byDong)[0]!;
    const p1 = applyChanges(p0, [{ key: 'conditions.dongs', value: [one], source: 'user' }], 'chip', { now: NOW, batchId: 'b' }).profile;
    const c = countMatchingComplexes(p1, data).value;
    expect(c.total).toBe(all.byDong[one]);
    expect(Object.keys(c.byDong)).toEqual([one]);
  });

  it('기준 금액이 없으면 0곳 + limit_unknown', () => {
    // P46: 실거주 아파트는 보유 자산만 있어도 판정한다(대출 선택을 묻지 않음) → 돈을 하나도 넣지 않은 경우
    const s = { ...PRESETS[0]!.build().sections, funding: {} };
    const c = countMatchingComplexes(profileFromSections(s, { now: NOW, batchId: 'm' }), countDataOf(s));
    expect(c.value.total).toBe(0);
    expect(countUnknown(c)).toBe(true);
  });

  it('같은 입력이면 다시 세지 않는다(메모)', () => {
    const s = PRESETS[0]!.build().sections;
    const data = countDataOf(s);
    const p = profileFromSections(s, { now: NOW, batchId: 'm' });
    expect(countMatchingComplexes(p, data)).toBe(countMatchingComplexes(p, data));
  });
});
