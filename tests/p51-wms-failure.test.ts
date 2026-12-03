/**
 * P51 D153 연속 실패 → 그 레이어만 꺼짐(다른 WMS·배경 지도 영향 없음), 안내 문구, 다시 시도하면 처음부터(주소 다시 받기).
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { BASEMAP_FAIL_THRESHOLD } from '../src/features/map/map/basemapStatus';
import { initialWmsFail, useWmsStatus, wmsFailureStep, wmsRetry, WMS_FAIL_THRESHOLD, WMS_FAILED_TEXT, WMS_RETRY_TEXT } from '../src/features/map/state/wmsStatus';

beforeEach(() => useWmsStatus.getState().reset());

describe('P51 WMS 실패 처리', () => {
  it('기준은 배경 지도와 같은 상수(5장)', () => {
    expect(WMS_FAIL_THRESHOLD).toBe(BASEMAP_FAIL_THRESHOLD);
    expect(WMS_FAIL_THRESHOLD).toBe(5);
  });
  it('연속 5장 실패면 그 레이어만 끔, 중간에 성공하면 다시 셈', () => {
    let s = initialWmsFail();
    for (let i = 0; i < 4; i++) s = wmsFailureStep(s, 'ref-zoning', false);
    s = wmsFailureStep(s, 'ref-zoning', true);
    for (let i = 0; i < 4; i++) s = wmsFailureStep(s, 'ref-zoning', false);
    expect(s.failed['ref-zoning']).toBe(false);
    s = wmsFailureStep(s, 'ref-zoning', false);
    expect(s.failed).toEqual({ 'ref-zoning': true, 'ref-district': false, 'ref-cadastral': false });
  });
  it('store: WMS가 아닌 소스(배경 지도 등)는 세지 않음', () => {
    const st = useWmsStatus.getState();
    for (let i = 0; i < 9; i++) st.tile('basemap-base', false);
    for (let i = 0; i < 9; i++) st.tile(undefined, false);
    expect(Object.values(useWmsStatus.getState().streak)).toEqual([0, 0, 0]);
    for (let i = 0; i < 5; i++) st.tile('ref-cadastral', false);
    expect(useWmsStatus.getState().failed['ref-cadastral']).toBe(true);
    expect(useWmsStatus.getState().failed['ref-district']).toBe(false);
  });
  it('다시 시도: 끔 풀고 셈 0, retryKey 늘림(그림 주소가 바뀌어 다시 받음)', () => {
    let s = initialWmsFail();
    for (let i = 0; i < 5; i++) s = wmsFailureStep(s, 'ref-district', false);
    s = wmsRetry(s, 'ref-district');
    expect(s).toMatchObject({ failed: { 'ref-district': false }, streak: { 'ref-district': 0 }, retryKey: { 'ref-district': 1 } });
  });
  it('안내 문구', () => {
    expect(WMS_FAILED_TEXT).toBe('지금 불러올 수 없어요');
    expect(WMS_RETRY_TEXT).toBe('다시 시도');
  });
});
