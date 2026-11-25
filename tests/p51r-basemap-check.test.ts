/**
 * P51R basemap:check WMS 단계(/api/wms): 판정 6가지 + 거절 시험 3가지(가짜 응답, 네트워크 없음).
 */
import { describe, expect, it } from 'vitest';
// @ts-expect-error — .mjs 스크립트(타입 없음)
import { checkWms, classifyWms, WMS_CHECK_LAYERS, WMS_REJECT_CASES } from '../scripts/check-basemap.mjs';

const enc = (s: string) => new TextEncoder().encode(s);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
const j = (o: unknown) => enc(JSON.stringify(o));

describe('P51R classifyWms', () => {
  it('통과 / 도메인 미등록 / 키 틀림 / 거절 / 브이월드 오류 / 시간 초과', () => {
    expect(classifyWms({ status: 200, contentType: 'image/png', body: PNG }).verdict).toBe('통과');
    expect(classifyWms({ status: 502, contentType: 'application/json', body: j({ reason: 'domain_not_registered' }) }).verdict).toBe('도메인 미등록');
    expect(classifyWms({ status: 502, contentType: 'application/json', body: j({ reason: 'incorrect_key' }) }).verdict).toBe('키 틀림');
    expect(classifyWms({ status: 400, contentType: 'application/json', body: j({ reason: 'bad_bbox' }) })).toMatchObject({ verdict: '거절', reason: 'bad_bbox' });
    expect(classifyWms({ status: 502, contentType: 'application/json', body: j({ reason: 'upstream_error' }) }).verdict).toBe('브이월드 오류');
    expect(classifyWms({ status: 404, contentType: 'text/html', body: enc('<html>') }).verdict).toBe('브이월드 오류');
    expect(classifyWms({ status: 502, contentType: 'application/json', body: j({ reason: 'timeout' }) }).verdict).toBe('시간 초과');
    // 200이어도 PNG가 아니면 통과가 아님
    expect(classifyWms({ status: 200, contentType: 'image/png', body: enc('xx') }).verdict).toBe('브이월드 오류');
  });
});

/** 가짜 /api/wms: 레이어마다 정한 답, 거절 시험은 실제 함수처럼 400 */
function fakeSite(perLayer: Record<string, { status: number; ct: string; body: Uint8Array }>, rejectWorks = true) {
  const urls: string[] = [];
  const f = async (u: string) => {
    urls.push(u);
    const p = new URL(u).searchParams;
    const layer = p.get('layer') ?? '';
    let r: { status: number; ct: string; body: Uint8Array };
    if (rejectWorks && !perLayer[layer]) r = { status: 400, ct: 'application/json', body: j({ reason: 'bad_layer' }) };
    else if (rejectWorks && p.get('width') === '2048') r = { status: 400, ct: 'application/json', body: j({ reason: 'bad_size' }) };
    else if (rejectWorks && p.get('bbox') === '0,0,600,600') r = { status: 400, ct: 'application/json', body: j({ reason: 'bad_bbox' }) };
    else r = perLayer[layer] ?? { status: 200, ct: 'image/png', body: PNG };
    return { status: r.status, headers: new Headers({ 'content-type': r.ct, 'cache-control': 'public, s-maxage=86400' }), arrayBuffer: async () => r.body.slice().buffer };
  };
  return { f, urls };
}

describe('P51R checkWms', () => {
  it('세 레이어 1장씩 + 거절 시험 3가지, 모두 이 사이트 /api/wms', async () => {
    const { f, urls } = fakeSite({
      lt_c_uq111: { status: 200, ct: 'image/png', body: PNG },
      lt_c_upisuq161: { status: 502, ct: 'application/json', body: j({ reason: 'domain_not_registered' }) },
      lp_pa_cbnd_bubun: { status: 502, ct: 'application/json', body: j({ reason: 'timeout' }) },
    });
    const rows = await checkWms('https://site.test', f);
    expect(urls).toHaveLength(WMS_CHECK_LAYERS.length + WMS_REJECT_CASES.length);
    for (const u of urls) expect(u.startsWith('https://site.test/api/wms?')).toBe(true);
    const pics = rows.filter((r: { reject?: boolean }) => !r.reject);
    expect(pics.map((r: { verdict: string }) => r.verdict)).toEqual(['통과', '도메인 미등록', '시간 초과']);
    expect(pics[0].detail).toContain('s-maxage=86400');
    const rej = rows.filter((r: { reject?: boolean }) => r.reject);
    expect(rej.map((r: { step: string }) => r.step)).toEqual(['WMS 거절 강남 밖 범위', 'WMS 거절 허용 안 된 레이어', 'WMS 거절 큰 크기']);
    expect(rej.every((r: { ok: boolean }) => r.ok)).toBe(true);
  });
  it('거절이 안 되면(열린 중계) 거절 시험 실패', async () => {
    const { f } = fakeSite({}, false);
    const rows = await checkWms('https://site.test', f);
    const rej = rows.filter((r: { reject?: boolean }) => r.reject);
    expect(rej.every((r: { ok: boolean; verdict: string }) => !r.ok && r.verdict === '거절 안 됨')).toBe(true);
  });
  it('닿지 못하면 실패 줄(예외로 멈추지 않음)', async () => {
    const rows = await checkWms('https://site.test', async () => {
      throw new Error('ECONNREFUSED');
    });
    expect(rows).toHaveLength(6);
    expect(rows.every((r: { ok: boolean }) => !r.ok)).toBe(true);
  });
});
