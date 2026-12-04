/** DS1 Segmented — Figma Segmented control. role="tablist", ←/→·Home/End로 옮김(옮기면 바로 고름). */
import { useRef, type KeyboardEvent } from 'react';
import './tokens.css';
import './Segmented.css';

export interface SegmentedOption<V extends string> {
  value: V;
  label: string;
  /** DS10 S11(D540) 읽기 프로그램에만 붙는 말(예: 개수) — 눈에는 label만 */
  srSuffix?: string;
}
export interface SegmentedProps<V extends string> {
  options: readonly SegmentedOption<V>[];
  value: V;
  onChange: (v: V) => void;
  /** 읽기 프로그램용 이름 */
  label?: string;
}

export default function Segmented<V extends string>({ options, value, onChange, label }: SegmentedProps<V>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const idx = Math.max(0, options.findIndex((o) => o.value === value));
  const go = (i: number) => {
    const n = (i + options.length) % options.length;
    onChange(options[n]!.value);
    refs.current[n]?.focus();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') go(idx + 1);
    else if (e.key === 'ArrowLeft') go(idx - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(options.length - 1);
    else return;
    e.preventDefault();
  };
  return (
    <div className="pb-seg" role="tablist" aria-label={label} onKeyDown={onKey} data-pb="segmented" data-n={options.length}>
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="tab"
          aria-selected={o.value === value}
          tabIndex={o.value === value ? 0 : -1}
          className={`pb-seg__item${o.value === value ? ' pb-seg__item--on' : ''}`}
          onClick={() => onChange(o.value)}
        >
          {o.label}
          {o.srSuffix && <span className="pb-sr"> {o.srSuffix}</span>}
        </button>
      ))}
    </div>
  );
}
