/** A05-2 저장 v17 → v18: checkCart(없으면 빈 목록), v1~v17 저장값이 모두 올라감, v18은 형식만 정리, 손상 복구가 checkCart를 아는 키로 봄 */
import { describe, expect, it } from 'vitest';
import { ANALYSIS_STORE_VERSION, migrateAnalysisState } from '../../src/store/analysis';
import { salvageState } from '../../src/store/recovery';
import { emptySections } from '../../src/store/sections';

const AT = '2026-12-01T00:00:00.000Z';
const item = { cx_id: 'kapt:A1', url_id: 'kapt-A1', name: '가', areas: ['30'], added_at: AT };

describe('A05-2 persist v18', () => {
  it('버전 18 이상(A09a-2에서 19 — tests/store/persist-v19)', () => expect(ANALYSIS_STORE_VERSION).toBeGreaterThanOrEqual(18));
  it('v1~v17 저장값이 모두 올라가고 checkCart는 빈 목록', () => {
    for (let v = 1; v <= 17; v++) {
      const out = migrateAnalysisState({ ...emptySections(), favorites: [], recent: [], checkCart: [item] }, v) as { checkCart: unknown };
      expect(out.checkCart, `v${v}`).toEqual([]);
    }
  });
  it('v18: 형식이 맞는 줄만 남김(최대 5곳)', () => {
    const many = Array.from({ length: 7 }, (_, i) => ({ ...item, cx_id: `kapt:A${i}` }));
    const out = migrateAnalysisState({ ...emptySections(), checkCart: [...many, { bad: 1 }] }, 18) as { checkCart: { cx_id: string }[] };
    expect(out.checkCart.map((x) => x.cx_id)).toEqual(['kapt:A0', 'kapt:A1', 'kapt:A2', 'kapt:A3', 'kapt:A4']);
  });
  it('손상 복구: checkCart는 아는 키(버리지 않음), 틀린 줄만 정리', () => {
    const r = salvageState({ ...emptySections(), checkCart: [item, 'x'] }, { sectionKeys: Object.keys(emptySections()), defaults: {}, countUnknown: true });
    expect(r.dropped).not.toContain('checkCart');
    expect(r.state.checkCart).toEqual([item]);
  });
});
