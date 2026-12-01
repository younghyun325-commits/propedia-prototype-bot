/** A08 P0-4 env:check 순수 판정. 가짜 값만 쓴다. */
import { describe, expect, it } from 'vitest';
// @ts-expect-error — .mjs 스크립트(타입 없음)
import { checkEnv } from '../../scripts/env-check.mjs';

const ok = {
  VITE_SUPABASE_URL: 'https://abcd.supabase.co',
  SUPABASE_URL: 'https://abcd.supabase.co',
  VITE_SUPABASE_ANON_KEY: 'sb_publishable_x',
  SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_y',
};
const failed = (env: Record<string, string>) =>
  (checkEnv(env).checks as { id: string; ok: boolean; optional?: boolean }[]).filter((c) => !c.ok && !c.optional).map((c) => c.id);

describe('env:check', () => {
  it('정상', () => expect(failed(ok)).toEqual([]));
  it('주소 뒤에 /rest/v1이 붙으면 형식 실패', () => {
    expect(failed({ ...ok, VITE_SUPABASE_URL: 'https://abcd.supabase.co/rest/v1/', SUPABASE_URL: 'https://abcd.supabase.co/rest/v1/' })).toEqual([
      'vite_url_format',
      'server_url_format',
    ]);
  });
  it('두 주소가 다르면 실패', () => expect(failed({ ...ok, SUPABASE_URL: 'https://zzzz.supabase.co' })).toEqual(['urls_equal']));
  it('VITE_ 이름의 비밀 키 사본은 실패', () => {
    expect(failed({ ...ok, VITE_SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_y' })).toEqual(['no_vite_service_copy']);
    expect(failed({ ...ok, VITE_OTHER: 'sb_secret_y' })).toEqual(['no_vite_service_copy']);
  });
  it('키 앞글자가 다르면 실패', () => {
    expect(failed({ ...ok, VITE_SUPABASE_ANON_KEY: 'abc', SUPABASE_SERVICE_ROLE_KEY: 'def' })).toEqual(['anon_key_format', 'service_key_format']);
  });
  it('결과에 값이 없다', () => {
    expect(JSON.stringify(checkEnv(ok))).not.toMatch(/sb_secret_y|sb_publishable_x|abcd/);
  });
});
