/**
 * P55 유형 칩 판정 자료(앱 쪽). '정비사업 진행 단지' 판정과 칩 개수에 대표점(complex-points.json)·계획 사업(future-projects.json — 지도와 같은 로더·캐시)이 필요하다.
 * 칩을 골랐거나 조건 패널이 칩 개수를 볼 때만 받는다(첫 화면 요청을 늘리지 않음). 계산은 domain/typeLensData(MCP와 같은 함수).
 */
import { useEffect, useMemo, useState } from 'react';
import { gangnamLoaders } from '../data/loadGangnam';
import { loadFutureProjects } from '../features/map/future/loader';
import type { FutureProjectsFile } from '../data/future';
import { typeLensDataOf } from '../domain/typeLensData';
import type { TypeLensData } from '../engine/typeLens';

export function useTypeLensData(enabled: boolean): { data: TypeLensData | null; settled: boolean } {
  const points = gangnamLoaders.complexPoints.useData(enabled);
  const [future, setFuture] = useState<{ file: FutureProjectsFile | null; done: boolean }>({ file: null, done: false });
  useEffect(() => {
    if (!enabled || future.done) return;
    let alive = true;
    void loadFutureProjects()
      .then((file) => alive && setFuture({ file, done: true }))
      .catch(() => alive && setFuture({ file: null, done: true }));
    return () => {
      alive = false;
    };
  }, [enabled, future.done]);
  const data = useMemo(() => (points.data && future.file ? typeLensDataOf(points.data, future.file) : null), [points.data, future.file]);
  return { data, settled: !enabled || (points.status !== 'loading' && future.done) };
}
