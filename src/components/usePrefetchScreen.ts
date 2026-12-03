/**
 * P18 A 다음 화면 미리 받기: "다음" 버튼이 화면에 보이는 순간(IntersectionObserver) 또는 마우스를 올릴 때
 * 다음 화면 묶음을 import()로 받는다. 같은 출처 정적 JS 파일만 요청한다.
 */
import { useCallback, useEffect, useState } from 'react';
import { prefetchScreen } from '../proLazyScreens';
import type { ScreenId } from '../screens';

export function usePrefetchScreen<T extends Element>(id: ScreenId | undefined) {
  // 콜백 ref(요소가 붙으면 state로 받는다)
  const [el, setEl] = useState<T | null>(null);
  useEffect(() => {
    if (!id || !el) return;
    if (typeof IntersectionObserver === 'undefined') {
      prefetchScreen(id);
      return;
    }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        prefetchScreen(id);
        io.disconnect();
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [id, el]);
  const onMouseEnter = useCallback(() => prefetchScreen(id), [id]);
  return { attach: setEl, onMouseEnter, onFocus: onMouseEnter };
}
