/**
 * DS8 D521 MCP 골든 차이: 위치 점이 없던 단지 두 곳(골든의 "위치 없는 아파트·오피스텔")은 채운 필지 도형 중심(area_center)이 complex-points.json에 들어가
 * get_complex 출력이 바뀐다. 바뀐 곳이 **위치에서 나오는 칸뿐**인지 본다(전 출력 tests/mcp/golden/pre-ds8/ — DS8 ③ 커밋 11484a62의 골든 그대로 복사).
 * 나머지 골든 4곳은 facts-golden이 글자 단위로 그대로인지 본다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { McpData } from '../../src/mcp/data';
import { readLocalData } from '../../scripts/mcp/appCount';
import { GOLDEN_TODAY, goldenOf } from './facts-golden.test';
import { withoutDs12cPermit } from './golden-ds12c.test';

/** 점이 새로 생긴 골든 단지 */
export const DS8_MOVED_IDS = ['kapt:A10022652', 'OF-1168010100-03d9d191'] as const;
/** 위치에서 나오는 facts_for_ai 칸(점 출처·가까운 역·주변 계획·조감도·계획 모형·역 판정이 들어가는 좋은 점/아쉬운 점/판정 못함·목적별 규칙 순서) */
const ALLOWED = /^\.(plain|with_fields|with_purpose)\.facts_for_ai\.(point_basis|transit(\..+)?|plan_outlook|media\.nearby_renderings|plan_massing|good|short|undetermined|purpose_view\.(summary_template_id|ordered_rules))$/;

function diffPaths(a: unknown, b: unknown, p = '', out: string[] = []): string[] {
  if (JSON.stringify(a) === JSON.stringify(b)) return out;
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) diffPaths((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${p}.${k}`, out);
  } else out.push(p);
  return out;
}

let data: McpData;
beforeAll(async () => {
  data = (await readLocalData(process.cwd(), GOLDEN_TODAY)) as McpData;
});

describe('DS8 D521 MCP 골든 차이: 채운 점 두 곳은 위치 칸만 바뀜', () => {
  for (const id of DS8_MOVED_IDS) {
    it(id, () => {
      const before = JSON.parse(fs.readFileSync(path.join(__dirname, 'golden', 'pre-ds8', `${id.replace(/:/g, '-')}.json`), 'utf8')) as unknown;
      // DS12-C D597 토지거래허가 근거 공고 줄은 golden-ds12c.test.ts가 봄 — 여기서는 빼고 비교
      const now = JSON.parse(withoutDs12cPermit(goldenOf(id, data))) as { plain: { facts_for_ai: { point_basis: string } } };
      const paths = diffPaths(before, now);
      expect(paths.length).toBeGreaterThan(0);
      expect(paths.filter((x) => !ALLOWED.test(x))).toEqual([]);
      expect(now.plain.facts_for_ai.point_basis).toBe('area_center');
    });
  }
});
