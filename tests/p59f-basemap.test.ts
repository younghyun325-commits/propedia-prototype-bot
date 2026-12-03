/**
 * P59F D224 배경 타일이 그림이 아니거나 연속으로 실패하면: 원인을 사용자에게 떠넘기지 않는 한 줄을 **한 번만**.
 * DS8: 화면 검사 절 p59f는 옛 지도와 함께 지움 — 추적기 규칙·문구만 본다.
 */
import { describe, expect, it } from 'vitest';
import { BASEMAP_CONSOLE_TEXT, BASEMAP_FAIL_THRESHOLD, BASEMAP_NOTICE_TEXT, createBasemapTracker } from '../src/features/map/map/basemapStatus';

describe('P59F D224 배경 타일 실패 안내', () => {
  it('문구: 잠시 못 불러왔고 단지 정보는 그대로(등록 확인을 사용자에게 시키지 않음)', () => {
    expect(BASEMAP_NOTICE_TEXT.tile_failed).toBe('배경 지도를 잠시 불러오지 못했어요. 단지 정보는 그대로 볼 수 있어요.');
    expect(BASEMAP_NOTICE_TEXT.tile_failed).not.toContain('등록');
    expect(BASEMAP_CONSOLE_TEXT.tile_failed).toContain('점검');
  });
  it('연속 실패가 기준에 닿으면 한 번만(콘솔도 한 줄)', () => {
    const lines: string[] = [];
    const t = createBasemapTracker({ session: null, log: (l) => lines.push(l) });
    for (let i = 0; i < BASEMAP_FAIL_THRESHOLD - 1; i++) expect(t.failure()).toBeNull();
    for (let i = 0; i < 30; i++) t.failure();
    expect(t.notice).toBe('tile_failed');
    expect(lines).toHaveLength(1);
  });
  // DS8: 화면 검사 절 p59f(옛 지도 배경 안내)는 옛 지도와 함께 지움
});
