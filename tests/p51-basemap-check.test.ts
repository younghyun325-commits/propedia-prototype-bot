/**
 * P51 basemap:check WMS 단계: 판정 5가지(가짜 응답, 네트워크 없음), 키 값이 결과에 없음, CORS 헤더 유무 표시.
 */
import { describe, expect, it } from 'vitest';
// @ts-expect-error — .mjs 스크립트(타입 없음)
import { checkWms, classifyWms, WMS_CHECK_LAYERS } from '../scripts/check-basemap.mjs';

const enc = (s: string) => new TextEncoder().encode(s);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
const xml = (code: string) => enc(`<?xml version="1.0"?><ServiceExceptionReport><ServiceException code="${code}">x</ServiceException></ServiceExceptionReport>`);

describe('P51 classifyWms', () => {
  it('통과 / 키 없음 / 도메인 미등록 / 형식 이상 / 레이어 이름 틀림', () => {
    expect(classifyWms({ key: 'K', status: 200, contentType: 'image/png', body: PNG }).verdict).toBe('통과');
    expect(classifyWms({ key: '' }).verdict).toBe('키 없음');
    expect(classifyWms({ key: 'K', status: 200, contentType: 'application/xml', body: xml('INVALID_KEY') }).verdict).toBe('키 없음');
    expect(classifyWms({ key: 'K', status: 200, contentType: 'application/xml', body: xml('INCORRECT_KEY') }).verdict).toBe('도메인 미등록');
    expect(classifyWms({ key: 'K', status: 200, contentType: 'text/xml', body: xml('LayerNotDefined') }).verdict).toBe('레이어 이름 틀림');
    expect(classifyWms({ key: 'K', status: 500, contentType: 'text/html', body: enc('<html>') }).verdict).toBe('형식 이상');
  });
});

describe('P51 checkWms', () => {
  it('세 레이어 1장씩, 도메인 = 사이트 주소, 키 값은 결과 글에 없음, CORS 헤더 유무', async () => {
    const urls: string[] = [];
    const fake = async (u: string) => {
      urls.push(u);
      const layer = /LAYERS=([^&]+)/.exec(u)![1];
      return {
        status: 200,
        headers: new Headers(layer === 'lt_c_uq111' ? { 'content-type': 'image/png', 'access-control-allow-origin': '*' } : { 'content-type': 'application/xml' }),
        arrayBuffer: async () => (layer === 'lt_c_uq111' ? PNG : xml('INCORRECT_KEY')).buffer,
      };
    };
    const rows = await checkWms('https://site.test', 'SECRETKEY123', fake);
    expect(rows.map((r: { verdict: string }) => r.verdict)).toEqual(['통과', '도메인 미등록', '도메인 미등록']);
    expect(urls).toHaveLength(WMS_CHECK_LAYERS.length);
    for (const u of urls) expect(new URL(u).searchParams.get('DOMAIN')).toBe('https://site.test');
    expect(JSON.stringify(rows)).not.toContain('SECRETKEY123');
    expect(rows[0].cors).toBe(true);
    expect(rows[1].detail).toContain('CORS 헤더 없음');
  });
  it('키가 없으면 요청하지 않음', async () => {
    const rows = await checkWms('https://site.test', '', async () => {
      throw new Error('요청하면 안 됨');
    });
    expect(rows.every((r: { verdict: string }) => r.verdict === '키 없음')).toBe(true);
  });
});
