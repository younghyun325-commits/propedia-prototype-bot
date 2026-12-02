/** DS7 P0(D429) `/api/health`의 build 칸: VERCEL_GIT_COMMIT_SHA 앞 7자리만, 없거나 모양이 틀리면 'local'. 다른 환경 변수 값·이름은 응답에 없음. */
import { describe, expect, it } from 'vitest';
import { buildOf, handleHealth } from '../../src/server/health';

describe('DS7 P0 /api/health build', () => {
  it('커밋 환경 변수가 있으면 앞 7자리(소문자)', () => {
    expect(buildOf({ VERCEL_GIT_COMMIT_SHA: '04DE8C77ABCDEF0123456789abcdef0123456789' })).toBe('04de8c7');
    expect(buildOf({ VERCEL_GIT_COMMIT_SHA: 'abcdef1' })).toBe('abcdef1');
  });
  it('없거나 16진수가 아니면 local', () => {
    expect(buildOf({})).toBe('local');
    expect(buildOf({ VERCEL_GIT_COMMIT_SHA: '' })).toBe('local');
    expect(buildOf({ VERCEL_GIT_COMMIT_SHA: 'main' })).toBe('local');
    expect(buildOf({ VERCEL_GIT_COMMIT_SHA: 'abc' })).toBe('local');
    expect(buildOf({ VERCEL_GIT_COMMIT_SHA: 'zzzzzzzzz' })).toBe('local');
  });
  it('응답에 build 칸 하나만 더해지고 다른 환경 변수 이름·값은 없음', async () => {
    const env = { VERCEL_GIT_COMMIT_SHA: '0123456789abcdef', VERCEL_GIT_COMMIT_REF: 'secret-branch', VERCEL_ENV: 'production', SUPABASE_URL: 'https://x.supabase.co' };
    const r = handleHealth(new Request('http://localhost/api/health'), env);
    const text = await r.text();
    const body = JSON.parse(text) as Record<string, unknown>;
    expect(body.build).toBe('0123456');
    expect(text).not.toMatch(/VERCEL|secret-branch|production|supabase|0123456789abcdef/i);
  });
  it('환경 변수가 없으면 local', async () => {
    const body = (await handleHealth(new Request('http://localhost/api/health'), {}).json()) as { build: string };
    expect(body.build).toBe('local');
  });
});
