/**
 * P54 4-1 정보 빠짐 없음: 옛 "알아 둘 규칙"(prosConsOf rules)에 나오던 줄이 "나에게 중요한 것"(목적 3종 + unset 모두)에 같은 글로 있다.
 * 표본 단지 5곳 + 실제 자료 전체 단지 순회(활용 방식 실거주·전세 놓기 두 경우). 순회한 단지 수를 센다.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { readLocalData } from '../scripts/mcp/appCount';
import { fitDataOf, profileFromEntries, sectionsFromEntries, type LinkCountData } from '../src/domain/linkCount';
import { classifyAll, type FitResult } from '../src/engine/fit';
import { prosConsOf } from '../src/domain/prosConsRules';
import { areaRegsOf, purposeViewOf } from '../src/domain/purposeView';
import { PURPOSES } from '../src/domain/purpose';

let data: LinkCountData;
beforeAll(async () => {
  data = await readLocalData(process.cwd(), '2026-11-26');
}, 60_000);

// 은마 · 도곡렉슬 · 한양7 · 래미안 레벤투스 · 강남자곡힐스테이트아파트
const SAMPLES = ['kapt:A13583507', 'kapt:A13527203', 'aptseq:11680-384', 'kapt:A10019854', 'kapt:A10027985'];

function sweep(use: 'live' | 'jeonse') {
  // 아파트·오피스텔 둘 다(신호등 판정 대상 전체)
  const entries = { 'listing.use': { value: use, source: 'said' as const }, 'listing.assetTypes': { value: ['apartment', 'officetel'], source: 'said' as const } } as never;
  const s = sectionsFromEntries(entries);
  const all = classifyAll(profileFromEntries(entries, s, '2026-11-26T00:00:00.000Z'), fitDataOf(s, data)).value;
  const misses: string[] = [];
  let withRules = 0;
  const ids = Object.keys(all.byId);
  for (const id of ids) {
    const r = all.byId[id] as FitResult;
    const pc = prosConsOf(r, { assetType: all.meta[id]?.assetType ?? 'apartment' });
    if (pc.rules.length) withRules++;
    for (const p of PURPOSES) {
      const v = purposeViewOf({
        purpose: p,
        result: r,
        prosCons: pc,
        facts: { areaRegs: areaRegsOf(data.files.regulations), redevelopment: null },
        file: data.persona,
        use,
        prefLabel: (x) => x,
      });
      const texts = v.items.flatMap((i) => (i.line ? [i.line.text] : []));
      for (const l of pc.rules) if (!texts.includes(l.text)) misses.push(`${id}·${p}: ${l.text}`);
    }
  }
  return { ids, misses, withRules };
}

describe('P54 옛 알아 둘 규칙 정보가 빠지지 않음', () => {
  it('표본 5곳(실제 자료에 있는 단지)', () => {
    const { ids, misses } = sweep('live');
    for (const id of SAMPLES) expect(ids, id).toContain(id);
    expect(misses.filter((m) => SAMPLES.some((s) => m.startsWith(s)))).toEqual([]);
  });
  it('전체 단지 × 목적 4종 × 실거주·전세 놓기', () => {
    for (const use of ['live', 'jeonse'] as const) {
      const r = sweep(use);
      expect(r.misses).toEqual([]);
      expect(r.ids.length).toBeGreaterThan(900);
      expect(r.withRules).toBeGreaterThan(0);
      if (process.env.P54_PRINT) console.log(`[P54 no-info-loss] ${use}: 단지 ${r.ids.length}곳 · 알아 둘 규칙 줄이 있던 단지 ${r.withRules}곳 · 빠진 줄 ${r.misses.length}`);
    }
  });
});
