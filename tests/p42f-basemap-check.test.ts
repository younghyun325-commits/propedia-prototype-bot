/**
 * P42f basemap:check 판정(순수 함수): 미리보기 주소 가리기, 키 값 모양 문제(줄바꿈 등), 가·나·다·라.
 */
import { describe, expect, it } from 'vitest';
// @ts-expect-error — .mjs 스크립트(타입 선언 없음)
import { keyProblem, looksLikePreview, maskKey, verdict } from '../scripts/check-basemap.mjs';

const KEY = 'ABCDEF01-2345-6789-ABCD-EF0123456789';

describe('P42f basemap:check', () => {
  it('운영 주소는 미리보기가 아니다(prototype 9글자에 속지 않음)', () => {
    expect(looksLikePreview('https://propedia-prototype-mcp.vercel.app')).toBe(false);
    expect(looksLikePreview('https://propedia-prototype-mcp-git-main-team.vercel.app')).toBe(true);
    expect(looksLikePreview('https://propedia-prototype-mcp-a1b2c3d4e-team.vercel.app')).toBe(true);
  });

  it('키 값 모양 문제', () => {
    expect(keyProblem(KEY)).toBeNull();
    expect(keyProblem(`${KEY}\nVWORLD_DOMAIN=http://localhost:3000`)).toBe('줄바꿈');
    expect(keyProblem(`${KEY} x`)).toBe('공백');
    expect(keyProblem(`"${KEY}"`)).toBe('따옴표');
    expect(keyProblem(`VWORLD_WMTS_KEY=${KEY}`)).toBe("'=' 글자");
    expect(maskKey(`${KEY}\nX=1`)).not.toContain(KEY.slice(4));
  });

  it('판정 가·라·나·정상', () => {
    const o = 'https://propedia-prototype-mcp.vercel.app';
    expect(verdict(o, { ok: true, configured: false, key: '' }, null).cause).toBe('가');
    expect(verdict(o, { ok: true, configured: true, key: `${KEY}\nX=1` }, { image: false }).cause).toBe('라');
    expect(verdict(o, { ok: true, configured: true, key: KEY }, { image: false }).cause).toBe('나');
    expect(verdict(o, { ok: true, configured: true, key: KEY }, { image: true }).cause).toBe('정상');
  });
});
