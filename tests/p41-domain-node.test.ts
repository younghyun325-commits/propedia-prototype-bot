/**
 * P41 B-3 브라우저 밖(node, window 없음)에서 도는 공유 코드: conditionLink·fit·countMatchingComplexes·toFormSchema·countData·linkCount.
 * 서버 함수 묶음(build:mcp)에 브라우저 전용 코드(store/analysis·zustand·react·화면)가 들어가지 않는다.
 */
import { describe, expect, it } from 'vitest';
import { readConditionLink, conditionLinkUrl, profileToLinkEntries } from '../src/domain/conditionLink';
import { toFormSchema } from '../src/domain/conditionForm';
import { classifyAll, countByStatus } from '../src/engine/fit';
import { countMatchingComplexes } from '../src/engine/matchCount';
import { countForEntries, fitDataOf, profileFromEntries, sectionsFromEntries } from '../src/domain/linkCount';
import { profileFromSections } from '../src/engine/conditions/profile';
import { PRESETS } from '../src/dev/presets';
import { readLocalData } from '../scripts/mcp/appCount';
import { BROWSER_ONLY, bundleMcp } from '../scripts/mcp/bundle';

const ROOT = process.cwd();

describe('P41 B-3 node에서 돈다', () => {
  it('window·document가 없다(node 환경)', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
  });
  it('toFormSchema·conditionLink 읽기·쓰기', () => {
    expect(toFormSchema().fields.length).toBeGreaterThan(0);
    const p = profileFromSections(PRESETS[2]!.build().sections, { now: '2026-11-20T00:00:00.000Z', batchId: 'n' });
    const r = readConditionLink(conditionLinkUrl('https://x.example', profileToLinkEntries(p)));
    expect(r.ok).toBe(true);
  });
  it('fit·countMatchingComplexes·countData·linkCount(실제 public/data)', async () => {
    const data = await readLocalData(ROOT, '2026-11-20');
    const entries = { 'listing.use': { value: 'live', s: 'said' as const } };
    const s = sectionsFromEntries(entries);
    const profile = profileFromEntries(entries, s, '2026-11-20T00:00:00.000Z');
    const fit = fitDataOf(s, data);
    const all = classifyAll(profile, fit).value;
    expect(Object.keys(all.byId).length).toBeGreaterThan(700);
    const mc = countMatchingComplexes(profile, fit).value;
    expect(mc.byStatus).toEqual(countByStatus(all, null));
    expect(countForEntries(entries, data).counts).toEqual(mc.byStatus);
  });
});

describe('P41 B-3 서버 함수 묶음', () => {
  it('브라우저 전용 코드가 묶이지 않는다', async () => {
    const { inputs } = await bundleMcp(ROOT);
    for (const p of inputs) for (const re of BROWSER_ONLY) expect(re.test(p), p).toBe(false);
    expect(inputs.some((p) => p.includes('src/domain/conditionLink.ts'))).toBe(true);
    expect(inputs.some((p) => p.includes('src/engine/fit.ts'))).toBe(true);
    expect(inputs.some((p) => p.includes('src/store/sections.ts'))).toBe(true);
  }, 60_000);
});
