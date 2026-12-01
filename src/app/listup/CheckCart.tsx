/** A05-1 확인 담기 자리 — 버튼은 있고 누르면 "준비 중" 알림. A05-2에서 저장(v18)·5곳 상한·하단 띠·시트를 채운다 */
import { useCallback, useEffect, useState } from 'react';
import type { MasterRow } from '../../data/complexMaster';
import type { ListupItem } from '../../engine/listup/types';
import { LIST_COPY as C } from './listCopy';

export function useCheckToggle() {
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3000);
    return () => clearTimeout(t);
  }, [notice]);
  const toggle: (item: ListupItem) => void = useCallback(() => setNotice(C.addCheckSoon), []);
  const isChecked: (id: string) => boolean = useCallback(() => false, []);
  return { isChecked, toggle, notice };
}

export default function CheckCart(props: { rows: ReadonlyMap<string, MasterRow>; items: readonly ListupItem[] }) {
  return props.items.length < 0 ? <div /> : null;
}
