/**
 * DS12-C C0-2(D597) MCP 골든 차이: 토지거래허가구역 근거에 국토교통부공고 제2025-1219호(강남구 게시 1075072) 줄을 더했다
 * (persona-rules.yaml reg_land_permit 출처 — 사이트 상세와 같은 링크). 전 출력은 tests/mcp/golden/pre-ds12c/(DS12-B 커밋 a0def90a의 골든 그대로 복사).
 * 지금 출력에서 그 줄만 빼면 전 출력과 글자 단위로 같아야 한다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { McpData } from '../../src/mcp/data';
import { readLocalData } from '../../scripts/mcp/appCount';
import { REGULATION_DOCS } from '../../src/domain/officialDocs';
import { GOLDEN_IDS, GOLDEN_TODAY, goldenOf } from './facts-golden.test';

/** 이번에 일부러 더한 줄(토지거래허가 근거 공고 주소) */
export const DS12C_PERMIT_LINE = /^\s*"https:\/\/www\.gangnam\.go\.kr\/board\/B_000046\/1075072\/view\.do\?mid=ID05_0410",$/;
export const withoutDs12cPermit = (s: string) =>
  s
    .split('\n')
    .filter((l) => !DS12C_PERMIT_LINE.test(l))
    .join('\n');

let data: McpData;
beforeAll(async () => {
  data = (await readLocalData(process.cwd(), GOLDEN_TODAY)) as McpData;
});

describe('DS12-C D597 MCP 골든 차이: 토지거래허가 근거 공고 줄만 더해짐', () => {
  it('근거 공고 주소 = 사이트 상세(REGULATION_DOCS)와 같음', () => {
    expect(DS12C_PERMIT_LINE.test(`   "${REGULATION_DOCS['land-permit-seoul-apt'].url}",`)).toBe(true);
  });
  for (const id of GOLDEN_IDS) {
    it(id, () => {
      const before = fs.readFileSync(path.join(__dirname, 'golden', 'pre-ds12c', `${id.replace(/:/g, '-')}.json`), 'utf8');
      const now = goldenOf(id, data);
      expect(withoutDs12cPermit(now)).toBe(before);
    });
  }
  it('은마 get_complex의 토지거래허가 규칙 근거에 1075072가 있음', () => {
    const now = goldenOf('kapt:A13583507', data);
    expect(now).toContain(REGULATION_DOCS['land-permit-seoul-apt'].url);
  });
});
