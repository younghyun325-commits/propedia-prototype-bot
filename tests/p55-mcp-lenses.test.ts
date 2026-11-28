/**
 * P55 2-3 MCP: count_matching·build_condition_link가 유형 칩 3개(pref.*)를 받음, 도구 설명에 칩 뜻 한 줄씩·"오피스텔이 업무용인지 주거용인지는 이 데이터로 알 수 없습니다.",
 * 오피스텔 칩 하나('꼭', 예산 없음)면 빨강 아닌 단지 = 오피스텔 수(218) — mcp:check-remote 새 단계와 같은 셈.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { readLocalData } from '../scripts/mcp/appCount';
import type { LinkCountData } from '../src/domain/linkCount';
import { OFFICETEL_USE_UNKNOWN, TOOL_TEXT, buildConditionLink, countMatching, mcpForbiddenIn } from '../src/mcp/tools';
import { readConditionLink } from '../src/domain/conditionLink';
import { OFFICETEL_ONLY_FIELDS, OFFICETEL_TYPE_FIELDS, notRedOf } from '../scripts/mcp/checkRemote';
import { complexCounts } from './helpers/dataCounts';

let data: LinkCountData;
beforeAll(async () => {
  data = await readLocalData(process.cwd(), '2026-11-26');
}, 60_000);

describe('P55 MCP 유형 칩', () => {
  it('도구 설명: 칩 셋의 뜻, 업무용·주거용 문장(지시 그대로)', () => {
    expect(OFFICETEL_USE_UNKNOWN).toBe('오피스텔이 업무용인지 주거용인지는 이 데이터로 알 수 없습니다.');
    for (const t of ['count_matching', 'build_condition_link'] as const) {
      const d = TOOL_TEXT[t].description;
      for (const k of ['pref.outside_land_permit', 'pref.in_redevelopment', 'pref.officetel_only']) expect(d).toContain(k);
      expect(d).toContain(OFFICETEL_USE_UNKNOWN);
      expect(mcpForbiddenIn(d)).toEqual([]);
    }
  });
  it('build_condition_link: 칩을 받아 링크에 싣고 다시 읽힘', () => {
    const r = buildConditionLink({ 'pref.officetel_only': { value: { selected: true, level: 'must' }, basis: 'said' } }, 'https://site.test');
    expect(r.dropped).toEqual([]);
    const back = readConditionLink(r.link);
    expect(back.ok && back.link.entries['pref.officetel_only']?.value).toEqual({ selected: true, level: 'must' });
  });
  it('count_matching(오피스텔 칩 하나, 예산 없음): 판정 931곳, 빨강 아님 = 오피스텔만 고른 결과(판정 218곳 = 오피스텔 수)의 빨강 아님', () => {
    const r = countMatching(OFFICETEL_ONLY_FIELDS, null, data);
    const t = countMatching(OFFICETEL_TYPE_FIELDS, null, data);
    // P63-1 §8-6: 단지 수는 자료에서
    const K = complexCounts();
    expect(r.total).toBe(K.total);
    expect(t.total).toBe(K.officetel);
    expect(notRedOf(r.counts)).toBe(notRedOf(t.counts));
    // 아파트는 모두 칩 때문에 빨강, 오피스텔 중 일부는 다른 까닭(고른 면적 거래 없음 등)으로 빨강 — 양쪽이 같다
    expect(r.counts.red).toBe(K.apartment + t.counts.red);
  });
  it('count_matching(정비사업 칩, 예산 없음): 구역 안 2곳만 빨강 아님(대표점 없는 단지는 판단 못 함 → 노랑·회색)', () => {
    const c = countMatching({ 'pref.in_redevelopment': { value: { selected: true, level: 'must' }, basis: 'said' } }, null, data).counts;
    expect(c.red).toBeGreaterThan(600);
    expect(c.green + c.blue + c.yellow + c.gray).toBeLessThan(120);
  });
});
