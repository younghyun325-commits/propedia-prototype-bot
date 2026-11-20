/** P29 B-8 용어 목록이 받아졌으면 그 모듈, 아직이면 null(받기 시작하고, 오면 다시 그린다) */
import { useEffect, useSyncExternalStore } from 'react';
import { glossaryIndexNow, loadGlossaryIndex, subscribeGlossaryIndex } from '../lib/glossaryIndexStore';

export function useGlossaryIndex() {
  const m = useSyncExternalStore(subscribeGlossaryIndex, glossaryIndexNow, glossaryIndexNow);
  useEffect(() => {
    if (!m) loadGlossaryIndex().catch(() => {});
  }, [m]);
  return m;
}
