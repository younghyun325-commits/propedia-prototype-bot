/**
 * P31 A-3 합치기 규칙 1~4 + 묶음 되돌리기(engine/conditions/merge).
 * P40 0-C: 출처 5가지(user > said > llm > derived > default), 종류별 예외 없음(P31 "필수 조건 derived > llm·선호 조건은 AI 그대로"를 바꿈).
 */
import { describe, expect, it } from 'vitest';
import { applyChanges, mergeField, revertBatch, SOURCE_RANK } from '../src/engine/conditions/merge';
import { emptyProfile, profileFromSections } from '../src/engine/conditions/profile';
import { emptySections } from '../src/store/analysis';
import type { ConditionField, Source } from '../src/engine/conditions/types';

const NOW = '2026-11-20T00:00:00.000Z';
const f = (value: unknown, source: Source, extra: Partial<ConditionField> = {}): ConditionField => ({
  value,
  source,
  locked: source === 'user',
  confirmed: source === 'user',
  updatedAt: NOW,
  ...extra,
});
const ctx = (key: string, kind: 'required' | 'preference' = 'required') => ({ key, kind, now: NOW, via: 'ai' as const });

describe('P31·P40 출처 우선순위', () => {
  it('user > said > llm > derived > default', () => {
    const order = (Object.keys(SOURCE_RANK) as Source[]).sort((a, b) => SOURCE_RANK[b] - SOURCE_RANK[a]);
    expect(order).toEqual(['user', 'said', 'llm', 'derived', 'default']);
  });
});

describe('P31 mergeField 규칙', () => {
  it('규칙 1: 잠긴 값은 user만 바꾸고, 다른 출처는 덮지 않고 제안', () => {
    const cur = f('live', 'user');
    const r = mergeField(cur, { key: 'listing.use', value: 'jeonse', source: 'llm' }, ctx('listing.use'));
    expect(r.field).toBe(cur);
    expect(r.suggestion).toMatchObject({ key: 'listing.use', value: 'jeonse', source: 'llm' });
    expect(r.history).toBeUndefined();
    const r2 = mergeField(cur, { key: 'listing.use', value: 'wolse', source: 'said' }, ctx('listing.use'));
    expect(r2.field.value).toBe('live');
    expect(r2.suggestion?.value).toBe('wolse');
    const r3 = mergeField(cur, { key: 'listing.use', value: 'wolse', source: 'user' }, ctx('listing.use'));
    expect(r3.field).toMatchObject({ value: 'wolse', source: 'user', locked: true });
  });

  it('P40 규칙 2: AI가 채움(llm)은 답에서 정함(derived)을 덮는다(필수 조건도)', () => {
    const cur = f(['30'], 'derived');
    const r = mergeField(cur, { key: 'regions.band', value: ['20'], source: 'llm' }, ctx('regions.band'));
    expect(r.field).toMatchObject({ value: ['20'], source: 'llm', locked: false });
    // 거꾸로 derived는 llm을 덮지 못한다
    const back = mergeField(r.field, { key: 'regions.band', value: ['30'], source: 'derived' }, ctx('regions.band'));
    expect(back.rejected).toBe('lower_rank');
  });

  it('P40 규칙 2: 선호 조건도 예외 없이 표대로(AI 값이 내가 말함을 덮지 못함)', () => {
    const cur = f({ selected: false, level: 'must' }, 'said');
    const r = mergeField(
      cur,
      { key: 'pref.elementary', value: { selected: true, level: 'nice' }, source: 'llm' },
      ctx('pref.elementary', 'preference'),
    );
    expect(r.rejected).toBe('lower_rank');
    const d = mergeField(f({ selected: false, level: 'must' }, 'derived'), { key: 'pref.elementary', value: { selected: true, level: 'nice' }, source: 'llm' }, ctx('pref.elementary', 'preference'));
    expect(d.field).toMatchObject({ value: { selected: true, level: 'nice' }, source: 'llm', locked: false });
  });

  it('규칙 3: 같거나 높은 우선순위면 바꾼다', () => {
    const cur = f('live', 'said');
    expect(mergeField(cur, { key: 'listing.use', value: 'jeonse', source: 'said' }, ctx('listing.use')).field.value).toBe('jeonse');
    expect(mergeField(cur, { key: 'listing.use', value: 'wolse', source: 'derived' }, ctx('listing.use')).field.value).toBe('live');
    expect(mergeField(f('live', 'default'), { key: 'listing.use', value: 'wolse', source: 'llm' }, ctx('listing.use')).field.value).toBe('wolse');
  });

  it('규칙 4: 형식(zod)이 틀리면 받지 않는다', () => {
    const cur = f('live', 'default');
    const r = mergeField(cur, { key: 'listing.use', value: 'rent', source: 'user' }, ctx('listing.use'));
    expect(r.rejected).toBe('invalid');
    expect(r.field).toBe(cur);
    const neg = mergeField(f(null, 'default'), { key: 'funding.totalAssetsMan', value: -1, source: 'user' }, { ...ctx('funding.totalAssetsMan'), kind: 'required' });
    expect(neg.rejected).toBe('invalid');
  });

  it('규칙 4: 값이 바뀌면 이력 한 줄 + 다시 계산할 파생 필드', () => {
    const r = mergeField(f(5000, 'default'), { key: 'funding.cashMan', value: 9000, source: 'user' }, ctx('funding.cashMan'));
    expect(r.history).toMatchObject({ key: 'funding.cashMan', after: { value: 9000 } });
    expect(r.recompute).toContain('funding.totalAssetsMan');
    const u = mergeField(f(null, 'default'), { key: 'listing.use', value: 'jeonse', source: 'user' }, ctx('listing.use'));
    expect(u.recompute).toContain('price.limit');
  });
});

describe('P31 applyChanges·revertBatch', () => {
  const base = () => profileFromSections(emptySections(), { now: NOW, batchId: 'm1' });

  it('여러 필드를 한 묶음으로, 잠기지 않은 파생 필드만 다시 계산 대상', () => {
    const p = base();
    const r = applyChanges(
      p,
      [
        { key: 'listing.use', value: 'jeonse', source: 'user' },
        { key: 'regions.band', value: ['20', '30'], source: 'user' },
      ],
      'chip',
      { now: NOW, batchId: 'b1' },
    );
    expect(r.batch?.lines.map((l) => l.key)).toEqual(['listing.use', 'regions.band']);
    expect(r.profile.history.at(-1)?.id).toBe('b1');
    expect(r.recompute).toContain('price.limit');
    // price.limit이 잠기면 다시 계산 대상에서 빠진다
    const locked = { ...p, fields: { ...p.fields, 'price.limit': f(100000, 'user') } };
    const r2 = applyChanges(locked, [{ key: 'listing.use', value: 'wolse', source: 'user' }], 'chip', { now: NOW, batchId: 'b2' });
    expect(r2.recompute).not.toContain('price.limit');
  });

  it('잠긴 값에 온 다른 출처 값은 제안으로 남고 받아들인 값만 applied', () => {
    let p = base();
    p = applyChanges(p, [{ key: 'listing.use', value: 'live', source: 'user' }], 'chip', { now: NOW, batchId: 'b1' }).profile;
    const r = applyChanges(p, [{ key: 'listing.use', value: 'jeonse', source: 'llm' }], 'ai', { now: NOW, batchId: 'b2' });
    expect(r.applied).toEqual([]);
    expect(r.batch).toBeNull();
    expect(r.profile.suggestions).toHaveLength(1);
    expect(r.profile.suggestions[0]).toMatchObject({ key: 'listing.use', value: 'jeonse' });
  });

  it('되돌리기는 묶음 단위로 값·출처·잠금을 함께 돌린다', () => {
    const p = base();
    const before = p.fields['listing.use']!;
    const r = applyChanges(
      p,
      [
        { key: 'listing.use', value: 'jeonse', source: 'user' },
        { key: 'listing.assetTypes', value: ['officetel'], source: 'user' },
      ],
      'chip',
      { now: NOW, batchId: 'b1' },
    );
    const back = revertBatch(r.profile, 'b1', { now: NOW, batchId: 'u1' });
    expect(back.profile.fields['listing.use']).toMatchObject({ value: before.value, source: before.source, locked: before.locked });
    expect(back.profile.fields['listing.assetTypes']).toMatchObject({ source: 'default', locked: false });
    expect(back.batch?.revertOf).toBe('b1');
    expect(back.restored.map((x) => x.key).sort()).toEqual(['listing.assetTypes', 'listing.use']);
  });

  it('빈 프로필에도 필드가 없으면 새로 만든다', () => {
    const r = applyChanges(emptyProfile(), [{ key: 'conditions.moveIn', value: 'within_1y', source: 'user' }], 'chip', { now: NOW, batchId: 'b' });
    expect(r.profile.fields['conditions.moveIn']).toMatchObject({ value: 'within_1y', locked: true, confirmed: true });
  });
});
