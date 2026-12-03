/**
 * DS10 S5(D532) 새 지도의 공식 지도 3종(용도지역·지구단위계획·지적도) 준비 상태 — /pro와 같은 시험 그림 판정(wmsProbe, 5분 기억)을 그대로 쓴다.
 * 공식 지도 레이어를 하나라도 켰을 때만 시험 그림을 받는다(꺼져 있으면 요청 0). 시험이 통과해야 지도에 그린다.
 */
import { useEffect } from 'react';
import { ensureWmsProbe, retryWmsProbe, useWmsProbe, type WmsProbeState } from '../../../features/map/map/wmsProbe';
import { wmsLayersEnabled } from '../../../features/map/map/wmsLayers';

export function useWmsProbeState(wanted: boolean): { state: WmsProbeState; retry: () => void } {
  const state = useWmsProbe((s) => s.state);
  useEffect(() => {
    if (wanted) void ensureWmsProbe();
  }, [wanted]);
  return { state: wmsLayersEnabled() ? state : 'pending', retry: () => void retryWmsProbe() };
}
