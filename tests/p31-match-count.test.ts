/**
 * P31 A-5 countMatchingComplexes = 지금 regions.ts "가격·교육 모두 만족"(assetRows matches === true)이고,
 * 옮긴 프로필(선호 조건 모두 '꼭')에서 S13 '이 동' 탭 숫자(dongSummaryOf().matches)와 정확히 같다(시나리오 4개, 동별).
 * 반환 모양({ value: { total, byDong }, trace })은 P32 약속이라 고정한다.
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
    it(`${preset.id}: 동별 개수 = S13 '이 동' 탭(dongSummaryOf) · 합계 = assetRows matches 단지 수`, () => {
      const st = preset.build();
      const s = st.sections;
      const profile = profileFromSections(s, { now: NOW, batchId: 'm' });
      const c = countMatchingComplexes(profile, countDataOf(s));
      // 반환 모양 고정(P32 약속)
      expect(Object.keys(c).sort()).toEqual(['trace', 'value']);
      expect(Object.keys(c.value).sort()).toEqual(['byDong', 'total']);
      expect(Object.keys(c.trace).sort()).toEqual(['assumptions', 'formula', 'rules', 'warnings']);

      const parts = s13Parts(s);
      const dongs = parts[0]!.dongs.map((d) => d.bjd_code);
      for (const bjd of dongs) {
        const tab = parts
          .map((p) => dongSummaryOf(p, bjd))
          .reduce((a, x) => a + (x?.matches ?? 0), 0);
        expect([bjd, c.value.byDong[bjd] ?? 0]).toEqual([bjd, tab]);
      }
      const direct = new Set(parts.flatMap((p) => assetRows(p).filter((r) => r.matches === true).map((r) => r.complex_id)));
      expect(c.value.total).toBe(direct.size);
      if (preset.id === 'boundary') expect(c.value.total).toBe(0);
    });
  }

  it("'있으면 좋음' 선호 조건은 세지 않는다('꼭'만 판정)", () => {
    const s = PRESETS.find((p) => p.id === 'hanyang7_jeonse')!.build().sections;
    const data = countDataOf(s);
    const p0 = profileFromSections(s, { now: NOW, batchId: 'm' });
    const must = countMatchingComplexes(p0, data).value.total;
    const p1 = applyChanges(
      p0,
      [
        { key: 'pref.elementary', value: { selected: true, level: 'nice' }, source: 'user_edited' },
        { key: 'pref.academy', value: { selected: true, level: 'nice' }, source: 'user_edited' },
      ],
      'chip',
      { now: NOW, batchId: 'b' },
    ).profile;
    const none = countMatchingComplexes(p1, data).value.total;
    const noEdu = { ...s, preferences: {} };
    const p2 = profileFromSections(noEdu, { now: NOW, batchId: 'm' });
    expect(none).toBe(countMatchingComplexes(p2, countDataOf(noEdu)).value.total);
    expect(none).toBeGreaterThanOrEqual(must);
  });

  it('관심 동이 있으면 그 동만 센다', () => {
    const s = PRESETS[0]!.build().sections;
    const data = countDataOf(s);
    const p0 = profileFromSections(s, { now: NOW, batchId: 'm' });
    const all = countMatchingComplexes(p0, data).value;
    const one = Object.keys(all.byDong)[0]!;
    const p1 = applyChanges(p0, [{ key: 'conditions.dongs', value: [one], source: 'user_edited' }], 'chip', { now: NOW, batchId: 'b' }).profile;
    const c = countMatchingComplexes(p1, data).value;
    expect(c.total).toBe(all.byDong[one]);
    expect(Object.keys(c.byDong)).toEqual([one]);
  });

  it('기준 금액이 없으면 0곳 + limit_unknown', () => {
    const s = { ...PRESETS[0]!.build().sections, funding: { cashMan: 50000 } };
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
