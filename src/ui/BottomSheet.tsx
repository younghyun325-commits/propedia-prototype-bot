/**
 * DS1 BottomSheet — Figma Sheet. 반(half)·전체(full) 두 자리. 손잡이를 위·아래로 끌거나, 손잡이 버튼을 눌러(Enter·Space) 바꾼다.
 * 가장 가까운 position 있는 조상의 아래에 붙는다(지도 화면은 지도 칸 안). 움직임 줄이기 설정이면 애니메이션 없음(CSS).
 */
import { useId, useRef, type PointerEvent, type ReactNode } from 'react';
import { SHEET_DRAG_PX, nextSnap, type SheetSnap } from './sheetRules';
import './tokens.css';
import './BottomSheet.css';

export interface BottomSheetProps {
  snap: SheetSnap;
  title: string;
  onSnapChange: (s: SheetSnap) => void;
  children?: ReactNode;
}

export default function BottomSheet({ snap, title, onSnapChange, children }: BottomSheetProps) {
  const startY = useRef<number | null>(null);
  /** 끌기로 자리를 바꿨으면 뒤따르는 click은 무시 */
  const dragged = useRef(false);
  const titleId = useId();
  const down = (e: PointerEvent<HTMLButtonElement>) => {
    startY.current = e.clientY;
    dragged.current = false;
  };
  const up = (e: PointerEvent<HTMLButtonElement>) => {
    if (startY.current === null) return;
    const dy = e.clientY - startY.current;
    startY.current = null;
    if (Math.abs(dy) < SHEET_DRAG_PX) return;
    dragged.current = true;
    const n = nextSnap(snap, dy);
    if (n !== snap) onSnapChange(n);
  };
  return (
    <section className={`pb-sheet pb-sheet--${snap}`} aria-labelledby={titleId} data-pb="bottom-sheet" data-snap={snap}>
      <button
        type="button"
        className="pb-sheet__handle"
        aria-expanded={snap === 'full'}
        aria-label={snap === 'full' ? `${title} 반만 보기` : `${title} 크게 보기`}
        onPointerDown={down}
        onPointerUp={up}
        onClick={() => {
          if (dragged.current) {
            dragged.current = false;
            return;
          }
          onSnapChange(snap === 'full' ? 'half' : 'full');
        }}
      >
        <span className="pb-sheet__grip" aria-hidden="true" />
      </button>
      <h2 id={titleId} className="pb-sheet__title">
        {title}
      </h2>
      <div className="pb-sheet__body">{children}</div>
    </section>
  );
}
