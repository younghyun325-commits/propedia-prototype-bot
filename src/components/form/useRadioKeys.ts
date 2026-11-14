/**
 * radiogroup 키보드 조작: 방향키로 다음·이전 선택지로 이동하면서 고른다(네이티브 라디오와 같게).
 * 선택된 항목(없으면 첫 활성 항목)만 Tab으로 들어온다(roving tabindex).
 */
import { useRef, type KeyboardEvent } from 'react';

interface Item<V> {
  value: V;
  disabled?: boolean;
}

export function useRadioKeys<V>(
  items: readonly Item<V>[],
  selected: V | undefined,
  onChange: (v: V) => void,
) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const enabled = items.map((o, i) => (o.disabled ? -1 : i)).filter((i) => i >= 0);
  const selIdx = items.findIndex((o) => o.value === selected && !o.disabled);
  const tabIdx = selIdx >= 0 ? selIdx : (enabled[0] ?? -1);

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const pos = enabled.indexOf(i);
    if (pos < 0 || enabled.length === 0) return;
    let next: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (pos + 1) % enabled.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp')
      next = (pos - 1 + enabled.length) % enabled.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = enabled.length - 1;
    if (next === null) return;
    e.preventDefault();
    const ni = enabled[next]!;
    onChange(items[ni]!.value);
    refs.current[ni]?.focus();
  };

  return (i: number) => ({
    ref: (el: HTMLButtonElement | null) => {
      refs.current[i] = el;
    },
    tabIndex: i === tabIdx ? 0 : -1,
    onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => onKeyDown(e, i),
  });
}
