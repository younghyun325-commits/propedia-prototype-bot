/** A08-1 db:migrate·db:verify 순수 함수(접속하지 않음) */
import { describe, expect, it } from 'vitest';
// @ts-expect-error — .mjs
import { maskSecrets, applyFileText } from '../../scripts/db-migrate.mjs';
// @ts-expect-error — .mjs
import { deniedOrEmpty, TABLES } from '../../scripts/db-verify.mjs';

describe('db 스크립트', () => {
  it('오류 글에서 접속 문자열·비밀번호를 가린다', () => {
    const url = 'postgresql://postgres.abc:pa55word!x@aws-0.pooler.supabase.com:5432/postgres';
    const out: string = maskSecrets(`connect failed ${url} (pa55word!x)`, [url, 'pa55word!x']);
    expect(out).not.toMatch(/pa55word|pooler\.supabase|postgres\.abc/);
    expect(out).toMatch(/postgres:\/\/\*\*\*/);
  });
  it('붙여 넣기 파일은 한 트랜잭션 + 적용 기록', () => {
    const t: string = applyFileText('0009_x', 'select 1;\r\n');
    expect(t).toMatch(/^-- 0009_x/);
    expect(t).toContain('begin;');
    expect(t).toContain("values ('0009_x') on conflict (version) do nothing;");
    expect(t.trimEnd().endsWith('commit;')).toBe(true);
    expect(t).not.toContain('\r');
  });
  it('거부·빈 응답 판정', () => {
    expect(deniedOrEmpty({ error: { code: '42501' } })).toBe(true);
    expect(deniedOrEmpty({ data: [] })).toBe(true);
    expect(deniedOrEmpty({ data: [{ id: 1 }] })).toBe(false);
  });
  it('확인하는 표 13개(A10-1 orders·refunds, A13-2a feedback, A13d-3 test_events·invites)', () => expect(TABLES).toHaveLength(13));
});
