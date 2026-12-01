/** A10 P0-3·P1-2: DB 주소 진단(참·거짓만)·공공데이터포털 키 두 형태. 가짜 값만 쓴다. */
import { describe, expect, it } from 'vitest';
// @ts-expect-error — .mjs 스크립트(타입 없음)
import { diagnoseDbUrl } from '../../scripts/env-check.mjs';
// @ts-expect-error — .mjs 스크립트(타입 없음)
import { keyForms } from '../../scripts/datagokr-status.mjs';

const SUPA = 'https://abcdref.supabase.co';

describe('diagnoseDbUrl', () => {
  it('정상 모양', () => {
    const d = diagnoseDbUrl('postgresql://postgres.abcdref:Passw0rdLong@aws-0-ap-northeast-2.pooler.supabase.com:5432/postgres', SUPA);
    expect(d).toMatchObject({
      scheme_ok: true,
      pooler_host: true,
      user_is_postgres_dot_ref: true,
      ref_matches_supabase_url: true,
      password_present: true,
      password_needs_encoding: false,
      at_sign_count_ok: true,
    });
  });
  it('비밀번호에 @·#가 그대로 있으면 인코딩 필요', () => {
    const d = diagnoseDbUrl('postgresql://postgres.abcdref:pa@ss#1@aws-0.pooler.supabase.com:5432/postgres', SUPA);
    expect(d.password_needs_encoding).toBe(true);
    expect(d.at_sign_count_ok).toBe(false);
  });
  it('%xx 꼴은 이미 인코딩된 것으로 본다', () => {
    const d = diagnoseDbUrl('postgresql://postgres.abcdref:pa%40ss@aws-0.pooler.supabase.com:5432/postgres', SUPA);
    expect(d.password_needs_encoding).toBe(false);
    expect(d.password_has_percent_escape).toBe(true);
  });
  it('프로젝트 id가 다르면 거짓, 결과에 값이 들어가지 않음', () => {
    const d = diagnoseDbUrl('postgresql://postgres.other:secretvalue@aws-0.pooler.supabase.com:5432/postgres', SUPA);
    expect(d.ref_matches_supabase_url).toBe(false);
    expect(JSON.stringify(d)).not.toContain('secretvalue');
    expect(Object.values(d).every((v) => typeof v === 'boolean')).toBe(true);
  });
  it('없으면 모두 거짓', () => {
    expect(Object.values(diagnoseDbUrl(undefined, SUPA)).every((v) => v === false)).toBe(true);
  });
});

describe('keyForms', () => {
  it('인코딩 전후가 같으면 한 형태만', () => expect(keyForms('abc123DEF')).toEqual([{ form: 'a', value: 'abc123DEF' }]));
  it('% 있으면 (b) = 디코딩', () => expect(keyForms('ab%2Bc%3D%3D').map((f: { value: string }) => f.value)).toEqual(['ab%2Bc%3D%3D', 'ab+c==']));
  it('% 없고 특수 문자 있으면 (b) = 인코딩', () => expect(keyForms('ab+c==').map((f: { value: string }) => f.value)).toEqual(['ab+c==', 'ab%2Bc%3D%3D']));
});
