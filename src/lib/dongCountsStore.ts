/**
 * P39 D-1 화면이 동별 집계를 읽는 훅. 신호등 결과(useFitStore)·나이 결과(useAgeStore selectComplexAgeMap)·색 기준(uiPrefs)·동 목록(appLayer)을
 * domain/dongCounts.ts selectDongCounts 하나에 넘긴다(같은 입력이면 같은 결과 객체 — 동 배지·'동별' 탭·동 안 목록이 같은 값을 쓴다).
 */
import { useMemo } from 'react';
import { selectDongCounts, type DongCounts } from '../domain/dongCounts';
import { useFitStore } from './fitStore';
import { selectComplexAgeMap, useAgeStore } from './ageStore';
import { useUiPrefs } from '../store/uiPrefs';
import { useAppLayer } from '../features/map/state/appLayer';

export function useDongCounts(): DongCounts | null {
  const fit = useFitStore((s) => s.fit?.value ?? null);
  const ages = useAgeStore(selectComplexAgeMap);
  const mode = useUiPrefs((s) => s.mapColorMode);
  const dongs = useAppLayer((s) => s.dongs);
  const key = dongs.map((d) => d.bjd_code).join(',');
  return useMemo(
    () => (fit && key ? selectDongCounts({ fit, ages, mode, dongs: key.split(',') }) : null),
    [fit, ages, mode, key],
  );
}
