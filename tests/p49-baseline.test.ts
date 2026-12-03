/**
 * P49 기준값: 판정(fit.ts)·5색·대출 추정·충족률·가격 묶음 규칙·규칙 숫자·역 기준 칩·평형대 경계는 바꾸지 않았다 —
 * 시나리오 4개 신호등 수 = P48 기준값(FIT_BASELINE), MCP count_matching 강남구 전체(조건 0개) = MCP_GU_BASELINE,
 * MCP 묶음은 D139(get_complex facts_for_ai)로 새 bundleVersion.
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { PRESETS } from '../src/dev/presets';
import { profileFromSections } from '../src/engine/conditions/profile';
import { applyDerive } from '../src/domain/deriveConditions';
import { classifyAll, countByStatus } from '../src/engine/fit';
import { countDataOf } from './helpers/p31Data';
import { FIT_BASELINE, MCP_GU_BASELINE } from './helpers/fitBaseline';
import { MCP_BUNDLE_VERSION, MCP_BUNDLE_VERSION_P48 } from './helpers/mcpBundleVersion';
import { bundleVersionOf, readBundleStamp } from '../scripts/mcp/bundle';
import { countMatching } from '../src/mcp/tools';
import { readLocalData } from '../scripts/mcp/appCount';
import type { LinkCountData } from '../src/domain/linkCount';
import { STATION_CHIPS } from '../src/config/station';
import { AREA_BANDS, OFFICETEL_BANDS } from '../src/engine/areaBand';

const NOW = '2026-11-25T00:00:00.000Z';

describe('P49 신호등 기준값 그대로', () => {
  for (const preset of PRESETS)
    it(`${preset.id} = P48 기준값`, () => {
      const s = preset.build().sections;
      const counts = countByStatus(classifyAll(applyDerive(profileFromSections(s, { now: NOW, batchId: 'p49' }), { now: NOW }).profile, countDataOf(s)).value, null);
      expect(counts).toEqual(FIT_BASELINE[preset.id]);
    });
  it('역 기준 칩·평형대 경계 그대로', () => {
    expect(STATION_CHIPS).toEqual([300, 500, 700, 1000]);
    expect(AREA_BANDS).toEqual(['10', '20', '30', '40+']);
    expect(OFFICETEL_BANDS).toEqual(['O1', 'O2', 'O3', 'O4']);
  });
});

describe('P49 MCP', () => {
  let data: LinkCountData;
  beforeAll(async () => {
    data = await readLocalData(process.cwd(), '2026-11-25');
  }, 60_000);
  it('count_matching 강남구 전체(조건 0개) = MCP_GU_BASELINE', () => {
    expect(countMatching({}, null, data).counts).toEqual(MCP_GU_BASELINE);
  });
  it('새 bundleVersion(P48과 다름) = 저장소 묶음 머리 해시', () => {
    const stamp = readBundleStamp(fs.readFileSync(path.join(process.cwd(), 'api', '_lib', 'mcpBundle.js'), 'utf8'));
    expect(stamp).not.toBeNull();
    expect(bundleVersionOf(stamp!.hash, stamp!.dataHash)).toBe(MCP_BUNDLE_VERSION);
    expect(MCP_BUNDLE_VERSION).not.toBe(MCP_BUNDLE_VERSION_P48);
  });
});
