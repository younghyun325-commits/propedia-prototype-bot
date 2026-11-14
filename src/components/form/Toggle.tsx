import type { ReactNode } from 'react';
import { focusRing } from './styles';

interface Props {
  id: string;
  label: ReactNode;
  checked: boolean;
  onChange: (v: boolean) => void;
  icon?: ReactNode;
}

/** 켜고 끄는 스위치(role=switch). 줄 전체가 라벨이다. */
export default function Toggle({ id, label, checked, onChange, icon }: Props) {
  return (
    <div className="flex items-center gap-3 rounded-card border border-border bg-white px-4 py-3">
      {icon && <span className="text-ink-sub">{icon}</span>}
      <span id={`${id}-label`} className="flex-1 text-[15px] text-ink">
        {label}
      </span>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${focusRing} ${
          checked ? 'bg-primary' : 'bg-border'
        }`}
      >
        <span
          className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-[left] ${
            checked ? 'left-6' : 'left-1'
          }`}
        />
      </button>
    </div>
  );
}
