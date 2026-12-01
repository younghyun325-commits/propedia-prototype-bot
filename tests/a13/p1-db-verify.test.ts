/** P0-3·D369 db:verify 상태 규칙(접속하지 않음) */
import { describe, expect, it } from 'vitest';
// @ts-expect-error — .mjs
import { RLS_CHECK_SQL, summarize, tableCheckState } from '../../scripts/db-verify.mjs';

describe('db:verify 상태', () => {
  it('마지막 마이그레이션 표만 없으면 대기, 다른 표가 없으면 실패', () => {
    expect(tableCheckState([]).state).toBe('ok');
    expect(tableCheckState(['feedback']).state).toBe('pending');
    expect(tableCheckState(['feedback', 'orders']).state).toBe('fail');
  });
  it('수동 확인·대기는 실패 개수에 넣지 않음(종료 코드 0)', () => {
    const s = summarize([
      { id: '1', ok: true, state: 'ok' },
      { id: '5', ok: true, state: 'manual' },
      { id: '6', ok: true, state: 'pending' },
    ]);
    expect(s.code).toBe(0);
    expect(s.line).toContain('수동 확인 필요 1개');
    expect(summarize([{ id: 'x', ok: false, state: 'fail' }]).code).toBe(1);
  });
  it('RLS 확인 쿼리에 값이 없다', () => expect(RLS_CHECK_SQL).toMatch(/^select relname, relrowsecurity from pg_class/));
});
