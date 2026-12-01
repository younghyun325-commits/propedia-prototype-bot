/** A06-2 설명 엔진 지연 묶음(explainRun) 받기 — 세션에 한 번, 받기 전에는 null(설명 자리는 최소 높이만 차지하고 비어 있음) */
import { useEffect, useState } from 'react';

type ExplainModule = typeof import('./explainRun');
let loaded: ExplainModule | null = null;
let pending: Promise<ExplainModule> | null = null;

export function useExplainModule(): ExplainModule | null {
  const [m, setM] = useState<ExplainModule | null>(loaded);
  useEffect(() => {
    if (m) return;
    let alive = true;
    pending ??= import('./explainRun').then((x) => (loaded = x));
    pending.then(
      (x) => alive && setM(x),
      () => {
        pending = null; // 못 받으면 다음 카드가 다시 시도(설명 없이 카드는 그대로)
      },
    );
    return () => {
      alive = false;
    };
  }, [m]);
  return m;
}
