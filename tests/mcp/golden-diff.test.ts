/**
 * A03b H-4 MCP 골든 차이: 관리비 안내 줄(D290 — "fees")을 더하기 **전** 출력(tests/mcp/golden/pre-a03b/, A03b-2 커밋 386a20f에서 `WRITE_PRE_A03B=1`로 저장)과
 * 지금 출력을 줄 단위로 비교해, 다른 줄이 `"fees": …` 한 줄뿐인지 본다(그 밖 한 줄이라도 다르면 실패). 도구 설명에 관리비 한 줄이 있는지도 본다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { McpData } from '../../src/mcp/data';
import { readLocalData } from '../../scripts/mcp/appCount';
import { TOOL_TEXT } from '../../src/mcp/tools';
import { GOLDEN_IDS, GOLDEN_TODAY, goldenOf } from './facts-golden.test';
import { DS8_MOVED_IDS } from './golden-ds8.test';
import { withoutDs12cPermit } from './golden-ds12c.test';

const PRE = path.join(__dirname, 'golden', 'pre-a03b');
const fileOf = (id: string) => path.join(PRE, `${id.replace(/:/g, '-')}.json`);
/** 관리비 줄(이번에 일부러 더한 줄) */
export const FEE_LINE = /^\s*"fees": "[^"]*",?$/;

/** 지금 출력에서 더해진 줄만 빼면 전 출력과 같은지 — 다른 줄 목록 */
export function unexpectedDiff(before: string, now: string): string[] {
  const a = before.split('\n');
  const b = now.split('\n').filter((l) => !FEE_LINE.test(l));
  const out: string[] = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) out.push(`${i + 1}: 전 ${JSON.stringify(a[i])} / 후 ${JSON.stringify(b[i])}`);
  return out.slice(0, 5);
}

let data: McpData;
beforeAll(async () => {
  data = (await readLocalData(process.cwd(), GOLDEN_TODAY)) as McpData;
});

describe('A03b MCP 골든 차이: 관리비 줄만 더해짐', () => {
  // DS8 D521: 점이 새로 생긴 두 곳은 위치 칸도 바뀌어 golden-ds8.test.ts가 본다(관리비 줄 규칙은 아래 4곳이 그대로 고정)
  for (const id of GOLDEN_IDS.filter((x) => !(DS8_MOVED_IDS as readonly string[]).includes(x))) {
    it(id, () => {
      // DS12-C D597 토지거래허가 근거 공고 줄은 golden-ds12c.test.ts가 봄 — 여기서는 빼고 비교
      const now = withoutDs12cPermit(goldenOf(id, data));
      if (process.env.WRITE_PRE_A03B === '1') {
        fs.mkdirSync(PRE, { recursive: true });
        fs.writeFileSync(fileOf(id), now);
      }
      const before = fs.readFileSync(fileOf(id), 'utf8');
      expect(unexpectedDiff(before, now)).toEqual([]);
      // 관리비 값(원 숫자)은 넣지 않는다(D210과 같은 돈 값 금지 원칙 — D290)
      for (const l of now.split('\n').filter((x) => FEE_LINE.test(x))) expect(l).not.toMatch(/\d{3,}/);
    });
  }
  it('도구 설명(get_complex)에 관리비 한 줄', () => {
    expect(TOOL_TEXT.get_complex.description).toContain('관리비');
  });
});
