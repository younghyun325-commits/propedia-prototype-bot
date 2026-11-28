/**
 * P55 D185 칩 판정 = P54 규칙 해당 여부 그대로(실제 자료 전체 단지 순회):
 *  - 토지거래허가구역 밖: 맞음 ⇔ P54 reg_land_permit 해당 아님, 안 맞음·판단 못 함 ⇒ P54 해당(판단 못 함은 P54가 줄을 보이던 PNU 없는 아파트)
 *  - 정비사업 진행 단지: 맞음 ⇔ P54 reg_redevelopment(planOutlook 구역 안), 대표점 없으면 판단 못 함
 *  - 오피스텔: 맞음 ⇔ 집 종류 오피스텔
 * 신호등 반영은 P47 칩과 같은 규칙: '꼭' 안 맞음 → 빨강 줄, '있으면 좋음' 안 맞음 → 노랑 줄, 판단 못 함 + '꼭' → 노랑 줄.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { readLocalData } from '../scripts/mcp/appCount';
import { fitDataOf, profileFromEntries, sectionsFromEntries, type LinkCountData } from '../src/domain/linkCount';
import { classifyAll, type FitResult } from '../src/engine/fit';
import { prosConsOf } from '../src/domain/prosConsRules';
import { applicableRules, areaRegsOf, redevelopmentOf } from '../src/domain/purposeView';
import { planOutlook } from '../src/domain/planOutlook';
import { judgeTypeLens } from '../src/engine/typeLens';
import { complexCounts } from './helpers/dataCounts';

let data: LinkCountData;
beforeAll(async () => {
  data = await readLocalData(process.cwd(), '2026-11-26');
}, 60_000);

const run = (level: 'must' | 'nice') => {
  const v = { value: { selected: true, level }, source: 'said' as const };
  const entries = {
    'listing.use': { value: 'live', source: 'said' as const },
    'listing.assetTypes': { value: ['apartment', 'officetel'], source: 'said' as const },
    'pref.outside_land_permit': v,
    'pref.in_redevelopment': v,
    'pref.officetel_only': v,
  } as never;
  const s = sectionsFromEntries(entries);
  return classifyAll(profileFromEntries(entries, s, '2026-11-26T00:00:00.000Z'), fitDataOf(s, data)).value;
};
const verdict = (r: FitResult, id: string) => r.items.find((i) => i.key === `pref.${id}`)!;

describe('P55 칩 판정 = P54 해당 여부', () => {
  it('전체 931곳 순회', () => {
    const all = run('must');
    const ids = Object.keys(all.byId);
    expect(ids).toHaveLength(complexCounts().total); // P63-1 §8-6 자료에서
    let landUnknown = 0;
    for (const id of ids) {
      const r = all.byId[id]!;
      const meta = all.meta[id]!;
      // P54 해당 여부(카드 "나에게 중요한 것"과 같은 함수)
      const pt = data.points!.points[id];
      const redev = pt ? redevelopmentOf(planOutlook([pt.lng, pt.lat], data.future)) : null;
      const app = applicableRules(prosConsOf(r, { assetType: meta.assetType }), { areaRegs: areaRegsOf(data.files.regulations), redevelopment: redev });
      const land = verdict(r, 'outside_land_permit').verdict;
      if (land === 'pass') expect(app.has('reg_land_permit'), id).toBe(false);
      else expect(app.has('reg_land_permit'), id).toBe(true);
      if (land === 'unknown') landUnknown++;
      const rd = verdict(r, 'in_redevelopment').verdict;
      expect(rd, id).toBe(!pt ? 'unknown' : app.has('reg_redevelopment') ? 'pass' : 'fail');
      expect(verdict(r, 'officetel_only').verdict, id).toBe(meta.assetType === 'officetel' ? 'pass' : 'fail');
    }
    expect(landUnknown).toBe(1);
  });
  it("신호등 규칙 = P47 칩: '꼭' 안 맞음 빨강·판단 못 함 노랑, '있으면 좋음' 안 맞음 노랑", () => {
    const must = run('must');
    const nice = run('nice');
    for (const id of Object.keys(must.byId)) {
      for (const lens of ['outside_land_permit', 'in_redevelopment', 'officetel_only']) {
        const m = verdict(must.byId[id]!, lens);
        const n = verdict(nice.byId[id]!, lens);
        expect(m.severity).toBe(m.verdict === 'fail' ? 'red' : m.verdict === 'unknown' ? 'yellow' : 'none');
        expect(n.severity).toBe(n.verdict === 'fail' ? 'yellow' : 'none');
      }
    }
  });
  it('자료가 없으면 판단 못 함(지어내지 않음)', () => {
    expect(judgeTypeLens('in_redevelopment', 'x', { assetType: 'apartment', landPermit: null }, null)).toBe('unknown');
    expect(judgeTypeLens('outside_land_permit', 'x', { assetType: 'apartment', landPermit: null }, null)).toBe('unknown');
    expect(judgeTypeLens('outside_land_permit', 'x', { assetType: 'apartment', landPermit: 'unknown' }, null)).toBe('unknown');
  });
});
