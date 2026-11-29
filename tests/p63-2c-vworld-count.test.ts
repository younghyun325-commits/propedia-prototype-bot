// P63-2c §4 브이월드 요청 수 세기 — 화면 검사(브라우저 이벤트)·basemap:check(응답 헤더) 순수 함수
import { describe, expect, it } from 'vitest';
import { countBrowserRequest, formatVworldTotals, newVworldCounter, snapshotVworld, vworldStepRow, vworldTotals } from '../scripts/review/vworldCount';
// @ts-expect-error — .mjs 스크립트(타입 선언 없음)
import { PARCEL_LAND_CALLS, formatVworldCount, upstreamCountOf, vworldRequestCount } from '../scripts/check-basemap.mjs';

const O = 'http://localhost:4180';

describe('화면 검사 브이월드 요청 수', () => {
  it('브이월드 주소만 종류별로, 같은 출처 서버 함수는 따로, 그 밖은 무시', () => {
    const c = newVworldCounter();
    for (const u of [
      'https://api.vworld.kr/req/wmts/1.0.0/KEY/white/14/1/2.png',
      'https://api.vworld.kr/req/wms?layers=lt_c_uq111',
      'https://api.vworld.kr/req/data?service=data',
      'https://api.vworld.kr/ned/data/getLandUseAttr',
      'https://api.vworld.kr/other',
      `${O}/api/wms?layer=lt_c_uq111`,
      `${O}/api/parcel-at?pnu=1`,
      'https://example.com/api/wms?x',
      `${O}/data/rules.json`,
      'not a url',
    ])
      countBrowserRequest(c, u, O);
    expect(c.browser).toEqual({ tile: 1, wms: 1, data: 2, other: 1 });
    expect(c.relay).toEqual({ wms: 1, parcel: 1 });
  });
  it('장면 표시: 바꿔 끼운 것만이면 faked, 실제로 나가면 real, 없으면 none', () => {
    const c = newVworldCounter();
    const a = snapshotVworld(c);
    countBrowserRequest(c, `${O}/api/wms?layer=x`, O);
    c.faked.wms++;
    const b = snapshotVworld(c);
    expect(vworldStepRow('가짜', a, b).kind).toBe('faked');
    countBrowserRequest(c, 'https://api.vworld.kr/req/wmts/1.0.0/K/white/1/1/1.png', O);
    const r = vworldStepRow('진짜', b, snapshotVworld(c));
    expect(r.kind).toBe('real');
    expect(r.direct.tile).toBe(1);
    expect(vworldStepRow('없음', b, b).kind).toBe('none');
    // 바꿔 끼운 타일은 실제 수에서 뺀다
    const d0 = snapshotVworld(c);
    countBrowserRequest(c, 'https://api.vworld.kr/req/wmts/1.0.0/K/white/1/1/1.png', O);
    c.faked.tile++;
    expect(vworldStepRow('가짜 타일', d0, snapshotVworld(c))).toMatchObject({ kind: 'faked', direct: { tile: 0 } });
    const t = vworldTotals([r, vworldStepRow('없음', b, b)]);
    expect(t).toMatchObject({ steps: 2, realSteps: 1, direct: { tile: 1 } });
    expect(formatVworldTotals(t, 'local')).toContain('브라우저 직접 1번');
  });
});

describe('basemap:check 브이월드 요청 수', () => {
  const h = (o: Record<string, string>) => new Headers(o);
  it('CDN 적중이면 0, 시도 헤더가 있으면 그 수, 없으면 1', () => {
    expect(upstreamCountOf(h({ 'x-vercel-cache': 'HIT' }))).toBe(0);
    expect(upstreamCountOf(h({ 'x-propedia-upstream-attempts': '3' }))).toBe(3);
    expect(upstreamCountOf(h({}))).toBe(1);
  });
  it('합계: 타일 1 + WMS(거절 시험 제외) + 필지(연속지적도 + 토지 정보 범위)', () => {
    const c = vworldRequestCount({
      tileRequested: true,
      wms: [{ upstream: 1 }, { upstream: 0 }, { upstream: 2 }, { reject: true, upstream: 5 }],
      parcel: { upstream: 1 },
    });
    expect(c).toEqual({ tile: 1, wms: 3, parcelMin: 1 + PARCEL_LAND_CALLS.min, parcelMax: 1 + PARCEL_LAND_CALLS.max, totalMin: 8, totalMax: 10 });
    expect(formatVworldCount(c)).toContain('합계 8~10');
    expect(vworldRequestCount({ tileRequested: false, wms: [], parcel: null })).toMatchObject({ totalMin: 0, totalMax: 0 });
  });
});
