/** A13-2b seed:demo 계획(접속하지 않음): 제출 1 + 완료 1(L1·L2·L3 + 무응답 환불), 모두 테스트, 대본 해시는 서버 재계산과 같음. A13-2c 안내서 존재. */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { demoSeedPlan } from '../../src/features/review/fixtures';
import { CheckPayloadSchema } from '../../src/engine/check/payloadSchema';
import { cxScriptHash } from '../../src/shared/scriptHashInput';
import { plannedRowCount } from '../../scripts/seed-demo';

describe('seed:demo 계획', () => {
  it('제출 1건 + 완료 1건(L1·L2·L3 + 환불 1항목)', async () => {
    const p = await demoSeedPlan(new Date('2026-12-02T05:00:00Z'));
    expect(p.requests.map((r) => r.status)).toEqual(['submitted', 'done']);
    const done = p.requests[1]!;
    expect(done.items.map((i) => i.level)).toEqual(['L1', 'L2', 'L3', 'L0']);
    expect((done.items[3]!.result as { refunded?: boolean }).refunded).toBe(true);
    expect(done.order).toMatchObject({ status: 'partial_refund', refundItemIndex: 3, refundKrw: 4900 });
    for (const r of p.requests) {
      expect(CheckPayloadSchema.safeParse(r.payload).success).toBe(true);
      expect(new Set(r.payload.cx_ids).size).toBe(r.payload.cx_ids.length);
      for (const id of r.payload.cx_ids) expect(r.payload.script_hash[id]).toBe(await cxScriptHash(r.payload, id));
    }
    expect(plannedRowCount(p)).toBe(2 + 1 + 2 + 4 + 2);
  });
  it('스크립트는 이메일·id를 출력하지 않고 개수만, 표가 없으면 0 종료 안내', () => {
    const src = fs.readFileSync('scripts/seed-demo.ts', 'utf8');
    expect(src).toContain('표 없음: USER_TODO 2번 먼저');
    expect(src).not.toMatch(/console\.(log|error)\(`[^`]*\$\{(email|userId|url|key)\}/);
    expect(src).not.toMatch(/console\.(log|error)\((email|userId|url|key)\b/);
    expect(src).toContain("eq('is_test', true)");
  });
  it('팀원 안내서: 카카오 기본, 과제 5개, --user 등록', () => {
    const g = fs.readFileSync('docs/pivot/TEAM_TEST_GUIDE.md', 'utf8');
    expect(g).toContain('카카오 로그인을 기본');
    expect(g).toContain('tester:add -- --user');
    expect(g.match(/^\| [1-5] \|/gm)).toHaveLength(5);
  });
});
