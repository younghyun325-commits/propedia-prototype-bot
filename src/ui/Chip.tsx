/** DS1 Chip — Figma Chip(Selected). 누르면 켬/끔(aria-pressed), 선택 시 파랑 테두리 1.5px. */
import type { ReactNode } from 'react';
import './tokens.css';
import './Chip.css';

export interface ChipProps {
  selected?: boolean;
  onToggle?: (next: boolean) => void;
  disabled?: boolean;
  children: ReactNode;
}

export default function Chip({ selected = false, onToggle, disabled, children }: ChipProps) {
  return (
    <button type="button" className={`pb-chip${selected ? ' pb-chip--on' : ''}`} aria-pressed={selected} disabled={disabled} data-chip="" onClick={() => onToggle?.(!selected)}>
      {children}
    </button>
  );
}
