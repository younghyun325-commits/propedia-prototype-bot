/** A09a-2 저장 v18 → v19: checkDraft(없으면 null), v1~v18 저장값이 모두 올라감, v19는 형식만 정리, 손상 복구가 checkDraft를 아는 키로 봄 */
import { describe, expect, it } from 'vitest';
import { ANALYSIS_STORE_VERSION, migrateAnalysisState } from '../../src/store/analysis';
import { salvageState } from '../../src/store/recovery';
import { emptySections } from '../../src/store/sections';
import { sanitizeCheckDraft, syncDraftCart } from '../../src/domain/checkDraft';

const AT = '2026-12-01T00:00:00.000Z';
const draft = { reached: 3, off: ['floor'], toggles: { budget: true }, cx_ids: ['kapt:A1'], updated_at: AT };

describe('A09a-2 persist v19', () => {
  it('버전 19', () => expect(ANALYSIS_STORE_VERSION).toBe(19));
  it('v1~v18 저장값이 모두 올라가고 checkDraft는 null(다른 값은 그대로)', () => {
    for (let v = 1; v <= 18; v++) {
      const out = migrateAnalysisState({ ...emptySections(), favorites: [], recent: [], checkDraft: draft }, v) as { checkDraft: unknown };
      expect(out.checkDraft, `v${v}`).toBeNull();
    }
    const cart = [{ cx_id: 'kapt:A1', url_id: 'kapt-A1', name: '가', areas: ['30'], added_at: AT }];
    const out18 = migrateAnalysisState({ ...emptySections(), checkCart: cart }, 18) as { checkCart: unknown };
    expect(out18.checkCart).toEqual(cart);
  });
  it('v19: 형식만 정리(잠긴 스위치·매물 유무 끄기·모르는 칸·돈 칸은 버림)', () => {
    const out = migrateAnalysisState(
      { ...emptySections(), checkDraft: { ...draft, off: ['floor', 'listing_exists', 'x'], toggles: { budget: true, income: true, cash: 5 }, cash_band: '5', reached: 9 } },
      19,
    ) as { checkDraft: Record<string, unknown> };
    expect(out.checkDraft).toEqual({ reached: 5, off: ['floor'], toggles: { budget: true }, cx_ids: ['kapt:A1'], updated_at: AT });
    expect(sanitizeCheckDraft('broken')).toBeNull();
    expect(sanitizeCheckDraft({ reached: 1 })).toBeNull();
  });
  it('손상 복구: checkDraft는 아는 키(버리지 않음)', () => {
    const r = salvageState({ ...emptySections(), checkDraft: draft }, { sectionKeys: Object.keys(emptySections()), defaults: {}, countUnknown: true });
    expect(r.dropped).not.toContain('checkDraft');
    expect(r.state.checkDraft).toEqual(draft);
    const bad = salvageState({ ...emptySections(), checkDraft: 7 }, { sectionKeys: Object.keys(emptySections()), defaults: {}, countUnknown: true });
    expect(bad.state.checkDraft).toBeNull();
  });
  it('담긴 단지가 바뀌면 단지 줄만 정리(질문·스위치는 그대로)', () => {
    const d = sanitizeCheckDraft({ ...draft, cx_ids: ['a', 'b'] })!;
    const s = syncDraftCart(d, ['b', 'c']);
    expect(s.cx_ids).toEqual(['b', 'c']);
    expect([s.off, s.toggles]).toEqual([d.off, d.toggles]);
    expect(syncDraftCart(s, ['b', 'c'])).toBe(s);
  });
});
