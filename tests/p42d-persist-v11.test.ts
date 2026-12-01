/**
 * P42d B-2 persist v11: 조건 값 옆 why. v10 → v11(옛 값에는 why 없음 — 형식이 틀린 why만 지움), v8 이하 → v11도 이어서.
 * why는 said·llm 값에만 남고, 사용자가 바꾸면(user) 지우고, 답에서 정함(derived)은 규칙 reason(basis)을 쓴다.
 */
import { describe, expect, it } from 'vitest';
import { ANALYSIS_STORE_VERSION, migrateAnalysisState, migrateProfileV11 } from '../src/store/analysis';
import { PRESETS } from '../src/dev/presets';
import { profileFromSections } from '../src/engine/conditions/profile';
import { applyChanges, mergeField } from '../src/engine/conditions/merge';
import { ConditionProfileSchema } from '../src/engine/conditions/schema';
import type { ConditionField } from '../src/engine/conditions/types';

const NOW = '2026-11-22T00:00:00.000Z';
const f = (o: Partial<ConditionField>): ConditionField => ({ value: 'live', source: 'llm', locked: false, confirmed: false, updatedAt: NOW, ...o });

describe('P42d persist v11', () => {
  it('버전 19(A09a-2 — v11 내용은 그대로)', () => expect(ANALYSIS_STORE_VERSION).toBe(19));
  it('v10 → v11: why 없는 옛 값은 그대로, 형식이 틀린 why만 지운다', () => {
    const p = {
      fields: {
        a: f({}),
        b: f({ why: '출퇴근 이야기' }),
        c: f({ source: 'user', locked: true, why: '남은 것' }),
        d: f({ why: 7 as unknown as string }),
        e: f({ why: '가'.repeat(61) }),
      },
      history: [],
      suggestions: [],
      lastCount: null,
    };
    const out = migrateProfileV11(p, 10) as { fields: Record<string, ConditionField> };
    expect(out.fields.a).toEqual(p.fields.a);
    expect(out.fields.b!.why).toBe('출퇴근 이야기');
    for (const k of ['c', 'd', 'e']) expect('why' in out.fields[k]!).toBe(false);
    expect(ConditionProfileSchema.safeParse(out).success).toBe(true);
    // v11 저장값은 그대로
    expect(migrateProfileV11(p, 11)).toBe(p);
  });
  it('v8 이하 → v11: conditionProfile null(섹션에서 처음 만든다), 섹션 그대로', () => {
    const s = PRESETS[0]!.build().sections;
    const out = migrateAnalysisState({ ...s }, 8);
    expect(out.conditionProfile).toBeNull();
    expect(out.listing).toEqual(s.listing);
  });
  it('v9 → v11: 옛 출처를 옮기고(v10) why는 없음', () => {
    const s = PRESETS[0]!.build().sections;
    const p = profileFromSections(s, { now: NOW, batchId: 'm' });
    const old = { ...p, fields: { ...p.fields, 'listing.use': { ...p.fields['listing.use']!, source: 'llm_inferred' } } };
    const out = migrateAnalysisState({ ...s, conditionProfile: old }, 9).conditionProfile as { fields: Record<string, ConditionField> };
    expect(out.fields['listing.use']!.source).toBe('llm');
    expect(out.fields['listing.use']!.why).toBeUndefined();
  });
  it('why 보존(AI 값) · 사용자가 바꾸면 지움 · 답에서 정함은 why 없음', () => {
    const ctx = { key: 'listing.use', kind: 'required' as const, now: NOW, via: 'ai' as const };
    const a = mergeField(null, { key: 'listing.use', value: 'jeonse', source: 'llm', why: '세 놓을 집을 찾는다고 해서' }, ctx);
    expect(a.field.why).toBe('세 놓을 집을 찾는다고 해서');
    const said = mergeField(a.field, { key: 'listing.use', value: 'jeonse', source: 'said', why: '내가 말함' }, ctx);
    expect(said.field).toMatchObject({ source: 'said', why: '내가 말함' });
    const u = mergeField(a.field, { key: 'listing.use', value: 'live', source: 'user', why: '남으면 안 됨' }, { ...ctx, via: 'chip' });
    expect(u.field.source).toBe('user');
    expect('why' in u.field).toBe(false);
    const d = mergeField(f({ source: 'default', value: null }), { key: 'listing.use', value: 'live', source: 'derived', why: 'x', basis: '규칙' }, ctx);
    expect('why' in d.field).toBe(false);
    expect(d.field.basis).toBe('규칙');
  });
  it('같은 값·같은 출처여도 why가 바뀌면 새 까닭으로(이력 한 줄)', () => {
    const s = PRESETS[0]!.build().sections;
    const p0 = profileFromSections(s, { now: NOW, batchId: 'm' });
    const p1 = applyChanges(p0, [{ key: 'conditions.moveIn', value: 'within_6m', source: 'llm', why: '처음 까닭' }], 'ai', { now: NOW, batchId: 'b1' }).profile;
    const r = applyChanges(p1, [{ key: 'conditions.moveIn', value: 'within_6m', source: 'llm', why: '새 까닭' }], 'ai', { now: NOW, batchId: 'b2' });
    expect(r.profile.fields['conditions.moveIn']!.why).toBe('새 까닭');
    expect(r.batch?.lines).toHaveLength(1);
  });
});
