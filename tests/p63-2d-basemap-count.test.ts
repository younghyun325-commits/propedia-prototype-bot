/**
 * P63-2d §3 배경 타일 실패 세기 — 추적기 규칙(연속 5번이면 안내). DS8(D511): 그 추적기를 쓰던 옛 지도(MapView)를 지워 onError·onSourceData 자리 검사는 뺐다.
 */
import { describe, expect, it } from 'vitest';
import { BASEMAP_FAIL_THRESHOLD, createBasemapTracker } from '../src/features/map/map/basemapStatus';

describe('P63-2d 배경 타일 실패 세기', () => {
  it('연속 5번 실패면 안내(추적기 규칙 그대로)', () => {
    const t = createBasemapTracker({ session: null, log: () => undefined });
    for (let i = 0; i < BASEMAP_FAIL_THRESHOLD - 1; i++) expect(t.failure()).toBeNull();
    expect(t.failure()).toBe('tile_failed');
  });
});
