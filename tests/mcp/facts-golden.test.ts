/**
 * A03 E-4 MCP 골든 테스트(가장 중요): 사실 묶음을 한 곳(src/engine/facts)으로 옮긴 뒤에도 get_complex 출력이 **글자 하나까지** 같아야 한다.
 * 골든 파일(tests/mcp/golden/*.json)은 옮기기 **전** 코드(커밋 36f017c)에서 `WRITE_GOLDEN=1`로 한 번 저장했다. 다르면 사실 묶음 쪽을 고친다.
 * A03b-3: 관리비 안내 한 줄(`"fees"`, D290)을 더하고 golden-diff.test.ts로 그 줄만 다른 것을 확인한 뒤 갱신했다(전 출력은 golden/pre-a03b/).
 * 단지 6개: 은마 + 아파트 3(재건축 새 단지·실거래 단지·위치 없던 단지) + 오피스텔 2(추정 있음·위치 없던 단지).
 * DS8 D521: "위치 없던" 두 곳은 채운 필지 도형 중심이 생겨 `WRITE_GOLDEN=1`로 다시 저장했다(위치 칸만 바뀐 것은 golden-ds8.test.ts, 전 출력 golden/pre-ds8/).
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { getComplex, type FieldsInput } from '../../src/mcp/tools';
import type { McpData } from '../../src/mcp/data';
import { readLocalData } from '../../scripts/mcp/appCount';

export const GOLDEN_IDS = [
  'kapt:A13583507', // 은마
  'kapt:A10019854', // 래미안 레벤투스(같은 자리 옛 단지 기록)
  'aptseq:11680-384', // 한양7(실거래 단지·사업 구역 안)
  'kapt:A10022652', // 위치 없는 아파트
  'OF-1168010100-c672ba7f', // 오피스텔(추정 있음)
  'OF-1168010100-03d9d191', // 위치 없는 오피스텔
] as const;
export const GOLDEN_TODAY = '2026-11-30';
const FIELDS = {
  'listing.use': { value: 'live', basis: 'said' },
  'pref.station_near': { value: { selected: true, level: 'must' }, basis: 'said' },
  'pref.new_5y': { value: { selected: true, level: 'nice' }, basis: 'inferred', why: '새 집을 좋아한다고 했어요' },
} as unknown as FieldsInput;

const DIR = path.join(__dirname, 'golden');
const fileOf = (id: string) => path.join(DIR, `${id.replace(/:/g, '-')}.json`);

/** DS10 S4(D531) 사이트 원천 칸(site_view·site_facts)은 골든 밖 — 그 값은 tests/ds10/mcp-site-parity가 사이트 함수와 대조한다. 나머지 출력은 그대로 고정 */
const withoutSite = (o: ReturnType<typeof getComplex>) => {
  if ('found' in o) return o;
  const { site_view: _v, site_facts: _f, site_facts_as_of: _a, ...rest } = o;
  void _v;
  void _f;
  void _a;
  return rest;
};
export function goldenOf(id: string, data: McpData): string {
  const out = {
    plain: withoutSite(getComplex(id, data)),
    with_fields: withoutSite(getComplex(id, data, FIELDS)),
    with_purpose: withoutSite(getComplex(id, data, FIELDS, 'remote_investor', { owns_home: 'yes' } as never)),
  };
  return `${JSON.stringify(out, null, 1)}\n`;
}

let data: McpData;
beforeAll(async () => {
  data = (await readLocalData(process.cwd(), GOLDEN_TODAY)) as McpData;
});

describe('A03 MCP 골든: get_complex 출력이 사실 묶음 공용화 전과 글자 단위로 같다', () => {
  for (const id of GOLDEN_IDS) {
    it(id, () => {
      const now = goldenOf(id, data);
      if (process.env.WRITE_GOLDEN === '1') {
        fs.mkdirSync(DIR, { recursive: true });
        fs.writeFileSync(fileOf(id), now);
      }
      expect(now).toBe(fs.readFileSync(fileOf(id), 'utf8'));
    });
  }
});
