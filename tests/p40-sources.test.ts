// @vitest-environment jsdom
/**
 * P40 C-2 출처 5가지와 덮어쓰기 표(0-C): user > said > llm > derived > default, 같은 출처는 새 값, user는 잠금.
 * setCondition(key, value, source): 덮을 수 없으면 아무것도 바꾸지 않고 false. 프로필을 바꾸는 곳은 lib/conditionProfileStore뿐(초기화 제외).
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { SOURCES, SOURCE_RANK, canOverwrite, isLockedSource, type Source } from '../src/domain/conditionSources';
import { SOURCE_BADGE_LABEL } from '../src/lib/dashCopy';
import { emptySections, useAnalysisStore } from '../src/store/analysis';
import { applyConditionChanges, ensureProfile, setCondition } from '../src/lib/conditionProfileStore';

/** 0-C 표 그대로(행 = 지금 출처, 열 = 새 출처) */
const TABLE: Record<Source, Source[]> = {
  user: ['user'],
  said: ['user', 'said'],
  llm: ['user', 'said', 'llm'],
  derived: ['user', 'said', 'llm', 'derived'],
  default: ['user', 'said', 'llm', 'derived', 'default'],
};

describe('P40 C-2 출처 5가지', () => {
  it('값·순서·화면 이름', () => {
    expect([...SOURCES]).toEqual(['user', 'said', 'llm', 'derived', 'default']);
    expect(SOURCE_BADGE_LABEL).toEqual({ user: '내가 고름', said: '내가 말함', llm: 'AI가 추론', derived: '답에서 정함', default: '기본값' });
    expect([...SOURCES].sort((a, b) => SOURCE_RANK[b] - SOURCE_RANK[a])).toEqual([...SOURCES]);
    expect(SOURCES.filter(isLockedSource)).toEqual(['user']);
  });
  it('덮어쓰기 표 25칸(같은 출처는 새 값으로 바꿈)', () => {
    for (const cur of SOURCES) for (const inc of SOURCES) expect(canOverwrite(cur, inc), `${cur} ← ${inc}`).toBe(TABLE[cur].includes(inc));
  });
});

describe('P40 C-2 setCondition', () => {
  beforeEach(() => {
    localStorage.clear();
    useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
  });
  const field = (k: string) => useAnalysisStore.getState().conditionProfile!.fields[k]!;

  it('빈 칸·기본값에는 어느 출처든 쓴다, 섹션도 같은 값', () => {
    expect(setCondition('listing.use', 'jeonse', 'llm', 'ai')).toBe(true);
    expect(field('listing.use')).toMatchObject({ value: 'jeonse', source: 'llm', locked: false });
    expect(useAnalysisStore.getState().listing.use).toBe('jeonse');
  });
  it('막히면 false이고 아무것도 바꾸지 않는다(값·출처·섹션·이력)', () => {
    setCondition('listing.use', 'jeonse', 'said', 'ai');
    const before = useAnalysisStore.getState();
    const hist = before.conditionProfile!.history.length;
    expect(setCondition('listing.use', 'wolse', 'llm', 'ai')).toBe(false);
    expect(setCondition('listing.use', 'wolse', 'derived')).toBe(false);
    expect(field('listing.use')).toMatchObject({ value: 'jeonse', source: 'said' });
    expect(useAnalysisStore.getState().listing.use).toBe('jeonse');
    expect(useAnalysisStore.getState().conditionProfile!.history.length).toBe(hist);
    // user는 늘 바꾸고 잠근다
    expect(setCondition('listing.use', 'wolse', 'user')).toBe(true);
    expect(field('listing.use')).toMatchObject({ value: 'wolse', source: 'user', locked: true });
    expect(setCondition('listing.use', 'live', 'said', 'ai')).toBe(false);
  });
  it('모든 출처 조합: 표대로 true/false', () => {
    for (const cur of SOURCES)
      for (const inc of SOURCES) {
        localStorage.clear();
        useAnalysisStore.setState({ ...emptySections(), conditionProfile: null });
        const auto = cur === 'derived' || cur === 'default';
        if (auto) {
          // 자동값 출처는 섹션에 저장값이 없다(값 null로 맞춘 상태)
          const p = ensureProfile();
          useAnalysisStore.setState({
            conditionProfile: { ...p, fields: { ...p.fields, 'conditions.moveIn': { value: null, source: cur, locked: false, confirmed: false, updatedAt: '' } } },
          });
        } else applyConditionChanges([{ key: 'conditions.moveIn', value: 'within_1y', source: cur }], 'chip');
        expect(field('conditions.moveIn').source).toBe(cur);
        expect(setCondition('conditions.moveIn', 'after_1y', inc), `${cur} ← ${inc}`).toBe(TABLE[cur].includes(inc));
        // 자동값 출처(derived·default)로 쓴 값은 섹션에 저장하지 않아 섹션 계산값으로 맞춰진다(P31 normalize) — 값은 사람·AI 출처일 때만 본다
        const incAuto = inc === 'derived' || inc === 'default';
        if (!TABLE[cur].includes(inc)) expect(field('conditions.moveIn').value).toBe(auto ? null : 'within_1y');
        else if (!incAuto) expect(field('conditions.moveIn')).toMatchObject({ value: 'after_1y', source: inc });
      }
  });
  it('형식이 틀리거나 없는 키면 false', () => {
    expect(setCondition('listing.use', 'rent', 'user')).toBe(false);
    expect(setCondition('nope.key', 1, 'user')).toBe(false);
  });
  it('applyConditionChanges(묶음)도 같은 표', () => {
    setCondition('conditions.moveIn', 'within_1y', 'said', 'ai');
    applyConditionChanges([{ key: 'conditions.moveIn', value: 'after_1y', source: 'llm' }], 'ai');
    expect(field('conditions.moveIn').value).toBe('within_1y');
  });
});

describe('P40 C-2 프로필을 직접 고치지 않는다', () => {
  it('conditionProfile을 쓰는 곳 = lib/conditionProfileStore(+ store 초기화·마이그레이션·프리셋 초기화)', () => {
    const allowed = new Set([
      path.join('src', 'lib', 'conditionProfileStore.ts'),
      path.join('src', 'store', 'analysis.ts'),
      path.join('src', 'dev', 'presets.ts'),
    ]);
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(e.name)) {
          const rel = path.relative(process.cwd(), p);
          const src = fs.readFileSync(p, 'utf8');
          if (/conditionProfile\s*:/.test(src.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')) && !allowed.has(rel)) hits.push(rel);
        }
      }
    };
    walk(path.join(process.cwd(), 'src'));
    expect(hits).toEqual([]);
  });
});
